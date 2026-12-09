// Disposable local database for UI verification. Never connects to Atlas.
const path = require('node:path');
process.env.MONGOMS_DOWNLOAD_DIR = path.resolve(__dirname, '../../.cache/mongodb-binaries');
process.env.JWT_SECRET = 'preview-only-secret-never-use-in-production';
process.env.FRONTEND_URL = process.env.PREVIEW_FRONTEND_URL || 'http://127.0.0.1:5500';
process.env.RESEND_API_KEY = '';
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
async function start() {
    const replica = await MongoMemoryReplSet.create({ replSet:{count:1},binary:{version:'7.0.24'} });
    await mongoose.connect(replica.getUri(),{dbName:'splitsmart_ui_preview'});
    const User = require('../models/User'), Group = require('../models/Group'), Expense = require('../models/GroupExpense');
    const password = await bcrypt.hash('PreviewOnly123!',12);
    const people = await User.create([
        {name:'Alex Morgan',email:'preview@example.test',password},
        {name:'Priya Sharma',email:'priya@example.test',password},
        {name:'Sam Wilson',email:'sam@example.test',password}
    ]);
    for (const [name,purpose,amount,category] of [['Demo · Goa weekend','trip',9600,'Travel'],['Demo · Our apartment','household',2400,'Groceries'],['Demo · Friday dinner','custom',1800,'Food']]) {
        const group = await Group.create({name,purpose,createdBy:people[0]._id,members:people.map(p=>p._id),budget:{total:15000,categories:{Travel:10000,Food:3000}},meta:{destination:'Goa'}});
        await Expense.create({group:group._id,title:category==='Travel'?'Weekend train tickets':category==='Food'?'Dinner at the cafe':'Weekly grocery shop',amount,category,paidBy:people[0]._id,splitType:'equal',splits:people.map(p=>({user:p._id,amount:amount/3})),createdBy:people[0]._id});
    }
    const app = require('../server');
    const port = Number(process.env.PREVIEW_PORT || 3000);
    const server = app.listen(port,'127.0.0.1',()=>console.log(`Disposable preview API ready on port ${port}. Login: preview@example.test / PreviewOnly123!`));
    const close = async()=>{server.close();await mongoose.disconnect();await replica.stop();process.exit(0);};
    process.on('SIGINT',close);process.on('SIGTERM',close);
}
start().catch(error=>{console.error(error.name);process.exit(1);});
