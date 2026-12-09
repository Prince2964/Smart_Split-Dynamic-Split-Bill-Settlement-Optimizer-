import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, Plus, LogOut, Menu, X, Check, ExternalLink, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GroupsProvider, useGroups } from '../context/GroupsContext';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const drawer = useRef(null), toggle = useRef(null), main = useRef(null);
  const location = useLocation();
  const previousPath = useRef(location.pathname);
  useEffect(() => {
    if (previousPath.current !== location.pathname) {
      setOpen(false); main.current?.focus({preventScroll:true});
      previousPath.current = location.pathname;
    }
    const titles = {'/dashboard':'Overview','/groups':'My groups','/groups/new':'Create a group','/invitations':'Invitations','/payment-settings':'Your UPI ID','/account-security':'Change password'};
    document.title = `${titles[location.pathname] || 'Group workspace'} | SplitSmart`;
  }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawer.current?.querySelector('nav a')?.focus();
    const resize = () => { if (window.innerWidth >= 1024) setOpen(false); };
    window.addEventListener('resize',resize);
    return () => { document.body.style.overflow = previous; window.removeEventListener('resize',resize); };
  }, [open]);
  function closeDrawer() { setOpen(false); toggle.current?.focus(); }
  function drawerKeys(event) {
    if (!open) return;
    if (event.key === 'Escape') { event.preventDefault(); closeDrawer(); }
    if (event.key === 'Tab') {
      const items = [...drawer.current.querySelectorAll('nav a[href], nav button:not(:disabled), a[data-legacy-link]')];
      const first=items[0], last=items[items.length-1];
      if (event.shiftKey && document.activeElement===first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement===last) { event.preventDefault(); first?.focus(); }
    }
  }
  const links = [['/dashboard','Overview',LayoutDashboard],['/groups','My groups',Users],['/groups/new','Create a group',Plus],['/invitations','Invitations',Mail],['/payment-settings','Your UPI ID',Users],['/account-security','Change password',Users]];
  return <GroupsProvider key={user.id}>
    <a href="#main" className="skip-link">Skip to content</a>
    <header className="fixed inset-x-0 top-0 z-40 flex h-18 items-center justify-between border-b border-slate-200 bg-white px-5 lg:hidden"><Brand/><button ref={toggle} aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="sidebar" className="grid min-h-11 min-w-11 place-items-center rounded-lg hover:bg-slate-100" onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button></header>
    {open && <button aria-label="Close navigation overlay" className="fixed inset-0 top-18 z-30 bg-slate-950/30 lg:hidden" onClick={closeDrawer}/>}
    <aside ref={drawer} id="sidebar" className={`${open ? 'flex' : 'hidden'} fixed bottom-0 left-0 top-18 z-40 w-64 flex-col overflow-y-auto border-r border-slate-200 bg-white px-5 py-8 lg:top-0 lg:flex`} onKeyDown={drawerKeys}>
      <div className="hidden px-2 lg:block"><Brand/></div><p className="mb-3 mt-10 px-3 text-[11px] font-medium tracking-[.16em] text-slate-400">WORKSPACE</p>
      <nav className="space-y-2" aria-label="Main navigation">{links.map(([to,label,Icon]) => <NavLink key={to} to={to} end={to==='/groups'} onClick={() => setOpen(false)} className={({isActive}) => `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${isActive ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-100' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}><Icon size={19}/>{label}</NavLink>)}<button onClick={logout} aria-label="Sign out" className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-rose-700 hover:bg-rose-50"><LogOut size={19}/>Log out</button></nav>
      <div className="mt-auto pt-10"><div className="rounded-xl bg-[#f0f6f2] p-5"><Check size={21} className="mb-3 text-emerald-700"/><p className="text-sm font-semibold leading-6">A little clarity.<br/>For every shared bill.</p><p className="mt-2 text-xs leading-5 text-slate-500">Good company. Fair shares. More room for the things that matter.</p></div>
      {import.meta.env.VITE_LEGACY_URL && <a data-legacy-link href={import.meta.env.VITE_LEGACY_URL} className="mt-4 flex items-center gap-2 px-2 text-xs text-slate-500"><ExternalLink size={14}/>Original app</a>}
      <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-5"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800">{user.name.split(/\s+/).slice(0,2).map(part=>part[0]).join('')}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user.name}</p><p className="truncate text-xs text-slate-500">{user.email}</p></div></div></div>
    </aside>
    <main ref={main} inert={open ? true : undefined} id="main" tabIndex={-1} className="min-h-screen px-5 pb-12 pt-26 sm:px-8 lg:ml-64 lg:px-10 lg:pt-10"><div className="mx-auto max-w-7xl"><WorkspaceFeedback/><Outlet/></div></main>
  </GroupsProvider>;
}
export function Brand() { return <Link to="/dashboard" className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-emerald-700 text-2xl font-bold text-white">s</span><span className="text-xl font-bold tracking-tight">SplitSmart<span className="mt-0.5 block text-[9px] font-medium tracking-widest text-slate-400">SHARED MONEY, SIMPLIFIED</span></span></Link>; }

function WorkspaceFeedback() {
  const {refreshing,refreshError,refresh}=useGroups();
  return <>{refreshing&&<p role="status" className="mb-4 text-sm text-slate-600">Updating workspace…</p>}{refreshError&&<div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p>Showing the last loaded data. {refreshError}</p><button className="btn btn-secondary" onClick={refresh}>Retry update</button></div>}</>;
}
