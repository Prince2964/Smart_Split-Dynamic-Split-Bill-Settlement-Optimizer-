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
test('payment API validates, persists, is idempotent, and updates shared balances', async () => {
    const group = await fixture(), id=String(group._id);
    assert.equal((await request('/group-expenses/'+id,0,'POST',body())).status,201);
    const fresh = await Group.findById(id), payload=payment(fresh.ledgerVersion);
    assert.equal((await request(`/groups/${id}/settlements/paid`,2,'POST',payload)).status,403);
    assert.equal((await request(`/groups/${id}/settlements/paid`,3,'POST',payload)).status,404);
    assert.equal((await request(`/groups/${id}/settlements/paid`,1,'POST',{...payload,amount:51})).status,409);
    assert.equal((await request(`/groups/${id}/settlements/paid`,1,'POST',payload)).status,200);
    assert.equal((await request(`/groups/${id}/settlements/paid`,1,'POST',payload)).status,200);
    assert.equal((await Group.findById(id)).payments.length,1);
    const snapshot = await request('/groups/snapshot',1);
    const saved = snapshot.data.groups.find(g=>g._id===id);
    assert.ok(require('../../shared/ledger').balances(saved).every(r=>r.balance===0));
});
test('concurrent distinct payment requests record only one transfer', async () => {
    const group=await fixture(),id=String(group._id);
    await request('/group-expenses/'+id,0,'POST',body());
    const v=(await Group.findById(id)).ledgerVersion;
    const results=await Promise.all([request(`/groups/${id}/settlements/paid`,1,'POST',payment(v)),request(`/groups/${id}/settlements/paid`,1,'POST',payment(v))]);
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
    assert.equal((await Group.findById(id)).payments.length,1);
});
test('expense mutation invalidates a stale payment and keeps prior payment history', async () => {
    const group=await fixture(),id=String(group._id);
    const created=await request('/group-expenses/'+id,0,'POST',body());
    const v=(await Group.findById(id)).ledgerVersion;
    assert.equal((await request(`/group-expenses/${id}/${created.data.expense._id}`,0,'PUT',{...body(),amount:120})).status,200);
    assert.equal((await request(`/groups/${id}/settlements/paid`,1,'POST',payment(v))).status,409);
    const fresh=(await Group.findById(id)).ledgerVersion;
    assert.equal((await request(`/groups/${id}/settlements/paid`,1,'POST',{...payment(fresh),amount:60})).status,200);
    assert.equal((await request(`/group-expenses/${id}/${created.data.expense._id}`,0,'DELETE')).status,200);
    assert.equal((await Group.findById(id)).payments.length,1);
});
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


test('partial payments persist, reject overpayment and settle the remaining balance', async () => {
    const group=await fixture(),id=String(group._id),path=`/groups/${id}/settlements/paid`;
    await request('/group-expenses/'+id,0,'POST',body());
    const payload={...payment((await Group.findById(id)).ledgerVersion),amount:20};
    assert.equal((await request(path,1,'POST',payload)).status,200);
    assert.equal((await request(path,1,'POST',payload)).status,200);
    assert.equal((await Group.findById(id)).payments.length,1);
    assert.equal((await request(path,1,'POST',{...payload,amount:21})).status,409);
    const snapshot=await request('/groups/snapshot',1),saved=snapshot.data.groups.find(g=>g._id===id);
    assert.equal(require('../../shared/ledger').balances(saved).find(r=>r.userId===users[1]).balance,-30);
    const remaining={...payment(saved.ledgerVersion),amount:30};
    for(const amount of [0,-1,0.001,1.001])assert.equal((await request(path,1,'POST',{...remaining,amount})).status,400);
    assert.equal((await request(path,1,'POST',{...remaining,amount:31})).status,409);
    assert.equal((await request(path,1,'POST',{...remaining,fromId:users[0],toId:users[1]})).status,409);
    assert.equal((await request(path,1,'POST',remaining)).status,200);
    const result=(await request('/groups/snapshot',1)).data.groups.find(g=>g._id===id);
    assert.equal(result.payments.length,2);
    assert.ok(result.payments.every(p=>p.markedBy===users[1]&&p.paidAt));
    assert.ok(require('../../shared/ledger').balances(result).every(r=>r.balance===0));
});

test('concurrent partial payments cannot use the same stale balance version',async()=>{
    const group=await fixture(),id=String(group._id),path=`/groups/${id}/settlements/paid`;
    await request('/group-expenses/'+id,0,'POST',body());
    const version=(await Group.findById(id)).ledgerVersion;
    const results=await Promise.all([request(path,1,'POST',{...payment(version),amount:20}),request(path,1,'POST',{...payment(version),amount:20})]);
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
    assert.equal((await Group.findById(id)).payments.length,1);
});
