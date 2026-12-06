/* Money calculations shared by the browser and API. All arithmetic uses paise. */
(function (root, factory) {
    const ledger = factory();
    if (typeof module === 'object' && module.exports) module.exports = ledger;
    // Also expose the universal module for ESM side-effect imports in the React app.
    root.SplitSmartLedger = ledger;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    const id = value => String(value?._id || value?.id || value || '');
    const cents = value => Math.round(Number(value) * 100);
    function balances(group, expenses = group.expenses || [], payments = group.payments || []) {
        const entries = new Map();
        const ensure = (value, name = 'Member') => {
            const key = id(value);
            if (!entries.has(key)) entries.set(key, { userId: key, name, paid: 0, share: 0, transferred: 0 });
            return entries.get(key);
        };
        for (const member of [...(group.members || []), ...(group.removedMembers || [])]) {
            ensure(member.userId || member, member.name || 'Member');
        }
        for (const expense of expenses) {
            ensure(expense.paidBy).paid += cents(expense.amount);
            const splits = expense.splits || (expense.participants || []).map(user => ({ user, amount: expense.shares[user] }));
            for (const split of splits) ensure(split.user).share += cents(split.amount);
        }
        for (const payment of payments) {
            ensure(payment.fromId).transferred += cents(payment.amount);
            ensure(payment.toId).transferred -= cents(payment.amount);
        }
        return [...entries.values()].map(row => ({ ...row, balance: (row.paid - row.share + row.transferred) / 100,
            paid: row.paid / 100, share: row.share / 100, transferred: row.transferred / 100 }));
    }
    function simplify(rows) {
        const order = (a, b) => b.remaining - a.remaining || a.userId.localeCompare(b.userId);
        const debtors = rows.filter(r => r.balance < 0).map(r => ({ ...r, remaining: -cents(r.balance) })).sort(order);
        const creditors = rows.filter(r => r.balance > 0).map(r => ({ ...r, remaining: cents(r.balance) })).sort(order);
        const result = [];
        let d = 0, c = 0;
        while (d < debtors.length && c < creditors.length) {
            const from = debtors[d], to = creditors[c], amount = Math.min(from.remaining, to.remaining);
            result.push({ fromId: from.userId, toId: to.userId, from: from.name, to: to.name, amount: amount / 100 });
            from.remaining -= amount; to.remaining -= amount;
            if (!from.remaining) d++;
            if (!to.remaining) c++;
        }
        return result;
    }
    function advanceDate(value, frequency) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Invalid recurring date');
        const date = new Date(value + 'T12:00:00Z');
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error('Invalid recurring date');
        if (frequency === 'weekly') date.setUTCDate(date.getUTCDate() + 7);
        else {
            const day = date.getUTCDate();
            date.setUTCDate(1);
            if (frequency === 'yearly') date.setUTCFullYear(date.getUTCFullYear() + 1);
            else if (frequency === 'monthly') date.setUTCMonth(date.getUTCMonth() + 1);
            else throw new Error('Invalid recurring frequency');
            const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
            date.setUTCDate(Math.min(day, last));
        }
        return date.toISOString().slice(0, 10);
    }
    return { balances, simplify, advanceDate, cents, id };
});
