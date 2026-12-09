import { useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '../lib/api';
import { idOf, ledger } from '../lib/money';
import { Button, Field } from './ui';

const categories = ['Travel','Hotel / Stay','Food','Activities','Groceries','Rent','Utilities','Shopping','Transport','Healthcare','Entertainment','Other'];

export default function ExpenseEditor({ group, expense, onSaved, onCancel }) {
  const formRef = useRef(null);
  useEffect(() => { formRef.current?.querySelector('input')?.focus({ preventScroll: true }); }, []);
  const today = new Date().toISOString().slice(0,10);
  const [form, setForm] = useState(() => ({ title:expense?.title || '', amount:expense?.amount ?? '', category:expense?.category || 'Food', paidBy:idOf(expense?.paidBy || group.members[0]), splitType:expense?.splitType || 'equal', note:expense?.note || '', isRecurring:expense?.isRecurring || false, frequency:expense?.frequency || 'monthly', startDate:expense?.startDate || today, nextDueDate:expense?.nextDueDate || ledger.advanceDate(today,'monthly'), endDate:expense?.endDate || '' }));
  const [shares,setShares] = useState(() => Object.fromEntries((expense?.splits || group.members.map(user=>({user,amount:''}))).map(s=>[idOf(s.user),s.amount])));
  const [customCategory,setCustomCategory] = useState(Boolean(expense?.category && !categories.includes(expense.category)));
  const [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const change = event => setForm(f=>({...f,[event.target.name]:event.target.type==='checkbox'?event.target.checked:event.target.value}));
  async function submit(event) {
    event.preventDefault(); setError('');
    const amount = Number(form.amount), selected = Object.keys(shares);
    if (!form.title.trim() || !form.category.trim() || !Number.isFinite(amount) || amount<=0 || amount>1e9 || Math.abs(amount*100-Math.round(amount*100))>0.00001) return setError('Enter a title, category and positive amount with at most two decimal places.');
    if (!selected.length || selected.some(id=>!group.members.some(m=>idOf(m)===id))) return setError('Select active participants. Remove any former members from this expense first.');
    if (form.splitType==='custom' && (selected.some(id=>shares[id]==='' || Number(shares[id])<0 || !Number.isFinite(Number(shares[id])) || Math.abs(Number(shares[id])*100-Math.round(Number(shares[id])*100))>0.00001) || selected.reduce((s,id)=>s+Math.round(Number(shares[id])*100),0)!==Math.round(amount*100))) return setError('Custom shares must use two decimal places or fewer and add up to the expense amount.');
    if (form.isRecurring) {
      try { for (const d of [form.startDate,form.nextDueDate,...(form.endDate?[form.endDate]:[])]) ledger.advanceDate(d,form.frequency); }
      catch { return setError('Enter valid recurring dates.'); }
      if (form.nextDueDate<=form.startDate || (form.endDate && form.nextDueDate>form.endDate)) return setError('The next occurrence must be after the first expense date and within the end date.');
    }
    setBusy(true);
    try {
      const body = {...form,amount,splits:selected.map(user=>({user,...(form.splitType==='custom'?{amount:Number(shares[user])}:{})}))};
      const path = `/group-expenses/${group._id}`;
      if (expense) await api.put(`${path}/${expense._id}`,body); else await api.post(path,body);
      onSaved();
    } catch(e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  const inactive = Object.keys(shares).filter(id=>!group.members.some(m=>idOf(m)===id));
  return <form ref={formRef} onSubmit={submit} className="panel mb-6 space-y-5 p-6" aria-label={expense?'Edit expense':'Add expense'}>
    <h2 className="text-xl font-semibold">{expense?'Edit expense':'Add expense'}</h2>
    <fieldset disabled={busy} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2"><Field id="expense-title" label="Expense title" name="title" value={form.title} onChange={change} required maxLength={200}/><Field id="expense-amount" label="Amount (₹)" name="amount" type="number" min="0.01" max="1000000000" step="0.01" value={form.amount} onChange={change} required/><div><label className="field-label" htmlFor="expense-category">Category</label><select id="expense-category" className="input mt-2" value={customCategory?'__custom':form.category} onChange={e=>{const custom=e.target.value==='__custom';setCustomCategory(custom);setForm(f=>({...f,category:custom?'':e.target.value}));}}>{categories.map(c=><option key={c} value={c}>{c}</option>)}<option value="__custom">Custom category…</option></select>{customCategory&&<Field id="custom-category" label="Custom category" name="category" value={form.category} onChange={change} required maxLength={100}/>}</div><label className="field-label">Paid by<select className="input mt-2" name="paidBy" value={form.paidBy} onChange={change} required><option value="">Choose member</option>{group.members.map(m=><option key={idOf(m)} value={idOf(m)}>{m.name}</option>)}</select></label></div>
      <label className="field-label">Split method<select className="input mt-2" name="splitType" value={form.splitType} onChange={change}><option value="equal">Equal shares</option><option value="custom">Custom amounts</option></select></label>
      <fieldset className="space-y-3"><legend className="mb-3 font-medium">Participants</legend>{group.members.map(m=><div key={idOf(m)} className="flex flex-wrap items-center gap-3"><label className="flex flex-1 items-center gap-2"><input type="checkbox" checked={Object.hasOwn(shares,idOf(m))} onChange={e=>setShares(s=>{const copy={...s};if(e.target.checked)copy[idOf(m)]='';else delete copy[idOf(m)];return copy;})}/>{m.name}</label>{form.splitType==='custom'&&Object.hasOwn(shares,idOf(m))&&<input className="input w-36" aria-label={`${m.name} share`} type="number" min="0" step="0.01" value={shares[idOf(m)]} onChange={e=>setShares(s=>({...s,[idOf(m)]:e.target.value}))}/>}</div>)}{inactive.map(id=><Button key={id} type="button" variant="secondary" onClick={()=>setShares(s=>{const copy={...s};delete copy[id];return copy;})}>Remove former participant {id.slice(-6)}</Button>)}</fieldset>
      <Field id="expense-note" label="Note (optional)" name="note" value={form.note} onChange={change}/>
      {group.purpose==='household'&&<><label className="flex items-center gap-2"><input type="checkbox" name="isRecurring" checked={form.isRecurring} onChange={change}/>Repeat this expense</label>{form.isRecurring&&<div className="space-y-4 rounded-xl bg-slate-50 p-4"><p className="text-sm text-slate-600">Saving records this expense once. Use “Record next occurrence” when the next payment is due; future expenses are not added automatically.</p><label className="field-label">Frequency<select className="input mt-2" name="frequency" value={form.frequency} onChange={change}>{['weekly','monthly','yearly'].map(f=><option key={f}>{f}</option>)}</select></label><div className="grid gap-4 sm:grid-cols-3"><Field id="start-date" label="First expense date" type="date" name="startDate" value={form.startDate} onChange={change} required/><Field id="next-date" label="Next occurrence" type="date" name="nextDueDate" value={form.nextDueDate} onChange={change} required/><Field id="end-date" label="End date (optional)" type="date" name="endDate" value={form.endDate} onChange={change}/></div></div>}</>}
    </fieldset>
    {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
    <div className="flex flex-wrap gap-3"><Button disabled={busy}>{busy?'Saving…':'Save expense'}</Button><Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button></div>
  </form>;
}
