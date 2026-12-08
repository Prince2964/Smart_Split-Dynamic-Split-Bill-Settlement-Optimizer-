import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { useGroups } from '../context/GroupsContext';
import { Button, EmptyState, ErrorState, Loading, PageHeader } from '../components/ui';

export default function Invitations() {
  const [data,setData]=useState(null),[error,setError]=useState(''),[actionError,setActionError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
  const {refresh}=useGroups(), navigate=useNavigate();
  useEffect(()=>{
    const controller=new AbortController();setData(null);setError('');
    api.get('/groups/invitations/mine',{signal:controller.signal}).then(r=>{if(!controller.signal.aborted)setData(r.data);}).catch(e=>{if(!controller.signal.aborted)setError(errorMessage(e));});
    return ()=>controller.abort();
  },[revision]);
  async function respond(invitation,action){
    setBusy(true);setActionError('');
    try{const {data}=await api.post(`/groups/invitations/${invitation.id}/respond`,{action});refresh();if(action==='accept')navigate(`/groups/${data.groupId}`);else setRevision(n=>n+1);}
    catch(e){setActionError(errorMessage(e));}finally{setBusy(false);}
  }
  return <><PageHeader eyebrow="BETTER TOGETHER" title="Invitations" description="Join your people, and keep track of invitations you have sent."/>{error?<ErrorState message={error} onRetry={()=>setRevision(n=>n+1)}/>:!data?<Loading/>:<><Button variant="secondary" disabled={busy} onClick={()=>setRevision(n=>n+1)}>Refresh invitations</Button>{actionError&&<p role="alert" className="mt-4 text-rose-700">{actionError}</p>}{[['Incoming',data.incoming || []],['Sent',data.sent || []]].map(([title,items])=><section className="panel mt-6 p-6" key={title}><h2 className="text-xl font-semibold">{title}</h2>{!items.length?<EmptyState title="No invitations" description={title==='Incoming'?'New invitations will appear here.':'Invite people from a group you manage.'}/>:<ul className="divide-y divide-slate-100">{items.map(i=><li key={i.id} className="flex flex-wrap items-center justify-between gap-4 py-5"><div><h3 className="font-medium">{i.groupName}</h3><p className="mt-1 break-all text-sm text-slate-500">{title==='Incoming'?`From ${i.invitedByName}`:i.email || 'Reusable link'} · {i.status} · Expires {new Date(i.expiresAt).toLocaleDateString()}</p></div>{title==='Incoming'&&i.status==='pending'&&<div className="flex gap-3"><Button disabled={busy} onClick={()=>respond(i,'accept')}>Accept</Button><Button disabled={busy} variant="secondary" onClick={()=>respond(i,'decline')}>Decline</Button></div>}</li>)}</ul>}</section>)}</>}</>;
}

export function JoinInvitation() {
  const [params]=useSearchParams(), token=params.get('token');
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
  const {refresh}=useGroups(), navigate=useNavigate();
  useEffect(()=>{
    const controller=new AbortController();setData(null);setError('');
    if(!token){setError('This invitation link is missing its token.');return;}
    api.get(`/groups/invitation/${encodeURIComponent(token)}`,{signal:controller.signal}).then(r=>{if(!controller.signal.aborted)setData(r.data);}).catch(e=>{if(!controller.signal.aborted)setError(errorMessage(e));});
    return ()=>controller.abort();
  },[token,revision]);
  async function join(){setBusy(true);setError('');try{const {data}=await api.post('/groups/join',{token});refresh();navigate(`/groups/${data.groupId}`);}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
  return <><PageHeader eyebrow="YOU'RE INVITED" title="Join a group" description="Check the invitation before joining."/>{error&&<ErrorState message={error} onRetry={()=>setRevision(n=>n+1)}/>} {!data&&!error?<Loading/>:data&&<section className="panel mt-5 space-y-5 p-6"><h2 className="text-2xl font-semibold">{data.group.name}</h2><p>{data.group.description}</p><p className="text-slate-500">Invited by {data.group.creatorName} · {data.group.memberCount} members</p>{data.invitation.email&&<p>Use the account for {data.invitation.email} to accept.</p>}<Button disabled={busy} onClick={join}>{busy?'Joining…':'Join group'}</Button></section>}</>;
}
