const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
process.env.MONGOMS_DOWNLOAD_DIR ||= require('node:path').resolve(__dirname, '../../.cache/mongodb-binaries');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
let replica, server, base;
const tokens = [], users = [];
const Group = require('../models/Group');
const User = require('../models/User');
const Expense = require('../models/GroupExpense');
before(async () => {
    process.env.JWT_SECRET = 'isolated-test-secret-not-used-in-production';
    replica = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { version: '7.0.24' } });
    await mongoose.connect(replica.getUri(), { dbName: 'splitsmart_tests' });
    const app = require('../server');
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening',resolve));
    base = `http://127.0.0.1:${server.address().port}/api`;
    for (let i=0;i<4;i++) {
        const user = await User.create({ name: 'Test '+i, email:`test${i}@example.test`, password:'test-only-hash' });
        users.push(String(user._id)); tokens.push(jwt.sign({ userId:String(user._id) }, process.env.JWT_SECRET));
    }
}, { timeout: 180000 });
after(async () => { if(server) await new Promise(resolve=>server.close(resolve)); await mongoose.disconnect(); if(replica) await replica.stop(); });
async function request(path, user=0, method='GET', body) {
    const response = await fetch(base+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+tokens[user]},body:body ? JSON.stringify(body):undefined});
    return { status: response.status, data: await response.json() };
}
async function fixture(purpose='household') {
    return Group.create({ name:'Isolated test group', purpose, createdBy:users[0],members:users.slice(0,3) });
}
const body = () => ({ title:'Dinner', amount:100, category:'Food', paidBy:users[0], splitType:'equal',splits:[{user:users[0]},{user:users[1]}] });
const payment = version => ({ fromId:users[1],toId:users[0],amount:50,expectedVersion:version,requestId:crypto.randomUUID() });
test('budget permissions and member removal preserve historical identity', async () => {
    const group=await fixture(),id=String(group._id);
    assert.equal((await request(`/groups/${id}/budget`,1,'PUT',{total:100})).status,403);
    assert.equal((await request(`/groups/${id}/budget`,0,'PUT',{total:-1})).status,400);
    assert.equal((await request(`/groups/${id}/budget`,0,'PUT',{total:100,categories:{Food:80}})).status,200);
    assert.equal((await Group.findById(id)).budget.total,100);
    await request('/group-expenses/'+id,0,'POST',body());
    assert.equal((await request(`/groups/${id}/members/${users[1]}`,0,'DELETE')).status,409);
    assert.equal((await request(`/groups/${id}/members/${users[2]}`,0,'DELETE')).status,200);
    assert.equal((await request(`/groups/${id}`,2)).status,404);
    assert.ok((await Group.findById(id)).removedMembers.map(String).includes(users[2]));
});
test('recurring generation is persisted exactly once and clamps month end', async () => {
    const group=await fixture(),id=String(group._id);
    const created=await request('/group-expenses/'+id,0,'POST',{...body(),isRecurring:true,frequency:'monthly',startDate:'2020-01-31',nextDueDate:'2020-01-31'});
    assert.equal(created.status,201);
    const path=`/group-expenses/${id}/${created.data.expense._id}/generate`;
    const results=await Promise.all([request(path,0,'POST',{dueDate:'2020-01-31'}),request(path,1,'POST',{dueDate:'2020-01-31'})]);
    assert.deepEqual(results.map(r=>r.status),[200,200]);
    assert.equal(await Expense.countDocuments({group:id}),2);
    assert.equal((await Expense.findById(created.data.expense._id)).nextDueDate,'2020-02-29');
});
test('invitation inbox acceptance checks email and persists membership', async () => {
    const group=await fixture();
    group.invitations.push({email:'test3@example.test',tokenHash:'test-hash',type:'email',invitedBy:users[0],expiresAt:new Date(Date.now()+60000)});
    await group.save();const invite=group.invitations[0];
    const inbox=await request('/groups/invitations/mine',3);
    assert.ok(inbox.data.incoming.some(i=>i.id===String(invite._id)));
    assert.equal((await request(`/groups/invitations/${invite._id}/respond`,2,'POST',{action:'accept'})).status,409);
    assert.equal((await request(`/groups/invitations/${invite._id}/respond`,3,'POST',{action:'accept'})).status,200);
    assert.equal((await request(`/groups/${group._id}`,3)).status,200);
});

test('reusable invitation joins are atomic and cannot duplicate a member', async () => {
    const crypto = require('node:crypto'), raw = crypto.randomBytes(32).toString('hex');
    const group = await fixture();
    group.invitations.push({ tokenHash:crypto.createHash('sha256').update(raw).digest('hex'),type:'link',invitedBy:users[0],expiresAt:new Date(Date.now()+60000) });
    await group.save();
    const results = await Promise.all([request('/groups/join',3,'POST',{token:raw}),request('/groups/join',3,'POST',{token:raw})]);
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
    assert.equal((await Group.findById(group._id)).members.filter(id=>String(id)===users[3]).length,1);
});



