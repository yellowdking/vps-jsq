import { CURRENCY_SYMBOLS, DEFAULT_FALLBACK_RATES, MS_PER_MINUTE, MS_PER_DAY } from './constants.js';
import { parseDateUTC, parseTimeHHMM, getCycleLabel } from './date.js';
import { roundCents, getEffectiveRate, convertCurrency } from './money.js';
import { sanitizeText, normalizeHardware, buildSpecBadges } from './specs.js';

/**
 * Compute remaining VPS value, days, daily cost, and progress percentage.
 * Preserves v2.0.0 signature and exact behavior.
 */
export function calculateRemainingValue({
    price,
    rate,
    cycleDays = 365,
    dueDate,
    tradeDate,
    hasDiffRenewal = false,
    renewPrice = '',
    prepaidRenewals = 0,
    dueTime = '',
    tradeTime = '',
    useExactTime = false
}) {
    const safePrice = Number.isFinite(Number(price)) ? Math.max(0, Number(price)) : 0;
    const safeRate = Number.isFinite(Number(rate)) ? Math.max(0, Number(rate)) : 0;
    const safeCycle = Number.isFinite(Number(cycleDays)) && Number(cycleDays) > 0
        ? Number(cycleDays)
        : 365;

    const hasValidRenew = hasDiffRenewal &&
        renewPrice !== '' &&
        renewPrice !== null &&
        renewPrice !== undefined &&
        Number.isFinite(Number(renewPrice)) &&
        Number(renewPrice) >= 0;
    const effectiveRenewOrig = hasValidRenew ? Math.max(0, Number(renewPrice)) : safePrice;

    const totalCNY = safePrice * safeRate;
    const dailyOrig = safePrice / safeCycle;
    const dailyCNY = dailyOrig * safeRate;

    const dueUtc = parseDateUTC(dueDate);
    const tradeUtc = parseDateUTC(tradeDate);

    if (dueUtc === null || tradeUtc === null) {
        return {
            validDates: false,
            totalCNY,
            dailyOrig,
            dailyCNY,
            diffDays: 0,
            effectiveDays: 0,
            daysRemaining: 0,
            hoursRemaining: 0,
            minutesRemaining: 0,
            usedDays: 0,
            baseDays: safeCycle,
            isExpired: false,
            remainingOrig: 0,
            remainingCNY: 0,
            progress: 0,
            visualProgress: 0
        };
    }

    let effectiveDays = 0;
    let diffDays = 0;
    let daysRemaining = 0;
    let hoursRemaining = 0;
    let minutesRemaining = 0;

    if (useExactTime) {
        const dueMs = dueUtc + (parseTimeHHMM(dueTime) ?? 0);
        const tradeMs = tradeUtc + (parseTimeHHMM(tradeTime) ?? 0);
        const deltaMs = dueMs - tradeMs;
        if (deltaMs <= 0) {
            return {
                validDates: true,
                totalCNY,
                dailyOrig,
                dailyCNY,
                diffDays: Math.floor(deltaMs / MS_PER_DAY),
                effectiveDays: 0,
                daysRemaining: 0,
                hoursRemaining: 0,
                minutesRemaining: 0,
                usedDays: safeCycle,
                baseDays: safeCycle,
                isExpired: true,
                remainingOrig: 0,
                remainingCNY: 0,
                progress: 0,
                visualProgress: 0
            };
        }
        const totalMinutes = Math.round(deltaMs / MS_PER_MINUTE);
        effectiveDays = totalMinutes / 1440;
        const roundedHours = Math.round(totalMinutes / 60);
        daysRemaining = Math.floor(roundedHours / 24);
        hoursRemaining = roundedHours % 24;
        minutesRemaining = totalMinutes < 30 ? totalMinutes : 0;
        diffDays = effectiveDays;
    } else {
        diffDays = Math.round((dueUtc - tradeUtc) / MS_PER_DAY);
        if (diffDays <= 0) {
            return {
                validDates: true,
                totalCNY,
                dailyOrig,
                dailyCNY,
                diffDays,
                effectiveDays: 0,
                daysRemaining: 0,
                hoursRemaining: 0,
                minutesRemaining: 0,
                usedDays: safeCycle,
                baseDays: safeCycle,
                isExpired: true,
                remainingOrig: 0,
                remainingCNY: 0,
                progress: 0,
                visualProgress: 0
            };
        }
        effectiveDays = diffDays;
        daysRemaining = diffDays;
    }

    // FIFO amortized remaining value across current & pre-paid renewal cycles
    const cyclesCount = Math.ceil(effectiveDays / safeCycle);
    // The paid renewal periods end at dueDate. They remain renewals after the purchase period elapses.
    const paid = Number(prepaidRenewals);
    const renewalCycles = Math.max(cyclesCount - 1,
        hasValidRenew && Number.isSafeInteger(paid) && paid > 0 ? paid : 0);
    const renewalDays = Math.min(effectiveDays, renewalCycles * safeCycle);
    const buyDays = effectiveDays - renewalDays;
    const remainingOrig = (renewalDays / safeCycle) * effectiveRenewOrig + (buyDays / safeCycle) * safePrice;
    const remainingCNY = remainingOrig * safeRate;

    const baseDays = safeCycle * (renewalCycles + 1);
    const progress = (effectiveDays / baseDays) * 100;
    const visualProgress = Math.min(100, Math.max(0, progress));
    const usedDays = Math.max(0, Math.round(baseDays - effectiveDays));

    const effectiveDailyOrig = effectiveDays > 0 ? remainingOrig / effectiveDays : dailyOrig;
    const effectiveDailyCNY = effectiveDailyOrig * safeRate;

    return {
        validDates: true,
        totalCNY,
        dailyOrig: effectiveDailyOrig,
        dailyCNY: effectiveDailyCNY,
        buyDailyOrig: dailyOrig,
        renewDailyOrig: effectiveRenewOrig / safeCycle,
        effectiveRenewOrig,
        renewalCycles,
        diffDays,
        effectiveDays,
        daysRemaining,
        hoursRemaining,
        minutesRemaining,
        usedDays,
        baseDays,
        isExpired: false,
        remainingOrig,
        remainingCNY,
        progress,
        visualProgress
    };
}

