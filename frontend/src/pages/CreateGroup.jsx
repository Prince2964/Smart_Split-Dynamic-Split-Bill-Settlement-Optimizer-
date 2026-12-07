import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { useGroups } from '../context/GroupsContext';
import { Button, Field, PageHeader } from '../components/ui';

const categories=['Travel','Hotel / Stay','Food','Activities'];
export default function CreateGroup() {
  const navigate=useNavigate(), {refresh}=useGroups();
  const [values,setValues]=useState({name:'',purpose:'trip',description:''});
  const [budget,setBudget]=useState({total:'',categories:{}});
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event) {
    event.preventDefault();setError('');
    if(!values.name.trim()){setError('Give your group a name.');return;}
    const total=Number(budget.total || 0),limits=Object.fromEntries(categories.map(c=>[c,Number(budget.categories[c] || 0)]));
    if([total,...Object.values(limits)].some(n=>!Number.isFinite(n)||n<0||n>1e9||Math.abs(n*100-Math.round(n*100))>0.00001)){setError('Budget amounts must be non-negative with at most two decimal places.');return;}
    if(total>0&&Object.values(limits).reduce((sum,n)=>sum+Math.round(n*100),0)>Math.round(total*100)){setError('Category budgets cannot exceed the overall budget.');return;}
    setBusy(true);
    try{const {data}=await api.post('/groups',{...values,name:values.name.trim(),budget:{total,categories:limits}});refresh();navigate(`/groups/${data.group._id}`);}
    catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  return <><PageHeader eyebrow="START SOMETHING SHARED" title="Create a group" description="A place for your people and the expenses you share."/>
    <form onSubmit={submit} className="panel max-w-2xl space-y-6 p-6 sm:p-8">
      <fieldset disabled={busy} className="space-y-6">
        <Field id="groupName" label="Group name" maxLength={100} value={values.name} onChange={e=>setValues({...values,name:e.target.value})} placeholder="The next great weekend" required/>
        <div><label className="field-label" htmlFor="purpose">Group type</label><select className="input" id="purpose" value={values.purpose} onChange={e=>setValues({...values,purpose:e.target.value})}><option value="trip">Trip</option><option value="household">Household</option><option value="custom">Custom group</option></select></div>
        <div><label className="field-label" htmlFor="description">Description (optional)</label><textarea id="description" className="input min-h-28 resize-y" maxLength={500} value={values.description} onChange={e=>setValues({...values,description:e.target.value})}/></div>
        <fieldset className="space-y-4 border-t border-slate-100 pt-5"><legend className="pt-5 text-lg font-semibold">Budget (optional)</legend><p className="text-sm text-slate-500">Set spending limits now or edit them later. Leave blank or enter zero for no limit.</p><Field id="new-budget-total" label="Overall budget (₹)" type="number" min="0" max="1000000000" step="0.01" value={budget.total} onChange={e=>setBudget({...budget,total:e.target.value})}/><div className="grid gap-4 sm:grid-cols-2">{categories.map((category,index)=><Field key={category} id={`new-budget-${index}`} label={`${category} budget (₹)`} type="number" min="0" max="1000000000" step="0.01" value={budget.categories[category] || ''} onChange={e=>setBudget({...budget,categories:{...budget.categories,[category]:e.target.value}})}/>)}</div></fieldset>
      </fieldset>
      {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex gap-3"><Button type="submit" disabled={busy}>{busy?'Creating…':'Create group'}</Button><Button type="button" variant="secondary" disabled={busy} onClick={()=>navigate('/groups')}>Cancel</Button></div>
    </form></>;
}