const submitPath=id=>`/groups/${id}/settlements/requests`;
const respondPath=(id,key)=>`${submitPath(id)}/${key}/respond`;
async function paymentFixture(){const g=await fixture();await request('/group-expenses/'+g._id,0,'POST',body());return Group.findById(g._id);}

test('only payer submits; only recipient confirms; pending balances remain unchanged',async()=>{
 const g=await paymentFixture(),id=String(g._id),payload={...payment(g.ledgerVersion),amount:20};
 assert.equal((await request(`/groups/${id}/settlements/paid`,1,'POST',payload)).status,410);
 assert.equal((await request(submitPath(id),0,'POST',payload)).status,403);
 assert.equal((await request(submitPath(id),2,'POST',payload)).status,403);
 assert.equal((await request(submitPath(id),3,'POST',payload)).status,404);
 assert.equal((await request(submitPath(id),1,'POST',payload)).status,200);
 assert.equal((await request(submitPath(id),1,'POST',payload)).status,200);
 let saved=await Group.findById(id);assert.equal(saved.payments.length,0);assert.equal(saved.settlementRequests.length,1);
 assert.equal((await request(respondPath(id,payload.requestId),1,'POST',{action:'confirm'})).status,403);
 assert.equal((await request(respondPath(id,payload.requestId),2,'POST',{action:'confirm'})).status,403);
 assert.equal((await request(respondPath(id,payload.requestId),0,'POST',{action:'confirm'})).status,200);
 assert.equal((await request(respondPath(id,payload.requestId),0,'POST',{action:'confirm'})).status,200);
 saved=(await request('/groups/snapshot',1)).data.groups.find(g=>g._id===id);
 assert.equal(saved.payments.length,1);assert.equal(saved.payments[0].markedBy,users[0]);
 assert.equal(saved.settlementRequests[0].status,'confirmed');assert.equal(require('../../shared/ledger').balances(saved).find(r=>r.userId===users[1]).balance,-30);
 assert.equal((await request(respondPath(id,payload.requestId),0,'POST',{action:'reject'})).status,409);
});

test('admin cannot confirm for another recipient and rejection preserves balances',async()=>{
 const g=await fixture(),id=String(g._id);
 await request('/group-expenses/'+id,0,'POST',{...body(),paidBy:users[2]});
 const payload={...payment((await Group.findById(id)).ledgerVersion),toId:users[2]};
 assert.equal((await request(submitPath(id),1,'POST',payload)).status,200);
 assert.equal((await request(respondPath(id,payload.requestId),0,'POST',{action:'confirm'})).status,403);
 assert.equal((await request(respondPath(id,payload.requestId),2,'POST',{action:'reject'})).status,200);
 assert.equal((await request(respondPath(id,payload.requestId),2,'POST',{action:'reject'})).status,200);
 const saved=await Group.findById(id);assert.equal(saved.payments.length,0);assert.equal(saved.settlementRequests[0].status,'rejected');
 assert.equal((await request(respondPath(id,payload.requestId),2,'POST',{action:'confirm'})).status,409);
});