/**
 * Evaluate a single machine entry and convert values into the target settlement currency.
 */
export function calculateMachineValuation(machine, context = {}) {
    const settleCurrency = CURRENCY_SYMBOLS[context.settleCurrency] ? context.settleCurrency : 'CNY';
    const rates = context.rates || DEFAULT_FALLBACK_RATES;
    const customRates = context.customRates || {};
    const currency = CURRENCY_SYMBOLS[machine.currency] ? machine.currency : 'USD';
    const cycleDays = Number.isFinite(Number(machine.cycle)) && Number(machine.cycle) > 0
        ? Number(machine.cycle)
        : 365;

    const rawPrice = machine.price;
    const hasPrice = rawPrice !== '' &&
        rawPrice !== null &&
        rawPrice !== undefined &&
        Number.isFinite(Number(rawPrice)) &&
        Number(rawPrice) >= 0;

    const effectiveCustomRates = { ...customRates };
    if (machine.rate !== '' && machine.rate !== null && machine.rate !== undefined) {
        const mr = Number(machine.rate);
        if (Number.isFinite(mr) && mr > 0) {
            effectiveCustomRates[currency] = mr;
        }
    }

    const rateToCNY = getEffectiveRate(currency, rates, effectiveCustomRates);
    const settleRateToCNY = getEffectiveRate(settleCurrency, rates, effectiveCustomRates);

    const dueDate = machine.dueDate || '';
    const tradeDate = machine.tradeDate || context.tradeDate || '';
    const useExactTime = Boolean(machine.useExactTime ?? context.useExactTime);
    const dueTime = machine.dueTime || '00:00';
    const tradeTime = machine.tradeTime || context.tradeTime || '00:00';

    const core = calculateRemainingValue({
        price: hasPrice ? Number(rawPrice) : 0,
        rate: rateToCNY,
        cycleDays,
        dueDate,
        tradeDate,
        hasDiffRenewal: Boolean(machine.hasDiffRenewal),
        renewPrice: machine.renewPrice,
        prepaidRenewals: machine.prepaidRenewals,
        dueTime,
        tradeTime,
        useExactTime
    });

    const isComplete = Boolean(hasPrice && core.validDates);
    const buyOrig = hasPrice ? Math.max(0, Number(rawPrice)) : 0;
    const renewOrig = core.effectiveRenewOrig ?? buyOrig;
    const hasDiffRenewalActive = Boolean(machine.hasDiffRenewal) && Math.abs(renewOrig - buyOrig) > 1e-6;

    const remainingSettleRaw = convertCurrency(core.remainingOrig, currency, settleCurrency, rates, effectiveCustomRates);
    const remainingSettle = roundCents(remainingSettleRaw);
    const buySettle = roundCents(convertCurrency(buyOrig, currency, settleCurrency, rates, effectiveCustomRates));
    const renewSettle = roundCents(convertCurrency(renewOrig, currency, settleCurrency, rates, effectiveCustomRates));
    const dailySettle = roundCents(convertCurrency(core.dailyOrig, currency, settleCurrency, rates, effectiveCustomRates));

    const name = sanitizeText(String(machine.name || ''), 32);
    const hw = normalizeHardware(machine.hw || {});
    const tags = Array.isArray(machine.tags)
        ? machine.tags.map((t) => sanitizeText(String(t || ''), 14)).filter(Boolean).slice(0, 6)
        : [];

    return {
        id: machine.id || 'm1',
        name,
        currency,
        cycleDays,
        cycleLabel: getCycleLabel(cycleDays),
        dueDate,
        tradeDate,
        dueTime,
        tradeTime,
        useExactTime,
        rawPrice: hasPrice ? String(rawPrice) : '',
        buyOrig,
        renewOrig,
        hasDiffRenewal: hasDiffRenewalActive,
        rateToCNY,
        settleRateToCNY,
        rateDisplay: currency === settleCurrency
            ? 1
            : roundCents((rateToCNY / (settleRateToCNY || 1)) * 100) / 100,
        exactExchangeRate: settleRateToCNY > 0 ? rateToCNY / settleRateToCNY : 0,
        buySettle,
        renewSettle,
        remainingSettle,
        dailySettle,
        hw,
        tags,
        badges: buildSpecBadges(hw, tags),
        itemAsk: machine.itemAsk ?? '',
        isComplete,
        ...core
    };
}
