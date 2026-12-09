const { fail } = require('./groupTransaction');
function validateBudget(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw fail(400, 'Invalid budget');
    const money = value => {
        const n = value === undefined || value === '' ? 0 : Number(value);
        if (!Number.isFinite(n) || n < 0 || n > 1000000000 || Math.abs(n * 100 - Math.round(n * 100)) > 0.00001)
            throw fail(400, 'Budget amounts must be non-negative with at most two decimal places');
        return n;
    };
    const total = money(input.total), categories = {};
    for (const category of ['Travel', 'Hotel / Stay', 'Food', 'Activities']) categories[category] = money(input.categories?.[category]);
    if (total > 0 && Math.round(Object.values(categories).reduce((a,b) => a+b,0)*100) > Math.round(total*100))
        throw fail(400, 'Category budgets cannot exceed the overall budget');
    return { total, categories };
}
module.exports = validateBudget;