test('invalid amounts, stale versions and duplicate pending submissions are rejected',async()=>{
 const g=await paymentFixture(),id=String(g._id),payload=payment(g.ledgerVersion);
 for(const amount of [0,-1,0.001,1.001])assert.equal((await request(submitPath(id),1,'POST',{...payload,amount})).status,400);
 assert.equal((await request(submitPath(id),1,'POST',{...payload,amount:51})).status,409);
 assert.equal((await request(submitPath(id),1,'POST',{...payload,expectedVersion:0})).status,409);
 const results=await Promise.all([request(submitPath(id),1,'POST',{...payload,amount:20}),request(submitPath(id),1,'POST',{...payload,amount:20,requestId:crypto.randomUUID()})]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const saved=await Group.findById(id);assert.equal(saved.settlementRequests.length,1);
 assert.equal((await request(submitPath(id),1,'POST',{...payload,amount:10,expectedVersion:saved.ledgerVersion,requestId:crypto.randomUUID()})).status,409);
 assert.equal((await request(`/groups/${id}/members/${users[1]}`,0,'DELETE')).status,409);
});

test('concurrent confirmations apply once and preserve actual receipt after expense edits',async()=>{
 const g=await paymentFixture(),id=String(g._id),payload=payment(g.ledgerVersion);
 await request(submitPath(id),1,'POST',payload);
 const expense=await Expense.findOne({group:id});await request(`/group-expenses/${id}/${expense._id}`,0,'PUT',{...body(),amount:80});
 const results=await Promise.all([request(respondPath(id,payload.requestId),0,'POST',{action:'confirm'}),request(respondPath(id,payload.requestId),0,'POST',{action:'confirm'})]);
 assert.deepEqual(results.map(r=>r.status),[200,200]);
 const saved=(await request('/groups/snapshot',1)).data.groups.find(g=>g._id===id);assert.equal(saved.payments.length,1);assert.equal(require('../../shared/ledger').balances(saved).find(r=>r.userId===users[1]).balance,10);
});

test('UPI settings validate and only update the signed-in account',async()=>{
 assert.equal((await request('/auth/me/upi',0,'PUT',{upiId:'not a upi'})).status,400);
 assert.equal((await request('/auth/me/upi',0,'PUT',{upiId:'alex@bank',userId:users[1]})).status,200);
 assert.equal((await User.findById(users[0])).upiId,'alex@bank');assert.equal((await User.findById(users[1])).upiId,'');
 const g=await fixture(),snapshot=await request('/groups/snapshot',1);
 assert.equal(snapshot.data.groups.find(x=>x._id===String(g._id)).members.find(x=>x._id===users[0]).upiId,'alex@bank');
 assert.equal((await request('/auth/me/upi',0,'PUT',{upiId:''})).status,200);
});

// Password recovery is tested against the disposable database; no email is sent.
test('password recovery hides account existence, consumes tokens once and revokes sessions', async t => {
    const mail = require('../services/passwordEmail'), bcrypt = require('bcryptjs');
    const sent = [];
    t.mock.method(mail, 'configured', () => true);
    t.mock.method(mail, 'sendReset', async (email,token) => sent.push({email,token}));
    const address = 'recovery@example.test';
    const user = await User.create({name:'Recovery',email:address,password:await bcrypt.hash('old-password-123',12)});
    async function auth(path, body, token, method='POST') {
        const r=await fetch(base+'/auth'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});
        return {status:r.status,data:await r.json()};
    }
    const logged=await auth('/login',{email:address,password:'old-password-123'});
    assert.equal(logged.status,200);
    const known=await auth('/forgot-password',{email:address});
    const unknown=await auth('/forgot-password',{email:'absent@example.test'});
    assert.deepEqual(known,unknown); assert.equal(sent.length,1);
    const saved=await User.findById(user._id).select('+passwordResetHash +passwordResetExpires');
    assert.notEqual(saved.passwordResetHash,sent[0].token); assert.equal(saved.passwordResetHash.length,64);
    assert.ok(saved.passwordResetExpires > new Date());
    assert.equal((await auth('/reset-password',{token:sent[0].token,password:'short'})).status,400);
    const results=await Promise.all([auth('/reset-password',{token:sent[0].token,password:'new-password-123'}),auth('/reset-password',{token:sent[0].token,password:'new-password-123'})]);
    assert.deepEqual(results.map(r=>r.status).sort(),[200,400]);
    assert.equal((await auth('/me',undefined,logged.data.token,'GET')).status,401);
    assert.equal((await auth('/login',{email:address,password:'old-password-123'})).status,401);
    const fresh=await auth('/login',{email:address,password:'new-password-123'}); assert.equal(fresh.status,200);
    assert.equal((await auth('/me',undefined,fresh.data.token,'GET')).status,200);
    const profile=await User.findById(user._id).lean();
    assert.equal(profile.passwordResetHash,undefined); assert.equal(profile.password,undefined); assert.equal(profile.authVersion,undefined);
    await auth('/forgot-password',{email:address});
    await User.updateOne({_id:user._id},{$set:{passwordResetExpires:new Date(0)}});
    assert.equal((await auth('/reset-password',{token:sent[1].token,password:'other-password-123'})).status,400);
    assert.equal((await auth('/me/password',{currentPassword:'wrong',password:'other-password-123'},fresh.data.token,'PUT')).status,400);
    assert.equal((await auth('/me/password',{currentPassword:'new-password-123',password:'other-password-123'},fresh.data.token,'PUT')).status,200);
    assert.equal((await auth('/me',undefined,fresh.data.token,'GET')).status,401);
    assert.equal((await auth('/login',{email:address,password:'other-password-123'})).status,200);
});

test('reset requests are throttled and email delivery failure invalidates the token', async t => {
    const mail=require('../services/passwordEmail');
    t.mock.method(mail,'configured',()=>true);
    t.mock.method(mail,'sendReset',async()=>{throw Error('test delivery failure');});
    const address='delivery@example.test';
    const user=await User.create({name:'Delivery',email:address,password:'unused-test-hash'});
    for(let i=0;i<3;i++) assert.equal((await request('/auth/forgot-password',0,'POST',{email:address})).status,200);
    assert.equal((await request('/auth/forgot-password',0,'POST',{email:address})).status,429);
    // Allow the delivery rejection cleanup to finish after the generic HTTP response.
    for(let i=0;i<30;i++) {
        const saved=await User.findById(user._id).select('+passwordResetHash');
        if(!saved.passwordResetHash) break;
        await new Promise(resolve=>setTimeout(resolve,10));
    }
    assert.equal((await User.findById(user._id).select('+passwordResetHash')).passwordResetHash,undefined);
});
