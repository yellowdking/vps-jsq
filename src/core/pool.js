import { CURRENCY_SYMBOLS, DEFAULT_FALLBACK_RATES, MAX_POOL_MEMBERS } from './constants.js';
import { getNowUTC8, addDaysISO, getCycleLabel } from './date.js';
import { roundCents, convertCurrency } from './money.js';
import { sanitizeText } from './specs.js';
import { calculateMachineValuation } from './valuation.js';

/**
 * Compute exact zero-leakage pool split using BigInt Hamilton largest remainder method.
 */
export function calculatePoolShares(splitState = {}, rates = DEFAULT_FALLBACK_RATES, customRates = splitState.customRates || {}) {
    const benchmark = splitState.benchmark === 'remaining' ? 'remaining' : 'renew';
    const method = splitState.method === 'weighted' ? 'weighted' : 'equal';
    const currency = CURRENCY_SYMBOLS[splitState.currency] ? splitState.currency : 'USD';
    const settleCurrency = CURRENCY_SYMBOLS[splitState.settleCurrency] ? splitState.settleCurrency : 'CNY';
    const cycleDays = Number.isFinite(Number(splitState.cycle)) && Number(splitState.cycle) > 0
        ? Number(splitState.cycle)
        : 365;
    const rawPrice = splitState.price;
    const hasPrice = rawPrice !== '' && rawPrice !== null && rawPrice !== undefined &&
        Number.isFinite(Number(rawPrice)) && Number(rawPrice) >= 0;
    const priceOrig = hasPrice ? Number(rawPrice) : 0;

    const nowUTC8 = getNowUTC8();
    const tradeDate = splitState.tradeDate || nowUTC8.date;
    const dueDate = splitState.dueDate || addDaysISO(tradeDate, cycleDays);

    let totalOrig = priceOrig;
    let remainingMeta = null;
    if (benchmark === 'remaining') {
        const val = calculateMachineValuation(
            {
                price: hasPrice ? priceOrig : 0,
                currency,
                cycle: cycleDays,
                dueDate,
                tradeDate
            },
            { settleCurrency, rates, customRates }
        );
        remainingMeta = val;
        totalOrig = val.remainingOrig;
    }

    const totalSettle = roundCents(
        convertCurrency(totalOrig, currency, settleCurrency, rates, customRates)
    );
    const totalCentsNum = Math.round((Math.max(0, totalSettle) + Number.EPSILON) * 100);
    const totalCents = BigInt(totalCentsNum);

    const equalCount = Math.min(MAX_POOL_MEMBERS, Math.max(1, Math.round(Number(splitState.memberCount) || 4)));
    const rawMembers = method === 'equal'
        ? Array.from({ length: equalCount }, (_, i) => ({
            id: `eq-${i + 1}`,
            name: `成员 ${i + 1}`,
            weight: 1,
            days: cycleDays
        }))
        : (Array.isArray(splitState.members) && splitState.members.length > 0
            ? splitState.members.slice(0, MAX_POOL_MEMBERS)
            : [{ id: 'm1', name: '车主', weight: 1, days: cycleDays }]);

    // Effective weight = max(0, weight) * (daysRatio when weighted)
    const SCALE = 1_000_000n;
    const prepared = rawMembers.map((m, index) => {
        const w = Math.max(0, Number(m.weight) || 0);
        const d = m.days !== undefined && m.days !== '' && Number.isFinite(Number(m.days))
            ? Math.max(0, Number(m.days))
            : cycleDays;
        const effectiveW = method === 'weighted' ? w * (d / cycleDays) : w;
        const scaledW = effectiveW > 0
            ? BigInt(Math.max(1, Math.round(effectiveW * Number(SCALE))))
            : 0n;
        return {
            id: m.id || `u${index + 1}`,
            name: sanitizeText(String(m.name || `成员 ${index + 1}`), 20) || `成员 ${index + 1}`,
            weight: w,
            days: d,
            scaledW,
            index
        };
    });

    const totalScaledW = prepared.reduce((acc, m) => acc + m.scaledW, 0n);

    if (totalScaledW === 0n || totalCents === 0n) {
        return {
            benchmark,
            method,
            currency,
            settleCurrency,
            settleSymbol: CURRENCY_SYMBOLS[settleCurrency] || settleCurrency,
            cycleDays,
            cycleLabel: getCycleLabel(cycleDays),
            priceOrig,
            totalOrig: roundCents(totalOrig),
            totalSettle,
            tradeDate,
            dueDate,
            remainingMeta,
            members: prepared.map((m) => ({
                ...m,
                sharePct: 0,
                amountSettle: 0,
                monthlySettle: 0
            }))
        };
    }

    const allocations = prepared.map((m) => {
        if (m.scaledW === 0n) {
            return { ...m, baseCents: 0, rem: -1n };
        }
        const numerator = totalCents * m.scaledW;
        const baseCents = Number(numerator / totalScaledW);
        const rem = numerator % totalScaledW;
        return { ...m, baseCents, rem };
    });

    const assignedSum = allocations.reduce((sum, a) => sum + a.baseCents, 0);
    let leftCents = totalCentsNum - assignedSum;

    const ranked = allocations
        .filter((a) => a.scaledW > 0n)
        .sort((a, b) => {
            if (b.rem !== a.rem) return b.rem > a.rem ? 1 : -1;
            if (b.scaledW !== a.scaledW) return b.scaledW > a.scaledW ? 1 : -1;
            return a.index - b.index;
        });

    for (let i = 0; i < ranked.length && leftCents > 0; i += 1) {
        ranked[i].baseCents += 1;
        leftCents -= 1;
    }

    const members = allocations.map((a) => {
        const amountSettle = a.baseCents / 100;
        const sharePct = totalScaledW > 0n
            ? Number((a.scaledW * 10000n) / totalScaledW) / 100
            : 0;
        const activeDays = method === 'weighted' && a.days > 0 ? a.days : cycleDays;
        const monthlySettle = activeDays > 0 ? roundCents((amountSettle / activeDays) * 30) : 0;
        return {
            id: a.id,
            name: a.name,
            weight: a.weight,
            days: a.days,
            sharePct,
            amountSettle,
            monthlySettle
        };
    });

    return {
        benchmark,
        method,
        currency,
        settleCurrency,
        settleSymbol: CURRENCY_SYMBOLS[settleCurrency] || settleCurrency,
        cycleDays,
        cycleLabel: getCycleLabel(cycleDays),
        priceOrig,
        totalOrig: roundCents(totalOrig),
        totalSettle,
        tradeDate,
        dueDate,
        remainingMeta,
        members
    };
}
