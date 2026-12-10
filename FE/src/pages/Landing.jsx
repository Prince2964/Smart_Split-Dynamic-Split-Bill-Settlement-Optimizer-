import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Landing() {
  const { user } = useAuth();
  useEffect(() => { document.title = 'SplitSmart — Split expenses. Simplify debts.'; }, []);
  return <div className="min-h-screen bg-slate-50 text-slate-900">
    <a className="sr-only focus:not-sr-only" href="#main">Skip to content</a>
    <header className="border-b border-slate-200 bg-white">
      <nav aria-label="Main navigation" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5">
        <Link to="/" className="text-2xl font-bold text-emerald-700">SplitSmart</Link>
        <div className="flex items-center gap-4">{user ? <Link className="btn btn-primary" to="/dashboard">Open dashboard</Link> : <><Link className="font-semibold" to="/login">Log in</Link><Link className="btn btn-primary" to="/signup">Sign up</Link></>}</div>
      </nav>
    </header>
    <main id="main">
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:grid-cols-2 md:py-24">
        <div>
          <p className="mb-5 text-sm font-bold uppercase tracking-widest text-emerald-700">Smart group expense management</p>
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-6xl">Split expenses.<br/><span className="text-emerald-700">Simplify debts.</span><br/>Settle smarter.</h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">From weekend trips to everyday household bills, keep shared spending organized and see exactly who owes whom.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link className="btn btn-primary" to={user ? '/dashboard' : '/signup'}>{user ? 'Go to dashboard' : 'Get started'}</Link><Link className="btn btn-secondary" to="/groups/new">Create a group</Link></div>
          <p className="mt-6 text-sm text-slate-500">Trips · Households · Friends</p>
        </div>
        <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-xl sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">Weekend getaway</h2><span className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-700">Example group</span></div>
          <p className="mt-8 text-slate-500">Shared dinner · 3 people</p><p className="mt-2 text-4xl font-bold">₹900</p>
          <div className="my-6 rounded-xl bg-slate-50 p-4"><p className="font-semibold">Priya paid the bill</p><p className="mt-1 text-sm text-slate-600">Everyone's share is ₹300.</p></div>
          <ul className="space-y-4 text-sm"><li className="flex justify-between gap-4"><span>Alex owes Priya</span><strong>₹300</strong></li><li className="flex justify-between gap-4"><span>Sam owes Priya</span><strong>₹300</strong></li></ul>
          <p className="mt-6 border-t border-slate-100 pt-4 text-sm text-slate-500">Clear balances. Fewer awkward reminders.</p>
        </div>
      </section>
      <section aria-labelledby="features" className="mx-auto max-w-6xl px-5 pb-16">
        <h2 id="features" className="text-3xl font-bold">Everything your group needs</h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[
          ['Share expenses fairly', 'Choose equal shares or custom amounts, select participants and organize expenses by category.'],
          ['Keep budgets in sight', 'Set group and category budgets, track spending and manage recurring expenses.'],
          ['Settle with confidence', 'Pay through a UPI link or QR code, then request confirmation from the recipient. Balances update after approval.'],
        ].map(([title, description]) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6"><h3 className="text-lg font-bold">{title}</h3><p className="mt-3 leading-relaxed text-slate-600">{description}</p></article>)}</div>
      </section>
    </main>
    <footer className="border-t border-slate-200 px-5 py-6 text-center text-sm text-slate-500">SplitSmart · Shared experiences, simpler expenses.</footer>
  </div>;
}
