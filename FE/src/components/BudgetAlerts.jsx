import { useEffect, useRef, useState } from 'react';
import { money } from '../lib/money';

const paise = value => Math.round(Number(value || 0) * 100);

export default function BudgetAlerts({ group }) {
  const previous = useRef(new Map());
  const [toast, setToast] = useState('');
  const limits = [['Overall', group.budget?.total], ...Object.entries(group.budget?.categories || {})];
  const alerts = [];
  for (const [name, value] of limits) {
    const limit = paise(value);
    if (limit <= 0) continue;
    const spent = group.expenses.reduce((sum, expense) =>
      name === 'Overall' || expense.category === name ? sum + paise(expense.amount) : sum, 0);
    if (spent * 5 < limit * 4) continue;
    const over = spent > limit;
    const percent = Math.floor(spent * 100 / limit);
    const message = over ? `${name} budget exceeded by ${money((spent - limit) / 100)}`
      : `${name} budget warning: ${percent}% used · ${money((limit - spent) / 100)} remaining`;
    alerts.push({ name, over, message });
  }

  useEffect(() => {
    const crossed = alerts.filter(({ name, over }) =>
      !previous.current.has(name) || (over && !previous.current.get(name)));
    previous.current = new Map(alerts.map(a => [a.name, a.over]));
    if (crossed.length) setToast(crossed.map(a => a.name).join(', '));
    else if (!alerts.length && toast) setToast('');
  });
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!alerts.length) return null;
  return <section aria-label="Budget alerts" className="mb-5 space-y-2">
    {alerts.map(({name, over, message}) =>
      <p key={name} className={'rounded-xl border p-4 font-semibold ' + (over
        ? 'border-rose-300 bg-rose-50 text-rose-900'
        : 'border-amber-300 bg-amber-50 text-amber-900')}>{message}</p>)}
    {toast && <div role="alert" className="fixed bottom-5 right-5 z-50 max-w-[90vw] rounded-xl bg-slate-900 p-4 text-white shadow-lg">
      Budget alert · {toast}
      <button type="button" className="ml-4 underline" onClick={() => setToast('')}>Dismiss</button>
    </div>}
  </section>;
}
