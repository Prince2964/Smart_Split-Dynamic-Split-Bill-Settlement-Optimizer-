SS.recurring = {
    due(group, now = new Date()) {
        if (!group || group.purpose !== 'household') return [];
        const today = new Date(now).toISOString().slice(0, 10);
        return (group.expenses || []).map(expense => SS.expenses.normalize(expense)).filter(expense => {
            if (!expense.isRecurring || !expense.nextDueDate) return false;
            if (expense.endDate && expense.nextDueDate > expense.endDate) return false;
            return expense.nextDueDate <= today;
        });
    },
    advanceDate(date, frequency) { return SplitSmartLedger.advanceDate(date, frequency); },
    async generate(groupId, templateId) {
        const template = SS.group(groupId)?.expenses.find(e => e.id === templateId);
        if (!template) throw new Error('Recurring expense unavailable');
        await SS.api.request('/group-expenses/' + encodeURIComponent(groupId) + '/' + encodeURIComponent(templateId) + '/generate', {
            method: 'POST', body: JSON.stringify({ dueDate: template.nextDueDate })
        });
    }
};
