import { useRef, useState } from 'react';
import { api, errorMessage } from '../lib/api';
import UpiPayment from './UpiPayment';
import { date, idOf, ledger, money } from '../lib/money';
import { Button, EmptyState, Field } from './ui';

// Preserve the request ID across reloads when a response is lost. The server
// checks the ID before the version, so retrying cannot record the same payment twice.
function readPending(key) {
  try {
    const value=JSON.parse(sessionStorage.getItem(key));
    return value && typeof value.requestId==='string' && typeof value.fromId==='string' && typeof value.toId==='string' && Number.isFinite(value.amount) && Number.isSafeInteger(value.expectedVersion) ? value : null;
  } catch { return null; }
}
export default function Settlements({group,user,refresh}) {
  const key=`splitsmart:pending-submission:${user.id}:${group._id}`;
  const [pending,setPending]=useState(()=>readPending(key));
  const [selected,setSelected]=useState(null),[amount,setAmount]=useState(''),[confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[conflict,setConflict]=useState(false);
  const [reference,setReference]=useState(''),[review,setReview]=useState(null),[receipt,setReceipt]=useState(false);
  const requests=group.settlementRequests || [];
  const waiting=requests.some(r=>r.status==='pending'&&idOf(r.fromId)===user.id);
  const lock=useRef(false);
  const rows=ledger.balances(group),transfers=ledger.simplify(rows),payments=group.payments || [];
  const names=new Map([...(group.members || []),...(group.removedMembers || [])].map(m=>[idOf(m),m.name]));
  const name=id=>names.get(idOf(id)) || `Former member (${idOf(id).slice(-6)})`;
  const legacy=Object.values(group.settlementStatuses || {}).filter(s=>s.status==='paid');
  async function save(event) {
    event.preventDefault();if(lock.current)return;
    setError('');
    const value=Number(amount);
    if(!pending&&(!selected||!confirmed||!Number.isFinite(value)||value<0.01||Math.abs(value*100-Math.round(value*100))>0.00001||ledger.cents(value)>ledger.cents(selected.amount))) {setError('Confirm the payment and enter an amount between ₹0.01 and the outstanding amount, with at most two decimal places.');return;}
    lock.current=true;setBusy(true);
    try {
      const payload=pending || {requestId:crypto.randomUUID(),fromId:selected.fromId,toId:selected.toId,amount:value,reference:reference.trim(),expectedVersion:group.ledgerVersion || 0};
      // If storage is unavailable, stop before sending an un-recoverable request.
      sessionStorage.setItem(key,JSON.stringify(payload));setPending(payload);
      await api.post(`/groups/${group._id}/settlements/requests`,payload);
      sessionStorage.removeItem(key);setPending(null);setSelected(null);setConfirmed(false);refresh();
    } catch(e) {
      const status=e.response?.status;
      if([400,403,404,409].includes(status)) {
        sessionStorage.removeItem(key);setPending(null);setSelected(null);setConflict(true);
      }
      setError(errorMessage(e));
    } finally {lock.current=false;setBusy(false);}
  }
  async function respond(action) {
    if(lock.current || (action==='confirm'&&!receipt))return;
    lock.current=true;setBusy(true);setError('');
    try{await api.post(`/groups/${group._id}/settlements/requests/${review.requestId}/respond`,{action});setReview(null);refresh();}
    catch(e){setError(errorMessage(e));}finally{lock.current=false;setBusy(false);}
  }
  return <>
    <section className="panel mt-6 p-6"><h2 className="text-xl font-semibold">Settlement plan</h2><p className="mb-5 mt-2 text-sm text-slate-500">Pay outside SplitSmart, then submit your payment for recipient confirmation. Balances change only when the recipient confirms receipt.</p>
      {error&&<p role="alert" className="mb-4 text-sm text-rose-700">{error}</p>}
      {conflict&&<Button variant="secondary" onClick={refresh}>Refresh balances before continuing</Button>}
      {pending&&<p role="status" className="mb-4 rounded-xl bg-amber-50 p-4 text-sm">A submission needs a server response: {name(pending.fromId)} to {name(pending.toId)}, {money(pending.amount)}. Retry this same request to check its result without submitting it twice.</p>}
      {(selected||pending)&&!conflict&&<form onSubmit={save} className="mb-6 space-y-4 rounded-xl border border-emerald-200 p-5" aria-label="Submit payment">
        <h3 className="font-semibold">{name((pending||selected).fromId)} pays {name((pending||selected).toId)}</h3>
        {pending?<p>Amount: {money(pending.amount)}</p>:<><Field id="settlement-amount" label="Payment amount (₹)" type="number" min="0.01" max={selected.amount} step="0.01" required value={amount} disabled={busy} onChange={e=>setAmount(e.target.value)}/><UpiPayment recipient={group.members.find(m=>idOf(m)===selected.toId)} amount={amount} maxAmount={selected.amount}/><Field id="payment-reference" label="UPI transaction reference (optional)" maxLength={100} value={reference} onChange={e=>setReference(e.target.value)} disabled={busy}/><p className="text-xs text-slate-500">Outstanding: {money(selected.amount)}. Enter a smaller amount for a partial settlement.</p><label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={confirmed} required disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>I have paid this amount and want the recipient to verify receipt.</label></>}
        <div className="flex flex-wrap gap-3"><Button disabled={busy}>{busy?'Submitting…':pending?'Retry same submission':'I have paid — submit'}</Button>{!pending&&<Button type="button" variant="secondary" disabled={busy} onClick={()=>setSelected(null)}>Cancel</Button>}</div>
      </form>}
      {transfers.length?<ul className="space-y-3">{transfers.map(t=><li key={`${t.fromId}-${t.toId}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50/60 p-4"><span className="text-sm"><strong>{t.from}</strong> pays <strong>{t.to}</strong></span><strong className="text-emerald-800">{money(t.amount)}</strong>{t.fromId===user.id&&<Button variant="secondary" disabled={busy||Boolean(pending)||conflict||waiting} onClick={()=>{setSelected(t);setAmount(String(t.amount));setConfirmed(false);setReference('');setError('');}}>Pay {t.to}</Button>}</li>)}</ul>:<EmptyState title="Everyone is settled" description="No payments are outstanding in this group."/>}
    </section>
    <section className="panel mt-6 p-6"><h2 className="text-xl font-semibold">Payment requests</h2><p className="mt-2 text-sm text-slate-500">Only the recipient can review a payment. Pending and rejected requests do not reduce balances. Never pay again just because confirmation is pending.</p>
      {review&&<div className="my-5 space-y-4 rounded-xl border border-amber-200 p-4"><h3 className="font-semibold">Review {money(review.amount)} from {name(review.fromId)}</h3><p className="text-sm">Check your UPI app or bank statement. The payer’s reference is not proof of receipt. Confirming records this money movement even if expenses have changed since submission.</p><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={receipt} disabled={busy} onChange={e=>setReceipt(e.target.checked)}/>I checked my account and received this amount.</label><div className="flex flex-wrap gap-3"><Button disabled={busy||!receipt} onClick={()=>respond('confirm')}>Confirm receipt</Button><Button variant="secondary" disabled={busy} onClick={()=>respond('reject')}>Reject payment</Button><Button variant="secondary" disabled={busy} onClick={()=>setReview(null)}>Cancel review</Button></div></div>}
      {waiting&&<p role="status" className="mt-3 text-sm text-amber-800">Your payment is pending recipient confirmation.</p>}
      {requests.length?<ul className="mt-4 divide-y divide-slate-100">{[...requests].reverse().map(r=><li key={r.requestId} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-medium">{name(r.fromId)} → {name(r.toId)} · {money(r.amount)}</p><p className="mt-1 text-sm capitalize">{r.status} · Submitted {date(r.submittedAt)}</p>{r.reference&&<p className="mt-1 break-all text-xs text-slate-500">Payer reference: {r.reference} (unverified)</p>}{r.reviewedAt&&<p className="text-xs text-slate-500">Reviewed {date(r.reviewedAt)} by {name(r.reviewedBy)}</p>}</div>{r.status==='pending'&&idOf(r.toId)===user.id&&<Button disabled={busy} variant="secondary" onClick={()=>{setReview(r);setReceipt(false);setError('');}}>Review payment from {name(r.fromId)}</Button>}</li>)}</ul>:<EmptyState title="No payment requests" description="Payments submitted by group members will appear here."/>}
    </section>
    <section className="panel mt-6 p-6"><h2 className="text-xl font-semibold">Payment history</h2><p className="mt-2 text-sm text-slate-500">{payments.length} recorded payments · Total {money(payments.reduce((sum,p)=>sum+p.amount,0))}</p>{payments.length?<ul className="mt-5 divide-y divide-slate-100">{[...payments].sort((a,b)=>new Date(b.paidAt)-new Date(a.paidAt)).map(p=><li key={p._id || p.requestId} className="flex flex-wrap justify-between gap-4 py-4"><div><p className="font-medium">{name(p.fromId)} → {name(p.toId)}</p><p className="mt-1 text-sm text-slate-500">Recorded {date(p.paidAt)} by {name(p.markedBy)}</p><p className="mt-1 text-xs text-slate-500">{requests.some(r=>r.requestId===p.requestId&&r.status==='confirmed')?'Recipient confirmed':'Recorded before recipient approvals'} · {p.requestId}</p></div><strong className="text-emerald-800">{money(p.amount)}</strong></li>)}</ul>:<EmptyState title="No payments recorded" description="Full and partial settlements appear here after recipient confirmation."/>}
      {legacy.length>0&&<details className="mt-5 rounded-xl bg-amber-50 p-4 text-sm"><summary className="cursor-pointer font-medium">{legacy.length} older paid markers (unverified)</summary><p className="mt-2">These older markers are not payment records and do not reduce balances. Check the actual payments before recording them above.</p><ul className="mt-3 space-y-2">{legacy.map((p,i)=><li key={i}>{name(p.fromId)} → {name(p.toId)} · {money(p.amount)} · {date(p.paidAt)}</li>)}</ul></details>}
    </section>
  </>;
}
