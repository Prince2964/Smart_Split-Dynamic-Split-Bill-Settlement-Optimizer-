const mongoose = require('mongoose');
const Group = require('../models/Group');
const fail = (status, message) => Object.assign(new Error(message), { status });

// Every financial write takes the same group lock inside a transaction. A payment
// cannot be validated against expenses that change concurrently.
async function groupTransaction(groupId, userId, work) {
    if (!mongoose.isValidObjectId(groupId)) throw fail(400, 'Invalid group ID');
    return mongoose.connection.transaction(async session => {
        const group = await Group.findOneAndUpdate(
            { _id: groupId, members: userId }, { $inc: { ledgerVersion: 1 } }, { new: true, session }
        );
        if (!group) throw fail(404, 'Group not found or membership has changed');
        return work(group, session);
    });
}
module.exports = { groupTransaction, fail };
