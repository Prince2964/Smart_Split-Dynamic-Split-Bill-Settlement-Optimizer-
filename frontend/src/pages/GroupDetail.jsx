import { Link, useParams } from 'react-router-dom';
import { Users, ReceiptText, ArrowLeft } from 'lucide-react';
import { useGroups } from '../context/GroupsContext';
import { useAuth } from '../context/AuthContext';
import { date, idOf, ledger, money, purposeLabel } from '../lib/money';
import { EmptyState, ErrorState, Loading, PageHeader } from '../components/ui';

export default function GroupDetail() {
  const { groupId } = useParams(), { user } = useAuth();
  const { groups, loading, error, refresh } = useGroups();
  if (loading) return <Loading/>;
  if (error) return <ErrorState message={error} onRetry={refresh}/>;
  const group = groups.find(g => g._id===groupId);
  if (!group) return <div className="panel"><EmptyState title="Group unavailable" description="This group may have been deleted, or you may no longer be a member." action={<Link className="btn btn-secondary mt-5" to="/groups">Back to groups</Link>}/></div>;
  const balances = ledger.balances(group), settlements = ledger.simplify(balances);
  const total = (group.expenses || []).reduce((s,e)=>s+e.amount,0);
  const balance = balances.find(b=>b.userId===user.id)?.balance || 0;
  return <><Link to="/groups" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500"><ArrowLeft size={16}/>My groups</Link><PageHeader eyebrow={purposeLabel(group.purpose)} title={group.name} description={group.description || 'All the details. Everyone on the same page.'}/>
    <section className="mb-7 grid grid-cols-2 gap-4 lg:grid-cols-4">{[['Total expenses',money(total)],['Active members',group.members.length],['Your balance',money(balance)],['Suggested transfers',settlements.length]].map(([label,value])=><article key={label} className="panel p-5"><p className="text-sm text-slate-500">{label}</p><strong className="mt-3 block text-2xl font-semibold tabular-nums">{value}</strong></article>)}</section>
    <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]"><section className="panel p-6"><h2 className="mb-5 flex items-center gap-2 text-xl font-semibold"><ReceiptText size={20}/>Expense history</h2>{group.expenses.length ? <ul className="divide-y divide-slate-100">{group.expenses.map(expense=><li className="flex justify-between gap-4 py-4" key={expense._id}><div><p className="font-medium">{expense.title}</p><p className="mt-1 text-sm text-slate-500">{expense.paidBy?.name || 'Member'} paid · {expense.category} · {date(expense.createdAt)}</p></div><strong className="shrink-0 text-sm tabular-nums">{money(expense.amount)}</strong></li>)}</ul>:<EmptyState title="A fresh start" description="No expenses in this group yet."/>}</section>
    <section className="panel p-6"><h2 className="mb-5 flex items-center gap-2 text-xl font-semibold"><Users size={20}/>Members</h2><ul className="divide-y divide-slate-100">{group.members.map(member=><li key={idOf(member)} className="py-4"><p className="font-medium">{member.name} {idOf(member)===user.id&&<span className="ml-1 text-xs text-emerald-700">You</span>}</p><p className="mt-1 break-all text-sm text-slate-500">{member.email}</p></li>)}</ul></section></div>
    <section className="panel mt-6 overflow-x-auto p-6"><h2 className="mb-5 text-xl font-semibold">Outstanding balances</h2><table className="w-full text-left text-sm"><thead><tr className="border-b border-slate-200 text-slate-500"><th className="pb-3 font-medium">Member</th><th className="pb-3 text-right font-medium">Paid</th><th className="pb-3 text-right font-medium">Share</th><th className="pb-3 text-right font-medium">Balance</th></tr></thead><tbody>{balances.map(row=><tr key={row.userId} className="border-b border-slate-100 last:border-0"><td className="py-4 pr-3">{row.name}</td><td className="text-right tabular-nums">{money(row.paid)}</td><td className="text-right tabular-nums">{money(row.share)}</td><td className={`text-right font-semibold tabular-nums ${row.balance<0?'text-rose-600':'text-emerald-700'}`}>{money(row.balance)}</td></tr>)}</tbody></table><p className="mt-4 text-xs text-slate-500">Balances include recorded payments. A negative balance means money owed.</p></section>
    <section className="panel mt-6 p-6"><h2 className="text-xl font-semibold">Settlement plan</h2><p className="mb-5 mt-2 text-sm text-slate-500">Suggested transfers based on the current balances.</p>{settlements.length ? <ul className="space-y-3">{settlements.map(item=><li key={`${item.fromId}-${item.toId}`} className="flex flex-wrap justify-between gap-3 rounded-xl bg-emerald-50/60 p-4"><span className="text-sm"><strong>{item.from}</strong> pays <strong>{item.to}</strong></span><strong className="text-emerald-800">{money(item.amount)}</strong></li>)}</ul>:<EmptyState title="Everyone is settled" description="No payments are outstanding in this group."/>}</section>
  </>;
}
