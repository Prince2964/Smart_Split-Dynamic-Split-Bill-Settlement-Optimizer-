import {useEffect,useState} from 'react';
import {api,errorMessage} from '../lib/api';
import {useGroups} from '../context/GroupsContext';
import {Button,Field,PageHeader,Loading,ErrorState} from '../components/ui';
export default function PaymentSettings(){
  const [upi,setUpi]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false),[revision,setRevision]=useState(0);
  const {refresh}=useGroups();
  useEffect(()=>{const c=new AbortController();setLoading(true);setError('');api.get('/auth/me',{signal:c.signal}).then(r=>{if(!c.signal.aborted)setUpi(r.data.user.upiId || '');}).catch(e=>{if(!c.signal.aborted)setError(errorMessage(e));}).finally(()=>{if(!c.signal.aborted)setLoading(false);});return()=>c.abort();},[revision]);
  async function save(e){e.preventDefault();setBusy(true);setSaved(false);setError('');try{const {data}=await api.put('/auth/me/upi',{upiId:upi});setUpi(data.upiId);setSaved(true);refresh();}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
  return <><PageHeader eyebrow="PAYMENT DETAILS" title="Your UPI ID" description="Let group members pay you directly through their UPI app."/>{loading?<Loading/>:<form onSubmit={save} className="panel max-w-xl space-y-5 p-6"><Field id="profile-upi" label="UPI ID" placeholder="yourname@bank" value={upi} maxLength={254} disabled={busy} onChange={e=>{setUpi(e.target.value);setSaved(false);}}/><p className="text-sm text-slate-600">Use your own UPI ID. Saving shares it with current members of your groups. We check its format, not ownership or bank validity. Never enter a UPI PIN here. Leave blank to remove it.</p>{error&&<ErrorState message={error} onRetry={()=>setRevision(n=>n+1)}/>}<Button disabled={busy}>{busy?'Saving…':'Save UPI ID'}</Button>{saved&&<p role="status" className="text-emerald-700">Payment details saved.</p>}</form>}</>;
}
