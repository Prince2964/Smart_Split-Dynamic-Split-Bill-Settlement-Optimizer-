import '../../../shared/ledger.js';

export const ledger = globalThis.SplitSmartLedger;
export const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value) || 0);
export const idOf = value => String(value?._id || value?.id || value || '');
export const date = value => value && Number.isFinite(new Date(value).getTime())
  ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : '—';
export const purposeLabel = purpose => ({ trip: 'Trip', household: 'Household', custom: 'Custom group' }[purpose] || 'Group');
export function summarize(groups, userId) {
  let spent = 0, share = 0, owed = 0, owes = 0;
  const expenses = [], categories = {};
  for (const group of groups) {
    for (const expense of group.expenses || []) {
      spent += expense.amount;
      categories[expense.category] = (categories[expense.category] || 0) + expense.amount;
      expenses.push({ ...expense, groupName: group.name, groupId: group._id });
    }
    const balance = ledger.balances(group).find(row => row.userId === userId);
    if (balance) { share += balance.share; owed += Math.max(0, balance.balance); owes += Math.max(0, -balance.balance); }
  }
  return { spent, share, owed, owes, expenses: expenses.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)),
    categories: Object.entries(categories).sort((a,b) => b[1] - a[1]) };
}
