const mongoose = require('mongoose');
const Group = require('../models/Group');
const GroupExpense = require('../models/GroupExpense');
const User = require('../models/User');

exports.snapshot = async (req, res, next) => {
    try {
        const groups = await Group.find({ members: req.user.id }).populate('members', 'name email upiId').populate('removedMembers createdBy', 'name email')
            .select('-invitations.tokenHash').sort({ createdAt: -1 }).lean();
        const expenses = await GroupExpense.find({ group: { $in: groups.map(g => g._id) } })
            .populate('paidBy createdBy splits.user', 'name email').sort({ createdAt: -1 }).lean();
        const byGroup = new Map();
        for (const expense of expenses) {
            const key = String(expense.group);
            if (!byGroup.has(key)) byGroup.set(key, []);
            byGroup.get(key).push(expense);
        }
        res.json({ success: true, groups: groups.map(g => ({ ...g, expenses: byGroup.get(String(g._id)) || [] })) });
    } catch (error) { next(error); }
};

exports.invitations = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) return res.status(401).json({ message: 'User account not found' });
        const groups = await Group.find({ $or: [{ 'invitations.email': user.email }, { createdBy: user._id }] })
            .populate('createdBy', 'name').select('name purpose createdBy invitations').lean();
        const incoming = [], sent = [];
        for (const group of groups) for (const invite of group.invitations || []) {
            const item = { id: String(invite._id), groupId: String(group._id), groupName: group.name, purpose: group.purpose,
                invitedByName: group.createdBy?.name, email: invite.email, type: invite.type, expiresAt: invite.expiresAt,
                status: invite.status === 'pending' && new Date(invite.expiresAt) <= new Date() ? 'expired' : invite.status };
            if (invite.email === user.email) incoming.push(item);
            if (String(group.createdBy._id) === req.user.id) sent.push(item);
        }
        res.json({ success: true, incoming, sent });
    } catch (error) { next(error); }
};

exports.respondInvitation = async (req, res, next) => {
    try {
        const { invitationId } = req.params, accept = req.body?.action === 'accept';
        if (!mongoose.isValidObjectId(invitationId) || !['accept', 'decline'].includes(req.body?.action))
            return res.status(400).json({ message: 'Invalid invitation response' });
        const user = await User.findById(req.user.id);
        if (!user) return res.status(401).json({ message: 'User account not found' });
        const filter = { _id: invitationId, email: user.email, type: 'email', status: 'pending', expiresAt: { $gt: new Date() } };
        const update = { $set: { 'invitations.$.status': accept ? 'accepted' : 'revoked' }, $inc: { ledgerVersion: 1 } };
        if (accept) { update.$addToSet = { members: user._id }; update.$pull = { removedMembers: user._id }; }
        const group = await Group.findOneAndUpdate({ invitations: { $elemMatch: filter } }, update, { new: true });
        if (!group) return res.status(409).json({ message: 'Invitation expired or already answered' });
        res.json({ success: true, groupId: group._id });
    } catch (error) { next(error); }
};
