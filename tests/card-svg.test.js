import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePortfolioValuation, calculatePoolShares } from '../src/calculator.js';
import { CARD_THEME_OPTIONS, renderCardSvg, renderPoolCardSvg, resolveCardTheme } from '../src/card-svg.js';

const SAMPLE_STATE = {
    machines: [
        {
            id: 'm1',
            name: '搬瓦工 CN2 GIA',
            price: '36.99',
            currency: 'USD',
            cycle: 365,
            dueDate: '2027-08-17',
            hw: { cpu: '2C', mem: '2G', disk: '40G' },
            tags: ['CN2 GIA', '原生IP']
        }
    ],
    tradeDate: '2026-12-17',
    settleCurrency: 'CNY',
    pricing: { scope: 'bundle', askMode: 'price', askValue: '200', floorInteger: false },
    fees: {}
};

test('renderCardSvg renders 704x380 widescreen animated and static glass cards in dark & light themes', () => {
    const portfolio = calculatePortfolioValuation(SAMPLE_STATE, { CNY: 1, USD: 7.0 });
    for (const opt of CARD_THEME_OPTIONS) {
        const animatedSvg = renderCardSvg(portfolio, { theme: opt.id, dailyAutoUpdate: true, animated: true });
        assert.match(animatedSvg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="704" height="380" viewBox="0 0 704 380"/);
        assert.match(animatedSvg, /<\/svg>$/);
        assert.match(animatedSvg, /@keyframes shine/);
        assert.match(animatedSvg, /每日更新/);
        assert.equal(animatedSvg.includes('<foreignObject'), false);
        assert.equal(animatedSvg.includes('<script'), false);
        assert.equal(animatedSvg.includes('@import'), false);

        const staticSvg = renderCardSvg(portfolio, { theme: opt.id, dailyAutoUpdate: false, animated: false });
        assert.equal(staticSvg.includes('@keyframes shine'), false);
    }
});

test('resolveCardTheme maps legacy theme aliases cleanly to dark/light', () => {
    assert.equal(resolveCardTheme('obsidian').id, 'dark');
    assert.equal(resolveCardTheme('night').id, 'dark');
    assert.equal(resolveCardTheme('receipt').id, 'light');
    assert.equal(resolveCardTheme('glacier').id, 'light');
});

test('renderCardSvg folds >5 machines into 4 visible rows + overflow summary row', () => {
    const machines = Array.from({ length: 7 }, (_, i) => ({
        id: `m${i + 1}`,
        name: `鸡 ${i + 1}`,
        price: '20',
        currency: 'USD',
        cycle: 365,
        dueDate: '2027-08-17'
    }));
    const portfolio = calculatePortfolioValuation({ ...SAMPLE_STATE, machines }, { CNY: 1, USD: 7 });
    const svg = renderCardSvg(portfolio, { theme: 'dark' });
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="704" height="\d+" viewBox="0 0 704 \d+"/);
    assert.match(svg, /\+ 其余 3 台服务器/);
});

test('renderCardSvg strictly escapes XSS payloads in machine names and tags', () => {
    const xssState = {
        ...SAMPLE_STATE,
        machines: [
            {
                ...SAMPLE_STATE.machines[0],
                name: '<script>alert(1)</script>"onload="x',
                tags: ['<img src=x onerror=alert(1)>']
            }
        ]
    };
    const portfolio = calculatePortfolioValuation(xssState, { CNY: 1, USD: 7 });
    const svg = renderCardSvg(portfolio, { theme: 'light' });
    assert.equal(svg.includes('<script>'), false);
    assert.equal(svg.includes('<img'), false);
    assert.equal(svg.includes('&lt;script&gt;'), true);
});

test('renderPoolCardSvg generates valid 704px widescreen glass SVG for pool sharing mode', () => {
    const pool = calculatePoolShares({
        benchmark: 'renew',
        method: 'equal',
        price: '40',
        currency: 'USD',
        settleCurrency: 'CNY',
        cycle: 30,
        memberCount: 4
    }, { CNY: 1, USD: 7 });
    const svg = renderPoolCardSvg(pool, { theme: 'light' });
    assert.match(svg, /width="704"/);
    assert.match(svg, /拼车分摊/);
    assert.match(svg, /280\.00/);
});
