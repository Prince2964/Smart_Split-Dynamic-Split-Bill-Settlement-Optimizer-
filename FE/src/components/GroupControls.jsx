import { useState } from 'react';
import { api, errorMessage } from '../lib/api';
import { idOf, money } from '../lib/money';
import { Button, Field } from './ui';

export function BudgetPanel({group, isAdmin, refresh}) {
  const categories=['Travel','Hotel / Stay','Food','Activities'];
  const [editing,setEditing]=useState(false), [total,setTotal]=useState(group.budget?.total || 0), [limits,setLimits]=useState(group.budget?.categories || {});
  const [busy,setBusy]=useState(false), [error,setError]=useState('');
  const spent=group.expenses.reduce((s,e)=>s+e.amount,0), budget=Number(group.budget?.total || 0);
  async function save(e) {
    e.preventDefault();setBusy(true);setError('');
    try { await api.put(`/groups/${group._id}/budget`,{total:Number(total),categories:Object.fromEntries(categories.map(c=>[c,Number(limits[c] || 0)]))});setEditing(false);refresh(); }
    catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  return <section className="panel mt-6 p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Budget</h2>{isAdmin&&!editing&&<Button variant="secondary" onClick={()=>setEditing(true)}>Edit budget</Button>}</div><p className="mt-4 text-slate-600">Spent {money(spent)}{budget>0?` of ${money(budget)} · ${spent>budget?'Over budget by':'Remaining'} ${money(Math.abs(budget-spent))}`:' · No overall limit set'}</p>
    {budget>0&&<progress className="mt-4 h-3 w-full accent-emerald-700" aria-label="Budget used" max={budget} value={Math.min(spent,budget)}/>}
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">{categories.filter(c=>group.budget?.categories?.[c]>0).map(c=><li key={c} className="text-sm">{c}: {money(group.expenses.filter(e=>e.category===c).reduce((s,e)=>s+e.amount,0))} / {money(group.budget.categories[c])}</li>)}</ul>
    {editing&&<form onSubmit={save} className="mt-5 space-y-4"><fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2"><Field id="budget-total" label="Overall budget (₹)" type="number" min="0" max="1000000000" step="0.01" value={total} onChange={e=>setTotal(e.target.value)}/>{categories.map((c,i)=><Field key={c} id={`budget-${i}`} label={`${c} budget (₹)`} type="number" min="0" max="1000000000" step="0.01" value={limits[c] || ''} onChange={e=>setLimits(s=>({...s,[c]:e.target.value}))}/>)}</fieldset><p className="text-xs text-slate-500">Zero removes a limit. Category limits must fit within the overall budget when set.</p>{error&&<p role="alert" className="text-rose-700">{error}</p>}<div className="flex gap-3"><Button disabled={busy}>{busy?'Saving…':'Save budget'}</Button><Button type="button" variant="secondary" disabled={busy} onClick={()=>{setEditing(false);setError('');}}>Cancel</Button></div></form>}
  </section>;
}

export function MemberPanel({group,user,refresh}) {
  const admin=idOf(group.createdBy)===user.id;
  const [email,setEmail]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[link,setLink]=useState(''),[showLink,setShowLink]=useState(false),[removing,setRemoving]=useState(null);
  async function invite(type) {
    setBusy(true);setError('');setMessage('');setLink('');setShowLink(false);
    try {
      const {data}=await api.post(`/groups/${group._id}/invitations/${type}`,type==='email'?{email:email.trim().toLowerCase()}:{});
      if(type==='link') {
        const token=new URL(data.invitation.inviteUrl,window.location.origin).searchParams.get('token');
        if(!token)throw new Error('The server returned an invalid invitation link.');
        setLink(`${window.location.origin}/join?token=${encodeURIComponent(token)}`);
      }
      setMessage(type==='email'?'Invitation email sent.':'Invitation link created. Share it only with intended group members.');setEmail('');
    } catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  async function copyLink() {
    setError('');
    try { await navigator.clipboard.writeText(link); setShowLink(false); setMessage('Invitation link copied.'); }
    catch { setShowLink(true); setError('Copy is unavailable. Select the invitation link below and copy it manually.'); }
  }
  async function shareLink() {
    setError('');
    if (!navigator.share) return copyLink();
    try { await navigator.share({title:`Join ${group.name} on SplitSmart`,text:'Join our shared expense group.',url:link});setMessage('Invitation shared.'); }
    catch(e) { if(e.name!=='AbortError') setError('Sharing is unavailable. Use Copy link instead.'); }
  }
  async function remove() {
    setBusy(true);setError('');setMessage('');
    try{await api.delete(`/groups/${group._id}/members/${idOf(removing)}`);setRemoving(null);refresh();}
    catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  return <section className="panel p-6"><h2 className="mb-5 text-xl font-semibold">Members</h2><ul className="divide-y divide-slate-100">{group.members.map(m=><li key={idOf(m)} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="font-medium">{m.name}{idOf(m)===user.id?' · You':''}{idOf(m)===idOf(group.createdBy)?' · Admin':''}</p><p className="mt-1 break-all text-sm text-slate-500">{m.email}</p></div>{admin&&idOf(m)!==user.id&&<button className="text-sm text-rose-700" disabled={busy} onClick={()=>{setRemoving(m);setError('');}}>Remove {m.name}</button>}</li>)}</ul>
    {removing&&<div className="my-4 rounded-xl border border-rose-200 p-4"><p className="mb-3">Remove {removing.name}? Their balance must be settled first. Existing expense history will remain.</p><div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={remove}>Confirm removal</Button><Button variant="secondary" disabled={busy} onClick={()=>setRemoving(null)}>Cancel removal</Button></div></div>}
    {admin&&<div className="mt-5 space-y-4 border-t border-slate-100 pt-5"><h3 className="font-semibold">Invite a member</h3><form className="space-y-3" onSubmit={e=>{e.preventDefault();invite('email');}}><Field id="invite-email" label="Member email" type="email" required value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/><Button disabled={busy}>Send email invitation</Button></form><Button variant="secondary" disabled={busy} onClick={()=>invite('link')}>Create invitation link</Button>{link&&<>{showLink&&<Field id="invite-link" label="Shareable invitation link" value={link} readOnly onFocus={e=>e.target.select()}/>}<div className="flex flex-wrap gap-3"><Button type="button" onClick={shareLink}>Share invitation</Button><Button type="button" variant="secondary" onClick={copyLink}>Copy link</Button></div></>}</div>}
    {message&&<p role="status" className="mt-4 text-sm text-emerald-700">{message}</p>}{error&&<p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}
  </section>;
}
