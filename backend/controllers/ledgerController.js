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
    if (group.settlementRequests.some(r => r.status === 'pending' && [String(r.fromId), String(r.toId)].includes(memberId))) throw fail(409, 'Review pending payments before removing this member');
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
