import { Link, useParams } from 'react-router-dom';
import { useState } from 'react';
import { api, errorMessage } from '../lib/api';
import ExpenseEditor from '../components/ExpenseEditor';
import { BudgetPanel, MemberPanel } from '../components/GroupControls';
import { Users, ReceiptText, ArrowLeft } from 'lucide-react';
import { useGroups } from '../context/GroupsContext';
import { useAuth } from '../context/AuthContext';
import { date, idOf, ledger, money, purposeLabel } from '../lib/money';
import { Button, EmptyState, ErrorState, Loading, PageHeader } from '../components/ui';

export default function GroupDetail() {
  const {groupId}=useParams();
  return <GroupWorkspace key={groupId}/>;
}
function GroupWorkspace() {
  const { groupId } = useParams(), { user } = useAuth();
  const { groups, loading, error, refresh } = useGroups();
  const [editor,setEditor]=useState(null),[deleting,setDeleting]=useState(null),[busy,setBusy]=useState(false),[actionError,setActionError]=useState('');
  async function mutate(path,method,body) {
    setBusy(true);setActionError('');
    try { await api[method](path,body);setDeleting(null);refresh(); }
    catch(e){setActionError(errorMessage(e));}finally{setBusy(false);}
  }
  if (loading) return <Loading/>;
  if (error) return <ErrorState message={error} onRetry={refresh}/>;
  const group = groups.find(g => g._id===groupId);
  if (!group) return <div className="panel"><EmptyState title="Group unavailable" description="This group may have been deleted, or you may no longer be a member." action={<Link className="btn btn-secondary mt-5" to="/groups">Back to groups</Link>}/></div>;
  const balances = ledger.balances(group), settlements = ledger.simplify(balances);
  const total = (group.expenses || []).reduce((s,e)=>s+e.amount,0);
  const balance = balances.find(b=>b.userId===user.id)?.balance || 0;
  return <><Link to="/groups" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500"><ArrowLeft size={16}/>My groups</Link><PageHeader eyebrow={purposeLabel(group.purpose)} title={group.name} description={group.description || 'All the details. Everyone on the same page.'}/>
    <section className="mb-7 grid grid-cols-2 gap-4 lg:grid-cols-4">{[['Total expenses',money(total)],['Active members',group.members.length],['Your balance',money(balance)],['Suggested transfers',settlements.length]].map(([label,value])=><article key={label} className="panel p-5"><p className="text-sm text-slate-500">{label}</p><strong className="mt-3 block text-2xl font-semibold tabular-nums">{value}</strong></article>)}</section>
    <div className="mb-6 flex flex-wrap gap-3"><Button disabled={busy} onClick={()=>{setEditor({});setDeleting(null);}}>Add expense</Button><Button variant="secondary" disabled={busy} onClick={refresh}>Refresh group</Button></div>
    {editor&&<ExpenseEditor key={editor._id || 'new'} group={group} expense={editor._id?editor:undefined} onCancel={()=>setEditor(null)} onSaved={()=>{setEditor(null);refresh();}}/>}
    {actionError&&<p role="alert" className="mb-5 text-rose-700">{actionError}</p>}
    {deleting&&<div className="panel mb-6 space-y-4 border-rose-200 p-5"><p>Delete “{deleting.title}”? This permanently removes the expense and recalculates balances. Recorded payments remain.</p><div className="flex gap-3"><Button disabled={busy} onClick={()=>mutate(`/group-expenses/${group._id}/${deleting._id}`,'delete')}>Confirm delete</Button><Button variant="secondary" disabled={busy} onClick={()=>setDeleting(null)}>Cancel deletion</Button></div></div>}
    <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]"><section className="panel p-6"><h2 className="mb-5 flex items-center gap-2 text-xl font-semibold"><ReceiptText size={20}/>Expense history</h2>{group.expenses.length ? <ul className="divide-y divide-slate-100">{group.expenses.map(expense=>{
      const editable=idOf(group.createdBy)===user.id||idOf(expense.createdBy)===user.id;
      const due=expense.isRecurring&&expense.nextDueDate<=new Date().toISOString().slice(0,10)&&(!expense.endDate||expense.nextDueDate<=expense.endDate);
      return <li className="py-4" key={expense._id}><div className="flex justify-between gap-4"><div className="min-w-0"><p className="break-words font-medium">{expense.title}</p><p className="mt-1 text-sm text-slate-500">{expense.paidBy?.name || 'Member'} paid · {expense.category} · {date(expense.createdAt)}</p>{expense.note&&<p className="mt-2 break-words text-sm text-slate-600">{expense.note}</p>}</div><strong className="shrink-0 text-sm tabular-nums">{money(expense.amount)}</strong></div>
        <details className="mt-3 text-sm"><summary className="cursor-pointer text-slate-500">Split details</summary><ul className="mt-2 space-y-1">{expense.splits.map(s=><li key={idOf(s.user)}>{s.user?.name || group.members.find(m=>idOf(m)===idOf(s.user))?.name || 'Former member'}: {money(s.amount)}</li>)}</ul></details>
        {expense.isRecurring&&<p className="mt-3 text-sm text-emerald-800">Repeats {expense.frequency} · Next: {expense.nextDueDate}{expense.endDate&&` · Ends: ${expense.endDate}`}</p>}
        <div className="mt-3 flex flex-wrap gap-4">{editable&&<><button className="text-sm font-medium text-emerald-700" disabled={busy} onClick={()=>{setEditor(expense);setDeleting(null);}}>Edit {expense.title}</button><button className="text-sm text-rose-700" disabled={busy} onClick={()=>{setDeleting(expense);setEditor(null);setActionError('');}}>Delete {expense.title}</button></>}{due&&<Button variant="secondary" disabled={busy} onClick={()=>mutate(`/group-expenses/${group._id}/${expense._id}/generate`,'post',{dueDate:expense.nextDueDate})}>Record next occurrence: {expense.title}</Button>}</div>
      </li>;
    })}</ul>:<EmptyState title="A fresh start" description="Add your first shared expense above."/>}</section>
    <MemberPanel key={group._id+group.ledgerVersion} group={group} user={user} refresh={refresh}/></div>
    <BudgetPanel key={'budget-'+group._id+group.ledgerVersion} group={group} isAdmin={idOf(group.createdBy)===user.id} refresh={refresh}/>
    <section className="panel mt-6 overflow-x-auto p-6"><h2 className="mb-5 text-xl font-semibold">Outstanding balances</h2><table className="w-full text-left text-sm"><thead><tr className="border-b border-slate-200 text-slate-500"><th className="pb-3 font-medium">Member</th><th className="pb-3 text-right font-medium">Paid</th><th className="pb-3 text-right font-medium">Share</th><th className="pb-3 text-right font-medium">Balance</th></tr></thead><tbody>{balances.map(row=><tr key={row.userId} className="border-b border-slate-100 last:border-0"><td className="py-4 pr-3">{row.name}</td><td className="text-right tabular-nums">{money(row.paid)}</td><td className="text-right tabular-nums">{money(row.share)}</td><td className={`text-right font-semibold tabular-nums ${row.balance<0?'text-rose-600':'text-emerald-700'}`}>{money(row.balance)}</td></tr>)}</tbody></table><p className="mt-4 text-xs text-slate-500">Balances include recorded payments. A negative balance means money owed.</p></section>
    <section className="panel mt-6 p-6"><h2 className="text-xl font-semibold">Settlement plan</h2><p className="mb-5 mt-2 text-sm text-slate-500">Suggested transfers based on the current balances.</p>{settlements.length ? <ul className="space-y-3">{settlements.map(item=><li key={`${item.fromId}-${item.toId}`} className="flex flex-wrap justify-between gap-3 rounded-xl bg-emerald-50/60 p-4"><span className="text-sm"><strong>{item.from}</strong> pays <strong>{item.to}</strong></span><strong className="text-emerald-800">{money(item.amount)}</strong></li>)}</ul>:<EmptyState title="Everyone is settled" description="No payments are outstanding in this group."/>}</section>
  </>;
}
