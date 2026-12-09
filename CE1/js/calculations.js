SS.calculations = {
    _members(group) { return Array.isArray(group?.members) ? group.members : []; },
    _expenses(group) { return Array.isArray(group?.expenses) ? group.expenses.map(expense => SS.expenses?.normalize ? SS.expenses.normalize(expense) : expense) : []; },
    roundMoney(value) { return Math.round((Number(value) + Number.EPSILON) * 100) / 100; },
    balances(group) { return SplitSmartLedger.balances(group); },
    simplify(group) { return SplitSmartLedger.simplify(this.balances(group)); },
    settlementKey(s) { return s.fromId + '|' + s.toId + '|' + this.roundMoney(s.amount).toFixed(2); },
    settlementStatus() { return 'pending'; },
    syncSettlementStatuses(group, settlements) { return settlements; },
    async markSettlementPaid(groupId, settlement, requestId) {
        const group = SS.group(groupId);
        if (!group) throw new Error('Group unavailable');
        await SS.api.request('/groups/' + encodeURIComponent(groupId) + '/settlements/paid', {
            method: 'POST', body: JSON.stringify({ ...settlement, requestId, expectedVersion: group.ledgerVersion || 0 })
        });
        await SS.groups.refresh();
        return SS.group(groupId);
    },
    categorySpending(groups, userId = null) {
        const totals = {};
        (groups || []).forEach(group => this._expenses(group).forEach(expense => {
            if (userId && !expense.participants.includes(userId) && expense.paidBy !== userId) return;
            const category = expense.category || 'Other';
            totals[category] = this.roundMoney((totals[category] || 0) + Number(expense.amount || 0));
        }));
        return Object.entries(totals).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
    },
    dashboardSummary(groups, userId) {
        let totalTracked = 0;
        let userPaid = 0;
        let userShare = 0;
        let owedToUser = 0;
        let userOwes = 0;
        const recentExpenses = [];
        (groups || []).forEach(group => {
            const expenses = this._expenses(group);
            expenses.forEach(expense => {
                const amount = Number(expense.amount) || 0;
                totalTracked += amount;
                if (expense.paidBy === userId) userPaid += amount;
                if (Array.isArray(expense.participants) && expense.participants.includes(userId)) {
                    const share = expense.shares && Object.prototype.hasOwnProperty.call(expense.shares, userId)
                        ? Number(expense.shares[userId]) : amount / Math.max(1, expense.participants.length);
                    userShare += Number.isFinite(share) ? share : 0;
                }
                recentExpenses.push({ ...expense, groupId: group.id, groupName: group.name });
            });
            const balance = this.balances(group).find(item => item.userId === userId)?.balance || 0;
            if (balance > 0.009) owedToUser += balance;
            if (balance < -0.009) userOwes += -balance;
        });
        recentExpenses.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
        return {
            totalTracked: this.roundMoney(totalTracked),
            userPaid: this.roundMoney(userPaid),
            userShare: this.roundMoney(userShare),
            netBalance: this.roundMoney(owedToUser - userOwes),
            owedToUser: this.roundMoney(owedToUser),
            userOwes: this.roundMoney(userOwes),
            recentExpenses: recentExpenses.slice(0, 6),
            categorySpending: this.categorySpending(groups, userId)
        };
    }
};
