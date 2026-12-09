import { LoaderCircle, AlertCircle, Plus, Users, Plane, Home, Shapes } from 'lucide-react';
import { Link } from 'react-router-dom';
import { money, purposeLabel } from '../lib/money';

export function Button({ children, variant = 'primary', className = '', ...props }) {
  return <button className={`btn ${variant === 'secondary' ? 'btn-secondary' : 'btn-primary'} ${className}`} {...props}>{children}</button>;
}
export function Field({ label, id, error, ...props }) {
  return <div><label className="field-label" htmlFor={id}>{label}</label><input id={id} className="input" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...props}/>{error && <p id={`${id}-error`} className="mt-2 text-sm text-rose-700">{error}</p>}</div>;
}
export function Loading({ label = 'Loading your workspace…' }) {
  return <div role="status" className="flex min-h-60 items-center justify-center gap-3 text-slate-500"><LoaderCircle className="animate-spin" size={20}/>{label}</div>;
}
export function ErrorState({ message, onRetry }) {
  return <div role="alert" className="panel flex flex-col items-center gap-4 p-6 text-center sm:p-10"><AlertCircle className="text-rose-600"/><h2 className="text-xl font-semibold">Something needs another try</h2><p className="text-slate-500">{message}</p>{onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}</div>;
}
export function EmptyState({ title, description, action }) {
  return <div className="flex flex-col items-center px-6 py-12 text-center"><span className="mb-4 rounded-2xl bg-emerald-50 p-4 text-emerald-700"><Users size={26}/></span><h3 className="text-lg font-semibold">{title}</h3><p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">{description}</p>{action}</div>;
}
export function PageHeader({ eyebrow, title, description, children }) {
  return <div className="mb-8 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end"><div className="min-w-0 w-full flex-1 sm:w-auto"><p className="eyebrow">{eyebrow}</p><h1 className="mt-3 break-words text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1><p className="mt-3 text-slate-500">{description}</p></div>{children}</div>;
}
export function GroupCard({ group }) {
  const Icon = { trip: Plane, household: Home, custom: Shapes }[group.purpose] || Shapes;
  const total = (group.expenses || []).reduce((sum,expense) => sum + expense.amount,0);
  return <Link to={`/groups/${group._id}`} className="panel group block p-6 transition hover:-translate-y-1 hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-900/5">
    <div className="flex items-center justify-between"><span className="rounded-xl bg-emerald-50 p-3 text-emerald-700"><Icon size={23}/></span><span className="text-xs font-medium text-slate-500">{purposeLabel(group.purpose)}</span></div>
    <h3 className="mt-5 truncate text-lg font-semibold group-hover:text-emerald-700">{group.name}</h3><p className="mt-1 text-sm text-slate-500">{group.members?.length || 0} members · {group.expenses?.length || 0} expenses</p>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><strong className="font-semibold tabular-nums">{money(total)}</strong><span className="text-sm font-medium text-emerald-700">View group</span></div>
  </Link>;
}
export function CreateGroupLink() { return <Link className="btn btn-primary" to="/groups/new"><Plus size={18}/>New group</Link>; }
