const mongoose = require('mongoose');
const Group = require('../models/Group');
const GroupExpense = require('../models/GroupExpense');
const ledger = require('../../shared/ledger');
const validateBudget = require('../services/budget');
const { groupTransaction, fail } = require('../services/groupTransaction');

const endpoint = handler => async (req, res) => {
    try { return res.json({ success: true, ...await handler(req) }); }
    catch (error) {
        if (!error.status) console.error('Group operation failed:', error.name);
        return res.status(error.status || 500).json({ success: false, message: error.status ? error.message : 'Could not save changes. Please retry.' });
    }
};
const admin = (group, userId) => { if (String(group.createdBy) !== userId) throw fail(403, 'Only the group admin can do this'); };

exports.markSettlementPaid = endpoint(req => groupTransaction(req.params.groupId, req.user.id, async (group, session) => {
    const { requestId, fromId, toId, amount, expectedVersion } = req.body || {};
    if (typeof requestId !== 'string' || !/^[a-zA-Z0-9-]{16,80}$/.test(requestId) ||
        !mongoose.isValidObjectId(fromId) || !mongoose.isValidObjectId(toId) || fromId === toId ||
        typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 1e9 ||
        Math.abs(amount * 100 - Math.round(amount * 100)) > 0.00001 || !Number.isSafeInteger(expectedVersion))
        throw fail(400, 'Invalid payment details. Refresh the group and try again.');
    if (![fromId, toId, String(group.createdBy)].includes(req.user.id)) throw fail(403, 'Only the payer, recipient, or group admin can record this payment');
    const existing = group.payments.find(p => p.requestId === requestId);
    if (existing) {
        if (String(existing.fromId) !== fromId || String(existing.toId) !== toId || existing.amount !== amount)
            throw fail(409, 'Payment request already used for a different transfer');
        return { payment: existing, payments: group.payments, ledgerVersion: group.ledgerVersion };
    }
    if (expectedVersion !== group.ledgerVersion - 1) throw fail(409, 'The group changed. Refresh before recording this payment.');
    const expenses = await GroupExpense.find({ group: group._id }).session(session).lean();
    const current = ledger.simplify(ledger.balances(group, expenses));
    if (!current.some(p => p.fromId === fromId && p.toId === toId && ledger.cents(p.amount) === ledger.cents(amount)))
        throw fail(409, 'This transfer is no longer outstanding. Refresh the group.');
    group.payments.push({ requestId, fromId, toId, amount, markedBy: req.user.id });
    await group.save({ session });
    return { payment: group.payments[group.payments.length - 1], payments: group.payments, ledgerVersion: group.ledgerVersion };
}));

exports.updateBudget = endpoint(req => groupTransaction(req.params.groupId, req.user.id, async (group, session) => {
    admin(group, req.user.id);
    group.budget = validateBudget(req.body);
    await group.save({ session });
    return { budget: group.budget, ledgerVersion: group.ledgerVersion };
}));

exports.removeMember = endpoint(req => groupTransaction(req.params.groupId, req.user.id, async (group, session) => {
    admin(group, req.user.id);
    const memberId = req.params.memberId;
    if (!mongoose.isValidObjectId(memberId) || memberId === String(group.createdBy)) throw fail(400, 'Invalid member to remove');
    if (!group.members.some(m => String(m) === memberId)) throw fail(404, 'Member not found');
    const expenses = await GroupExpense.find({ group: group._id }).session(session).lean();
    const balance = ledger.balances(group, expenses).find(r => r.userId === memberId);
    if (balance?.balance) throw fail(409, 'Settle this member’s balance before removing them');
    group.members = group.members.filter(m => String(m) !== memberId);
    if (!group.removedMembers.some(m => String(m) === memberId)) group.removedMembers.push(memberId);
    await group.save({ session });
    return { message: 'Member removed' };
}));

exports.deleteGroup = endpoint(req => groupTransaction(req.params.groupId, req.user.id, async (group, session) => {
    admin(group, req.user.id);
    await GroupExpense.deleteMany({ group: group._id }, { session });
    await Group.deleteOne({ _id: group._id }, { session });
    return { groupId: group._id };
}));

exports.generateRecurring = endpoint(req => groupTransaction(req.params.groupId, req.user.id, async (group, session) => {
    if (group.purpose !== 'household') throw fail(400, 'Recurring expenses are for household groups');
    if (!mongoose.isValidObjectId(req.params.expenseId)) throw fail(400, 'Invalid expense ID');
    const template = await GroupExpense.findOne({ _id: req.params.expenseId, group: group._id }).session(session);
    if (!template?.isRecurring) throw fail(404, 'Recurring expense not found');
    const due = req.body?.dueDate;
    if (typeof due !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(due)) throw fail(400, 'Invalid due date');
    const previous = await GroupExpense.findOne({ group: group._id, recurringGeneratedFrom: template._id, recurringPeriod: due }).session(session);
    if (previous) return { expense: previous };
    if (due !== template.nextDueDate || due > new Date().toISOString().slice(0,10) || (template.endDate && due > template.endDate))
        throw fail(409, 'This occurrence is not due. Refresh the group.');
    const members = group.members.map(String);
    if (!members.includes(String(template.paidBy)) || template.splits.some(s => !members.includes(String(s.user))))
        throw fail(409, 'Update this recurring expense to use active members first');
    const copy = template.toObject();
    for (const key of ['_id', '__v', 'createdAt', 'updatedAt']) delete copy[key];
    const [expense] = await GroupExpense.create([{ ...copy, isRecurring: false, frequency: '', startDate: '', nextDueDate: '', endDate: '',
        createdBy: req.user.id, recurringGeneratedFrom: template._id, recurringPeriod: due }], { session });
    template.nextDueDate = ledger.advanceDate(due, template.frequency);
    await template.save({ session });
    return { expense };
}));
