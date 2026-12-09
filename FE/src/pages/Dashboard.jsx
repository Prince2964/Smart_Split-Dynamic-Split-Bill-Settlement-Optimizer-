import { Link } from 'react-router-dom';
import { ReceiptText, RefreshCw, Wallet, ArrowDownLeft, ArrowUpRight, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGroups } from '../context/GroupsContext';
import { summarize, money, date } from '../lib/money';
import { PageHeader, CreateGroupLink, GroupCard, Loading, ErrorState, EmptyState } from '../components/ui';

export default function Dashboard() {
  const { user } = useAuth();
  const { groups, loading, error, refresh } = useGroups();
  if (loading) return <Loading/>;
  if (error) return <ErrorState message={error} onRetry={refresh}/>;
  const summary = summarize(groups, user.id);
  const cards = [['Total shared spending',summary.spent,'Across all your groups',Wallet],['Your share',summary.share,'Your portion of expenses',Users],['You are owed',summary.owed,'After recorded payments',ArrowDownLeft],['You owe',summary.owes,'After recorded payments',ArrowUpRight]];
  return <>
    <PageHeader eyebrow="YOUR WORKSPACE" title={`Good to see you, ${user.name.split(' ')[0]}`} description="A little overview. A lot less keeping track."><CreateGroupLink/></PageHeader>
    <section aria-label="Financial overview" className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-5">{cards.map(([label,value,hint,Icon],index)=><article key={label} className={`rounded-2xl border p-5 sm:p-6 ${index===0?'border-[#103f34] bg-[#103f34] text-white':'border-slate-200/80 bg-white'}`}><div className={`mb-6 flex items-center justify-between gap-2 text-sm ${index===0?'text-emerald-100/80':'text-slate-500'}`}><span>{label}</span><Icon size={18} className="hidden shrink-0 sm:block"/></div><strong className={`break-words text-2xl font-semibold tracking-tight tabular-nums xl:text-3xl ${index===2?'text-emerald-700':index===3?'text-rose-600':''}`}>{money(value)}</strong><p className={`mt-2 text-xs ${index===0?'text-emerald-100/80':'text-slate-500'}`}>{hint}</p></article>)}</section>
    <div className="mt-8 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <section className="panel p-6"><div className="mb-3 flex items-center justify-between"><div><p className="eyebrow">LATEST ACTIVITY</p><h2 className="mt-2 text-xl font-semibold">Recent expenses</h2></div><button className="grid min-h-11 min-w-11 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" onClick={refresh} aria-label="Refresh workspace"><RefreshCw size={18}/></button></div>
        {summary.expenses.length ? <ul>{summary.expenses.slice(0,5).map(expense=><li key={expense._id} className="border-b border-slate-100 last:border-0"><Link to={`/groups/${expense.groupId}`} className="flex items-center gap-3 py-5"><span className="rounded-xl bg-slate-50 p-3 text-emerald-700"><ReceiptText size={20}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{expense.title}</p><p className="mt-1 truncate text-xs text-slate-500">{expense.groupName} · {date(expense.createdAt)}</p></div><strong className="text-sm font-semibold tabular-nums">{money(expense.amount)}</strong></Link></li>)}</ul>:<EmptyState title="Your shared story starts here" description="Create a group, invite your people, and add your first shared expense." action={<Link className="btn btn-primary mt-5" to="/groups/new">Create your first group</Link>}/>}
      </section>
      <section className="panel p-6"><p className="eyebrow">THE BIG PICTURE</p><h2 className="mb-7 mt-2 text-xl font-semibold">Spending by category</h2>{summary.categories.length ? summary.categories.slice(0,6).map(([category,amount],index)=><div key={category} className="mb-6"><div className="mb-2 flex justify-between gap-2 text-sm"><span className="text-slate-600">{category}</span><strong className="font-medium">{money(amount)}</strong></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${['bg-emerald-700','bg-emerald-500','bg-amber-400'][index%3]}`} style={{width:`${amount/summary.spent*100}%`}}/></div></div>):<EmptyState title="Room for your next adventure" description="Category totals will appear as your group records expenses."/>}<p className="mt-5 text-xs text-slate-400">Full expense amounts across your groups.</p></section>
    </div>
    <section className="mt-9"><div className="mb-5 flex items-center justify-between"><div><p className="eyebrow">BETTER TOGETHER</p><h2 className="mt-2 text-xl font-semibold">Your groups <span className="ml-2 text-sm font-normal text-slate-400">{groups.length}</span></h2></div><Link to="/groups" className="text-sm font-semibold text-emerald-700">View all groups</Link></div><div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{groups.slice(0,3).map(group=><GroupCard key={group._id} group={group}/>)}</div></section>
  </>;
}
