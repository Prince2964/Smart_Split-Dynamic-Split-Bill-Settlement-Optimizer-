import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { useGroups } from '../context/GroupsContext';
import { Button, Field, PageHeader } from '../components/ui';

export default function CreateGroup() {
  const navigate=useNavigate(), {refresh}=useGroups();
  const [values,setValues]=useState({name:'',purpose:'trip',description:''});
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event) {
    event.preventDefault();setError('');
    if (!values.name.trim()) {setError('Give your group a name.');return;}
    setBusy(true);
    try {const {data}=await api.post('/groups',{...values,name:values.name.trim()});refresh();navigate(`/groups/${data.group._id}`);}
    catch(error){setError(errorMessage(error));}finally{setBusy(false);}
  }
  return <><PageHeader eyebrow="START SOMETHING SHARED" title="Create a group" description="A place for your people and the expenses you share."/><form onSubmit={submit} className="panel max-w-2xl space-y-6 p-6 sm:p-8"><Field id="groupName" label="Group name" maxLength={100} value={values.name} onChange={e=>setValues({...values,name:e.target.value})} placeholder="The next great weekend" required/><div><label className="field-label" htmlFor="purpose">Group type</label><select className="input" id="purpose" value={values.purpose} onChange={e=>setValues({...values,purpose:e.target.value})}><option value="trip">Trip</option><option value="household">Household</option><option value="custom">Custom group</option></select></div><div><label className="field-label" htmlFor="description">Description <span className="font-normal text-slate-400">(optional)</span></label><textarea id="description" className="input min-h-28 resize-y" maxLength={500} value={values.description} onChange={e=>setValues({...values,description:e.target.value})} placeholder="What brings this group together?"/></div>{error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}<div className="flex gap-3"><Button type="submit" disabled={busy}>{busy?'Creating…':'Create group'}</Button><Button type="button" variant="secondary" onClick={()=>navigate('/groups')}>Cancel</Button></div></form></>;
}
