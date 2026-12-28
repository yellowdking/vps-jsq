import test from 'node:test';
import assert from 'node:assert/strict';
import {
    parseDateUTC,
    addDaysISO,
    formatDateDisplay,
    calculateRemainingValue,
    buildMarkdownSummary,
    parseShareParams,
    buildShareQuery,
    roundCents,
    getNowUTC8,
    convertCurrency,
    calculatePortfolioValuation,
    calculatePoolShares,
    encodeStateToQuery,
    decodeStateFromQuery,
    buildTradePost
} from '../src/calculator.js';

test('parseDateUTC validates real calendar dates and rejects invalid ones', () => {
    assert.equal(parseDateUTC('2026-03-15'), Date.UTC(2026, 2, 15));
    assert.equal(parseDateUTC('2024-02-29'), Date.UTC(2024, 1, 29));
    assert.equal(parseDateUTC('2025-02-29'), null);
    assert.equal(parseDateUTC('2026-04-31'), null);
    assert.equal(parseDateUTC('invalid'), null);
    assert.equal(parseDateUTC(''), null);
});

test('addDaysISO accurately adds days across months and leap years', () => {
    assert.equal(addDaysISO('2026-01-01', 365), '2027-01-01');
    assert.equal(addDaysISO('2024-02-28', 1), '2024-02-29');
    assert.equal(addDaysISO('2024-02-28', 2), '2024-03-01');
    assert.equal(addDaysISO('bad-date', 30), '');
});

test('formatDateDisplay formats ISO date or fallback placeholder', () => {
    assert.equal(formatDateDisplay('2026-11-23'), '2026/11/23');
    assert.equal(formatDateDisplay(''), '--/--/--');
});

test('calculateRemainingValue computes standard annual remaining value accurately', () => {
    const res = calculateRemainingValue({
        price: 36.5,
        rate: 7.2,
        cycleDays: 365,
        tradeDate: '2026-01-01',
        dueDate: '2026-04-11'
    });

    assert.equal(res.validDates, true);
    assert.equal(res.isExpired, false);
    assert.equal(res.daysRemaining, 100);
    assert.ok(Math.abs(res.remainingOrig - 10) < 1e-9);
    assert.ok(Math.abs(res.remainingCNY - 72) < 1e-9);
    assert.ok(Math.abs(res.dailyOrig - 0.1) < 1e-9);
    assert.ok(Math.abs(res.dailyCNY - 0.72) < 1e-9);
    assert.ok(Math.abs(res.progress - (100 / 365) * 100) < 1e-9);
});

test('calculateRemainingValue handles multi-cycle remaining days', () => {
    const res = calculateRemainingValue({
        price: 10,
        rate: 7,
        cycleDays: 30,
        tradeDate: '2026-01-01',
        dueDate: '2026-02-15'
    });

    assert.equal(res.daysRemaining, 45);
    assert.ok(Math.abs(res.remainingOrig - 15) < 1e-9);
    assert.ok(Math.abs(res.progress - 75) < 1e-9);
    assert.ok(Math.abs(res.visualProgress - 75) < 1e-9);
});

test('calculateRemainingValue marks expired or same-day VPS as zero value', () => {
    const expired = calculateRemainingValue({
        price: 100,
        rate: 7,
        cycleDays: 365,
        tradeDate: '2026-05-10',
        dueDate: '2026-05-01'
    });
    assert.equal(expired.isExpired, true);
    assert.equal(expired.daysRemaining, 0);
    assert.equal(expired.remainingCNY, 0);

    const sameDay = calculateRemainingValue({
        price: 100,
        rate: 7,
        cycleDays: 365,
        tradeDate: '2026-05-10',
        dueDate: '2026-05-10'
    });
    assert.equal(sameDay.isExpired, true);
    assert.equal(sameDay.daysRemaining, 0);
});

test('calculateRemainingValue clamps negative price and rate to zero', () => {
    const res = calculateRemainingValue({
        price: -50,
        rate: -7,
        cycleDays: 365,
        tradeDate: '2026-01-01',
        dueDate: '2026-06-01'
    });
    assert.equal(res.totalCNY, 0);
    assert.equal(res.remainingCNY, 0);
    assert.equal(res.remainingOrig, 0);
});

