const { test } = require('node:test');
const assert = require('node:assert/strict');
const ledger = require('../../shared/ledger');
const budget = require('../services/budget');
const members = [{ userId: 'a', name: 'A' }, { userId: 'b', name: 'B' }, { userId: 'c', name: 'C' }];
const expense = { amount: 100, paidBy: 'a', splits: [{ user: 'a', amount: 50 }, { user: 'b', amount: 50 }] };
test('recorded payments reduce balances and survive later expense edits', () => {
    const group = { members, expenses: [expense], payments: [] };
    assert.equal(ledger.simplify(ledger.balances(group))[0].amount, 50);
    group.payments.push({ fromId: 'b', toId: 'a', amount: 50 });
    assert.deepEqual(ledger.simplify(ledger.balances(group)), []);
    group.expenses = [{ ...expense, amount: 120, splits: [{ user: 'a', amount: 60 }, { user: 'b', amount: 60 }] }];
    assert.equal(ledger.simplify(ledger.balances(group))[0].amount, 10);
    group.expenses = [];
    const reversal = ledger.simplify(ledger.balances(group))[0];
    assert.equal(reversal.fromId, 'a'); assert.equal(reversal.toId, 'b'); assert.equal(reversal.amount, 50);
});
test('paise are conserved across varied expenses and suggested payments', () => {
    for (let total = 1; total <= 500; total++) {
        const base = Math.floor(total / 3), remainder = total % 3;
        const group = { members, expenses: [{ amount: total / 100, paidBy: 'a', splits: members.map((m,i) => ({ user: m.userId, amount: (base + (i < remainder ? 1 : 0))/100 })) }] };
        const rows = ledger.balances(group);
        assert.equal(rows.reduce((s,r) => s + ledger.cents(r.balance),0), 0);
        group.payments = ledger.simplify(rows);
        assert.ok(ledger.balances(group).every(r => r.balance === 0));
    }
});
test('calendar recurrence clamps month end and leap dates', () => {
    assert.equal(ledger.advanceDate('2026-01-31','monthly'), '2026-02-28');
    assert.equal(ledger.advanceDate('2024-02-29','yearly'), '2025-02-28');
    assert.equal(ledger.advanceDate('2026-12-29','weekly'), '2027-01-05');
    assert.throws(() => ledger.advanceDate('2026-02-31','monthly'));
});
test('budget API validation enforces precision and category limits', () => {
    assert.throws(() => budget({ total:-1 }));
    assert.throws(() => budget({ total:10.001 }));
    assert.throws(() => budget({ total:10, categories:{Food:11} }));
    assert.equal(budget({ total:0, categories:{Food:50} }).categories.Food,50);
});
