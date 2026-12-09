const mongoose = require('mongoose');
const User = require('../models/User');
const Expense = require('../models/GroupExpense');
const ledger = require('../../shared/ledger');
const {groupTransaction,fail} = require('../services/groupTransaction');
const endpoint = work => async(req,res)=>{
    try {res.json({success:true,...await work(req)});}
    catch(e){res.status(e.status || 500).json({message:e.status?e.message:'Could not save payment details. Retry the same request.'});}
};
exports.saveUpi=endpoint(async req=>{
    const upiId=typeof req.body.upiId==='string'?req.body.upiId.trim().toLowerCase():null;
    if(upiId===null || (upiId!=='' && (upiId.length>254 || !/^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/.test(upiId))))throw fail(400,'Enter a valid UPI ID, such as name@bank, or leave it blank to remove it.');
    const user=await User.findByIdAndUpdate(req.user.id,{$set:{upiId}},{returnDocument:'after'});
    if(!user)throw fail(404,'Account not found');
    return {upiId:user.upiId};
});
exports.submit=endpoint(req=>groupTransaction(req.params.groupId,req.user.id,async(group,session)=>{
    const {requestId,fromId,toId,amount,expectedVersion}=req.body || {};
    const reference=typeof req.body.reference==='string'?req.body.reference.trim():'';
    if(typeof requestId!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(requestId)||!mongoose.isValidObjectId(fromId)||!mongoose.isValidObjectId(toId)||fromId===toId||typeof amount!=='number'||!Number.isFinite(amount)||amount<0.01||amount>1e9||Math.abs(amount*100-Math.round(amount*100))>0.00001||!Number.isSafeInteger(expectedVersion)||reference.length>100)throw fail(400,'Invalid payment details.');
    if(fromId!==req.user.id)throw fail(403,'Only the payer can submit a payment.');
    const previous=group.settlementRequests.find(r=>r.requestId===requestId);
    if(previous){
        if(String(previous.fromId)!==fromId||String(previous.toId)!==toId||previous.amount!==amount||previous.reference!==reference)throw fail(409,'Request ID already used for different payment details.');
        return {request:previous};
    }
    if(group.payments.some(p=>p.requestId===requestId))throw fail(409,'Request ID already used by an existing payment.');
    if(expectedVersion!==group.ledgerVersion-1)throw fail(409,'The group changed. Refresh balances before submitting.');
    if(!group.members.some(m=>String(m)===toId))throw fail(409,'The recipient is no longer an active member.');
    if(group.settlementRequests.some(r=>r.status==='pending'&&String(r.fromId)===fromId))throw fail(409,'Wait for the recipient to review your pending payment in this group.');
    const expenses=await Expense.find({group:group._id}).session(session).lean();
    const transfers=ledger.simplify(ledger.balances(group,expenses));
    if(!transfers.some(t=>t.fromId===fromId&&t.toId===toId&&ledger.cents(amount)<=ledger.cents(t.amount)))throw fail(409,'This amount exceeds the outstanding transfer or the transfer changed. Refresh the group.');
    group.settlementRequests.push({requestId,fromId,toId,amount,reference});
    await group.save({session});return {request:group.settlementRequests.at(-1)};
}));
exports.respond=endpoint(req=>groupTransaction(req.params.groupId,req.user.id,async(group,session)=>{
    const action=req.body?.action;
    if(!['confirm','reject'].includes(action))throw fail(400,'Choose confirm or reject.');
    const item=group.settlementRequests.find(r=>r.requestId===req.params.requestId);
    if(!item)throw fail(404,'Payment request not found.');
    if(String(item.toId)!==req.user.id)throw fail(403,'Only the recipient can confirm or reject this payment.');
    const status=action==='confirm'?'confirmed':'rejected';
    if(item.status===status)return {request:item};
    if(item.status!=='pending')throw fail(409,'This payment has already been reviewed. Refresh the group.');
    // The recipient confirms actual receipt. Later expense edits must not erase
    // that money movement; the resulting balance may become a credit.
    if(action==='confirm')group.payments.push({requestId:item.requestId,fromId:item.fromId,toId:item.toId,amount:item.amount,markedBy:req.user.id});
    item.status=status;item.reviewedAt=new Date();item.reviewedBy=req.user.id;
    await group.save({session});return {request:item};
}));