test('buildMarkdownSummary formats expected markdown output', () => {
    const result = calculateRemainingValue({
        price: 36.5,
        rate: 7.2,
        cycleDays: 365,
        tradeDate: '2026-01-01',
        dueDate: '2026-04-11'
    });
    const md = buildMarkdownSummary({
        price: '36.5',
        currency: 'USD',
        rate: '7.2000',
        cycleLabel: '年付',
        tradeDate: '2026-01-01',
        dueDate: '2026-04-11',
        result
    });
    assert.match(md, /## VPS 剩余价值/);
    assert.match(md, /1 USD ≈ 7\.2000 CNY/);
    assert.match(md, /剩余天数：100 天（2026-04-11 到期）/);
    assert.match(md, /剩余价值：¥72\.00（约 10\.00 USD）/);
});

test('parseShareParams and buildShareQuery round-trip valid parameters and ignore invalid ones', () => {
    const query = buildShareQuery({
        price: '29.99',
        currency: 'USD',
        cycle: '365',
        dueDate: '2027-01-01',
        tradeDate: '2026-01-01',
        customRate: '7.25'
    });
    const parsed = parseShareParams(`?${query}`);
    assert.deepEqual(parsed, {
        price: '29.99',
        currency: 'USD',
        cycle: '365',
        dueDate: '2027-01-01',
        tradeDate: '2026-01-01',
        customRate: '7.25'
    });

    assert.equal(parseShareParams('?price=-5&currency=XXX&cycle=999&due=bad'), null);
});

test('roundCents and getNowUTC8 handle IEEE-754 edge cases and UTC+8 midnight accurately', () => {
    assert.equal(roundCents(1.005), 1.01);
    assert.equal(roundCents(-1.005), -1.01);
    // 2026-12-17 16:00:00 UTC === 2026-12-18 00:00:00 UTC+8
    const utc8 = getNowUTC8(Date.UTC(2026, 11, 17, 16, 0, 0));
    assert.equal(utc8.date, '2026-12-18');
    assert.equal(utc8.time, '00:00');
    assert.equal(utc8.secToMidnight, 86400);
});

test('FIFO dual pricing handles single-period and pre-paid multi-period renewal accurately', () => {
    // 100 days left out of 365: strictly uses buy price (36.5) -> 10.00
    const single = calculateRemainingValue({
        price: 36.5,
        renewPrice: 73,
        hasDiffRenewal: true,
        rate: 7,
        cycleDays: 365,
        tradeDate: '2026-01-01',
        dueDate: '2026-04-11'
    });
    assert.ok(Math.abs(single.remainingOrig - 10) < 1e-9);

    // 465 days left = 1 renewal cycle (365 @ 73) + 100 days of buy cycle (36.5 @ 10) = 83
    const multi = calculateRemainingValue({
        price: 36.5,
        renewPrice: 73,
        hasDiffRenewal: true,
        rate: 7,
        cycleDays: 365,
        tradeDate: '2026-01-01',
        dueDate: addDaysISO('2026-01-01', 465)
    });
    assert.ok(Math.abs(multi.remainingOrig - 83) < 1e-9);
});

test('exact time mode prevents 10 days 24 hours rollover bug', () => {
    const res = calculateRemainingValue({
        price: 100,
        rate: 1,
        cycleDays: 365,
        tradeDate: '2026-12-17',
        tradeTime: '10:00',
        dueDate: '2026-12-27',
        dueTime: '09:50',
        useExactTime: true
    });
    assert.equal(res.daysRemaining, 10);
    assert.equal(res.hoursRemaining, 0);
});

test('portfolio valuation enforces penny reconciliation and 3-party fee conservation', () => {
    const rates = { CNY: 1, USD: 7, USDT: 7 };
    const p = calculatePortfolioValuation({
        machines: [
            { id: 'm1', name: 'A', price: '36.5', currency: 'USD', cycle: 365, dueDate: '2027-04-11' },
            { id: 'm2', name: 'B', price: '36.5', currency: 'USDT', cycle: 365, dueDate: '2027-04-11' }
        ],
        tradeDate: '2027-01-01',
        settleCurrency: 'CNY',
        pricing: { scope: 'bundle', askMode: 'price', askValue: '200', floorInteger: false },
        fees: {
            credit: '10',
            creditCurrency: 'CNY',
            pushFee: '10.01',
            pushCurrency: 'CNY',
            pushPayer: 'split',
            escrowPct: '5',
            escrowPayer: 'seller'
        }
    }, rates);

    assert.equal(p.totalValue, 150); // 70 + 70 + 10
    assert.equal(p.askPrice, 200);
    assert.equal(p.askDelta, 50);
    // Push 10.01 split -> buyer 5.01, seller 5.00; Escrow 10.00 seller -> seller 10.00
    assert.equal(p.buyerTotal, 205.01);
    assert.equal(p.sellerNet, 185);
    assert.equal(roundCents(p.buyerTotal - p.sellerNet), roundCents(p.pushSettle + p.escrowSettle));
});

test('convertCurrency short-circuits identical currency cleanly', () => {
    assert.equal(convertCurrency(123.45, 'USDT', 'USDT', { CNY: 1, USDT: 7.25 }), 123.45);
});

test('calculatePoolShares allocates cents with zero leakage via BigInt Hamilton method', () => {
    const equal3 = calculatePoolShares({
        benchmark: 'renew',
        method: 'equal',
        price: '100',
        currency: 'CNY',
        settleCurrency: 'CNY',
        cycle: 30,
        memberCount: 3
    }, { CNY: 1 });
    assert.deepEqual(equal3.members.map((m) => m.amountSettle), [33.34, 33.33, 33.33]);

    const weighted = calculatePoolShares({
        benchmark: 'renew',
        method: 'weighted',
        price: '10',
        currency: 'CNY',
        settleCurrency: 'CNY',
        cycle: 30,
        members: [
            { name: 'A', weight: 0.5, days: 30 },
            { name: 'B', weight: 0.5, days: 30 },
            { name: 'C', weight: 2, days: 30 }
        ]
    }, { CNY: 1 });
    assert.deepEqual(weighted.members.map((m) => m.amountSettle), [1.67, 1.66, 6.67]);
});

test('encodeStateToQuery and decodeStateFromQuery round-trip multi-machine and pool states safely', () => {
    const multiState = {
        activeTab: 'valuation',
        valuation: {
            machines: [
                {
                    id: 'm1',
                    name: '搬瓦工 CN2',
                    price: '36.99',
                    currency: 'USD',
                    cycle: 365,
                    dueDate: '2027-08-17',
                    dueTime: '00:00',
                    hasDiffRenewal: true,
                    renewPrice: '49.99',
                    rate: '',
                    hw: { cpu: '2C', mem: '2G', disk: '40G', traffic: '1TB', bw: '2.5G' },
                    tags: ['CN2 GIA', '原生IP']
                },
                {
                    id: 'm2',
                    name: 'DMIT',
                    price: '28.88',
                    currency: 'USDT',
                    cycle: 365,
                    dueDate: '2027-09-01',
                    dueTime: '00:00',
                    hasDiffRenewal: false,
                    renewPrice: '',
                    rate: '',
                    hw: {},
                    tags: ['CMIN2']
                }
            ],
            tradeDate: '2026-12-17',
            tradeTime: '00:00',
            useExactTime: false,
            settleCurrency: 'CNY',
            customRates: {},
            pricing: { scope: 'bundle', askMode: 'price', askValue: '350', floorInteger: true },
            fees: { credit: '5', creditCurrency: 'USD', pushFee: '8', pushCurrency: 'USD', pushPayer: 'split', escrowPct: '3', escrowPayer: 'buyer' }
        }
    };

    const query = encodeStateToQuery(multiState, { dailyAutoUpdate: true, cardTheme: 'terminal' });
    assert.equal(query.includes('trade='), false);
    assert.equal(query.includes('['), false);
    assert.equal(query.includes(']'), false);

    const decoded = decodeStateFromQuery(query, { date: '2026-12-18', time: '09:00' });
    assert.equal(decoded.dailyAutoUpdate, true);
    assert.equal(decoded.cardTheme, 'terminal');
    assert.equal(decoded.valuation.machines.length, 2);
    assert.equal(decoded.valuation.machines[0].hw.cpu, '2C');
    assert.equal(decoded.valuation.machines[0].renewPrice, '49.99');
    assert.equal(decoded.valuation.fees.pushPayer, 'split');
    assert.equal(decoded.valuation.pricing.floorInteger, true);

    const post = buildTradePost(calculatePortfolioValuation(decoded.valuation, { CNY: 1, USD: 7, USDT: 7 }), {
        format: 'bbcode',
        cardImageUrl: `https://vpsjsq.wlyarlya.space/card.svg?${query}`
    });
    assert.match(post, /\[img\]https:\/\/vpsjsq\.wlyarlya\.space\/card\.svg\?/);
});

test('paid renewals remain priced at renewal rates across the anniversary and expiry', () => {
    const prepaid = {
        price: 36.5, rate: 1, cycleDays: 365, hasDiffRenewal: true,
        renewPrice: 73, prepaidRenewals: 1, dueDate: '2027-12-28'
    };
    for (const [days, expected] of [[366, 73.1], [365, 73], [364, 72.8], [1, 0.2], [0, 0]]) {
        const tradeDate = addDaysISO(prepaid.dueDate, -days);
        const result = calculateRemainingValue({ ...prepaid, tradeDate });
        assert.equal(roundCents(result.remainingOrig), expected);
    }
    const half = calculateRemainingValue({
        ...prepaid, tradeDate: '2026-12-28', tradeTime: '12:00', dueTime: '00:00', useExactTime: true
    });
    assert.equal(roundCents(half.remainingOrig), 72.9);
    const cheaper = calculateRemainingValue({ ...prepaid, price: 73, renewPrice: 36.5, tradeDate: '2026-12-28' });
    assert.equal(cheaper.remainingOrig, 36.5);
});

test('daily cards retain the inferred renewal history of each machine', () => {
    const machine = { price: '36.50', currency: 'CNY', cycle: 365, hasDiffRenewal: true, renewPrice: '73', dueDate: '2027-12-28' };
    for (const machines of [[machine], [machine, { ...machine, prepaidRenewals: '2' }]]) {
        const query = encodeStateToQuery({ valuation: { tradeDate: '2026-12-27', machines } }, { dailyAutoUpdate: true });
        assert.equal(new URLSearchParams(query).has('trade'), false);
        for (const [date, expected] of [['2026-12-27', 73.1], ['2026-12-28', 73], ['2026-12-29', 72.8]]) {
            const { valuation } = decodeStateFromQuery(query, { date, time: '00:00' });
            const values = calculatePortfolioValuation(valuation).activeMachines;
            assert.equal(values[0].remainingSettle, expected);
            if (machines.length > 1) assert.equal(values[1].renewalCycles, 2);
        }
    }
});

test('snapshots pin both currency legs and fee currencies while daily links only pin overrides', () => {
    const rates = { USD: 7, EUR: 8, HKD: 0.9, CAD: 5, CNY: 1 };
    const changed = { USD: 10, EUR: 6, HKD: 1.2, CAD: 4, CNY: 1 };
    const tradeDate = '2026-12-28';
    const dueDate = '2027-12-28';
    const first = { price: '100', currency: 'USD', cycle: 365, dueDate };
    for (const machines of [[first], [first, { ...first, rate: '7.2' }]]) {
        const valuation = {
            tradeDate, machines, settleCurrency: 'EUR',
            pricing: { askMode: 'price', askValue: '200' },
            fees: { credit: '15', creditCurrency: 'HKD', pushFee: '7', pushCurrency: 'CAD', pushPayer: 'seller' }
        };
        const state = { valuation, ratesInfo: { rates } };
        const before = calculatePortfolioValuation(valuation, rates);
        const snapshot = decodeStateFromQuery(encodeStateToQuery(state));
        const after = calculatePortfolioValuation(snapshot.valuation, changed);
        assert.equal(after.totalValue, before.totalValue);
        assert.equal(after.sellerNet, before.sellerNet);
        assert.equal(after.creditSettle, before.creditSettle);
        const daily = encodeStateToQuery(state, { dailyAutoUpdate: true });
        const live = decodeStateFromQuery(daily, { date: tradeDate, time: '00:00' });
        assert.notEqual(calculatePortfolioValuation(live.valuation, changed).totalValue, before.totalValue);
    }
});

test('pool links keep manual rates, freeze both live legs for snapshots and retain the selected date', () => {
    const split = { price: '100', currency: 'USD', settleCurrency: 'EUR', cycle: 30,
        method: 'equal', memberCount: 4, benchmark: 'renew', tradeDate: '2026-12-28' };
    const state = { activeTab: 'split', split, ratesInfo: { rates: { USD: 7, EUR: 8 } },
        valuation: { customRates: { USD: '7.2' } } };
    const future = { date: '2027-01-01', time: '12:00' };
    const snapshot = decodeStateFromQuery(encodeStateToQuery(state), future);
    assert.equal(snapshot.split.tradeDate, split.tradeDate);
    const rates = { USD: 8, EUR: 9 };
    assert.equal(calculatePoolShares(snapshot.split, rates).members[0].amountSettle, 22.5);
    const daily = decodeStateFromQuery(encodeStateToQuery(state, { dailyAutoUpdate: true }), future);
    assert.equal(daily.split.tradeDate, future.date);
    assert.equal(calculatePoolShares(daily.split, rates).members[0].amountSettle, 20);
    const invalid = decodeStateFromQuery('tab=pool&price=10&rate=NaN&srate=-1&settle=EUR');
    assert.deepEqual(invalid.split.customRates, {});
});
