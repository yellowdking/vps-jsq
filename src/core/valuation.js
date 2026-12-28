import { CURRENCY_SYMBOLS, DEFAULT_FALLBACK_RATES, MS_PER_MINUTE, MS_PER_DAY } from './constants.js';
import { parseDateUTC, parseTimeHHMM, getCycleLabel } from './date.js';
import { roundCents, getEffectiveRate, convertCurrency } from './money.js';
import { sanitizeText, normalizeHardware, buildSpecBadges } from './specs.js';

/**
 * Compute remaining VPS value, days, daily cost, and progress percentage.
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

    const validDates = dueUtc !== null && tradeUtc !== null;
    const timeDelta = useExactTime ? (parseTimeHHMM(dueTime) ?? 0) - (parseTimeHHMM(tradeTime) ?? 0) : 0;
    const remainingMs = validDates ? dueUtc - tradeUtc + timeDelta : 0;
    if (remainingMs <= 0) {
        return {
            validDates,
            totalCNY,
            dailyOrig,
            dailyCNY,
            daysRemaining: 0,
            hoursRemaining: 0,
            baseDays: safeCycle,
            isExpired: validDates,
            remainingOrig: 0,
            remainingCNY: 0,
            progress: 0,
            visualProgress: 0
        };
    }

    // Round only the displayed duration. Value always uses the exact time interval.
    const effectiveDays = remainingMs / MS_PER_DAY;
    const roundedHours = Math.round(remainingMs / (60 * MS_PER_MINUTE));
    const daysRemaining = Math.floor(roundedHours / 24);
    const hoursRemaining = roundedHours % 24;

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

    const effectiveDailyOrig = remainingOrig / effectiveDays;
    const effectiveDailyCNY = effectiveDailyOrig * safeRate;

    return {
        validDates: true,
        totalCNY,
        dailyOrig: effectiveDailyOrig,
        dailyCNY: effectiveDailyCNY,
        effectiveRenewOrig,
        renewalCycles,
        daysRemaining,
        hoursRemaining,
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
        buyOrig,
        renewOrig,
        hasDiffRenewal: hasDiffRenewalActive,
        exactExchangeRate: settleRateToCNY > 0 ? rateToCNY / settleRateToCNY : 0,
        buySettle,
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
