import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, Users, Plus, LogOut, Menu, X, Check, ExternalLink, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GroupsProvider } from '../context/GroupsContext';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const links = [['/dashboard','Overview',LayoutDashboard],['/groups','My groups',Users],['/groups/new','Create a group',Plus],['/invitations','Invitations',Mail],['/payment-settings','Your UPI ID',Users]];
  return <GroupsProvider key={user.id}>
    <a href="#main" className="skip-link">Skip to content</a>
    <header className="fixed inset-x-0 top-0 z-40 flex h-18 items-center justify-between border-b border-slate-200 bg-white px-5 lg:hidden"><Brand/><button aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="sidebar" className="rounded-lg p-2 hover:bg-slate-100" onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button></header>
    {open && <button aria-label="Close navigation overlay" className="fixed inset-0 top-18 z-30 bg-slate-950/30 lg:hidden" onClick={() => setOpen(false)}/>}
    <aside id="sidebar" className={`${open ? 'flex' : 'hidden'} fixed bottom-0 left-0 top-18 z-40 w-64 flex-col overflow-y-auto border-r border-slate-200 bg-white px-5 py-8 lg:top-0 lg:flex`} onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
      <div className="hidden px-2 lg:block"><Brand/></div><p className="mb-3 mt-10 px-3 text-[11px] font-medium tracking-[.16em] text-slate-400">WORKSPACE</p>
      <nav className="space-y-2" aria-label="Main navigation">{links.map(([to,label,Icon]) => <NavLink key={to} to={to} end={to==='/groups'} onClick={() => setOpen(false)} className={({isActive}) => `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${isActive ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-100' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}><Icon size={19}/>{label}</NavLink>)}<button onClick={logout} aria-label="Sign out" className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-rose-700 hover:bg-rose-50"><LogOut size={19}/>Log out</button></nav>
      <div className="mt-auto pt-10"><div className="rounded-xl bg-[#f0f6f2] p-5"><Check size={21} className="mb-3 text-emerald-700"/><p className="text-sm font-semibold leading-6">A little clarity.<br/>For every shared bill.</p><p className="mt-2 text-xs leading-5 text-slate-500">Good company. Fair shares. More room for the things that matter.</p></div>
      <a href={import.meta.env.VITE_LEGACY_URL || 'http://127.0.0.1:5500'} className="mt-4 flex items-center gap-2 px-2 text-xs text-slate-500"><ExternalLink size={14}/>Original app</a>
      <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-5"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800">{user.name.split(/\s+/).slice(0,2).map(part=>part[0]).join('')}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user.name}</p><p className="truncate text-xs text-slate-500">{user.email}</p></div></div></div>
    </aside>
    <main id="main" tabIndex={-1} className="min-h-screen px-5 pb-12 pt-26 sm:px-8 lg:ml-64 lg:px-10 lg:pt-10"><div className="mx-auto max-w-7xl"><Outlet/></div></main>
  </GroupsProvider>;
}
export function Brand() { return <Link to="/dashboard" className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-emerald-700 text-2xl font-bold text-white">s</span><span className="text-xl font-bold tracking-tight">SplitSmart<span className="mt-0.5 block text-[9px] font-medium tracking-widest text-slate-400">SHARED MONEY, SIMPLIFIED</span></span></Link>; }
