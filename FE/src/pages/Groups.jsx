import { useState } from 'react';
import { Search } from 'lucide-react';
import { useGroups } from '../context/GroupsContext';
import { CreateGroupLink, EmptyState, ErrorState, GroupCard, Loading, PageHeader } from '../components/ui';

export default function Groups() {
  const { groups, loading, error, refresh } = useGroups();
  const [search,setSearch] = useState(''), [purpose,setPurpose] = useState('all');
  if (loading) return <Loading/>;
  if (error) return <ErrorState message={error} onRetry={refresh}/>;
  const filtered = groups.filter(group => group.name.toLowerCase().includes(search.trim().toLowerCase()) && (purpose==='all'||group.purpose===purpose));
  return <><PageHeader eyebrow="YOUR PEOPLE, YOUR PLANS" title="My groups" description="Every trip, home, and shared moment in one place."><CreateGroupLink/></PageHeader>
    <div className="mb-7 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-4 top-3.5 text-slate-400" size={18}/><input className="input pl-11" aria-label="Search groups" placeholder="Find a group…" value={search} onChange={e=>setSearch(e.target.value)}/></div><select className="input sm:w-48" aria-label="Filter group type" value={purpose} onChange={e=>setPurpose(e.target.value)}><option value="all">All group types</option><option value="trip">Trips</option><option value="household">Households</option><option value="custom">Custom groups</option></select></div>
    <p className="mb-4 text-sm text-slate-500">{filtered.length} {filtered.length===1?'group':'groups'}</p>
    {filtered.length ? <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{filtered.map(group=><GroupCard key={group._id} group={group}/>)}</div>:<div className="panel"><EmptyState title={groups.length?'No matching groups':'Make room for your people'} description={groups.length?'Try another name or group type.':'Create your first group to start tracking shared expenses.'} action={groups.length?<button className="btn btn-secondary mt-5" onClick={()=>{setSearch('');setPurpose('all');}}>Clear filters</button>:<div className="mt-5"><CreateGroupLink/></div>}/></div>}
  </>;
}
