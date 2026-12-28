import test from 'node:test';
import assert from 'node:assert/strict';
import {
    calculatePortfolioValuation, calculatePoolShares,
    encodeStateToQuery, decodeStateFromQuery
} from '../src/calculator.js';
import { calculatePortfolioBase, applyPortfolioPricing } from '../src/core/portfolio.js';
import { renderCardSvg, renderPoolCardSvg } from '../src/card-svg.js';

const rates = { CNY: 1, USD: 7 };
const valuation = {
    tradeDate: '2026-12-25',
    settleCurrency: 'CNY',
    machines: [
        { price: '55', currency: 'USD', cycle: 365, dueDate: '2027-12-25' }
    ],
    fees: { credit: '1', creditCurrency: 'USD', pushFee: '0.11', pushCurrency: 'CNY', pushPayer: 'split' }
};

test('reusing the machine values preserves premium, sale price, rounding and fees', () => {
    const base = calculatePortfolioBase(valuation, rates);
    assert.equal(base.totalValue, 392);
    for (const [askMode, askValue, floorInteger, expected] of [
        ['premium_amount', '-2.25', false, 389.75],
        ['price', '405.01', true, 405],
        ['premium_pct', '5', false, 411.6],
        ['price', '', false, 0]
    ]) {
        const state = { ...valuation, pricing: { askMode, askValue, floorInteger } };
        const result = applyPortfolioPricing(base, state, rates);
        assert.equal(result.askPrice, expected);
        assert.strictEqual(result.allMachines, base.allMachines);
        assert.deepEqual(result, calculatePortfolioValuation(state, rates));
    }
});

test('previous single-machine URLs still render the original quote in both card styles', () => {
    const query = 'price=55&currency=USD&cycle=365&trade=2026-12-25&due=2027-12-25&rate=7';
    const state = decodeStateFromQuery(query);
    const portfolio = calculatePortfolioValuation(state.valuation, { ...rates, USD: 8 });
    assert.equal(portfolio.totalValue, 385);
    for (const theme of ['dark', 'light']) {
        const svg = renderCardSvg(portfolio, { theme, animated: false });
        assert.match(svg, /385\.00/);
        assert.match(svg, /width="704" height="380"/);
    }
});

test('weighted pool links preserve Unicode member names, days and shares', () => {
    const split = {
        price: '30.01', currency: 'USD', settleCurrency: 'CNY', cycle: 30,
        method: 'weighted', benchmark: 'renew',
        members: [
            { name: '车主', weight: 1, days: 30 },
            { name: '朋友', weight: 3, days: 15 }
        ]
    };
    const query = encodeStateToQuery({ activeTab: 'split', split });
    const restored = decodeStateFromQuery(query);
    assert.equal(restored.activeTab, 'split');
    const before = calculatePoolShares(split, rates);
    const after = calculatePoolShares(restored.split, rates);
    assert.equal(after.totalSettle, 210.07);
    assert.deepEqual(after.members.map(m => [m.name, m.amountSettle]),
        before.members.map(m => [m.name, m.amountSettle]));
    assert.equal(renderPoolCardSvg(after), renderPoolCardSvg(before));
});
