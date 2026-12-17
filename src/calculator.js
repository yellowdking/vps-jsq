export const CURRENCY_SYMBOLS = {
    USD: '$',
    USDT: '₮',
    CNY: '¥',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
    KRW: '₩',
    HKD: 'HK$',
    TWD: 'NT$',
    CAD: 'C$',
    SGD: 'S$',
    AUD: 'A$'
};

// Offline reference rates (CNY per 1 unit of currency)
export const DEFAULT_FALLBACK_RATES = {
    CNY: 1,
    USD: 7.25,
    USDT: 7.25,
    EUR: 7.85,
    GBP: 9.15,
    JPY: 0.048,
    KRW: 0.0052,
    HKD: 0.93,
    TWD: 0.225,
    CAD: 5.20,
    SGD: 5.40,
    AUD: 4.70
};

export const CURRENCY_LIST = [
    { code: 'USD', name: '美元', symbol: '$' },
    { code: 'USDT', name: '泰达币', symbol: '₮' },
    { code: 'CNY', name: '人民币', symbol: '¥' },
    { code: 'EUR', name: '欧元', symbol: '€' },
    { code: 'GBP', name: '英镑', symbol: '£' },
    { code: 'HKD', name: '港元', symbol: 'HK$' },
    { code: 'JPY', name: '日元', symbol: '¥' },
    { code: 'SGD', name: '新加坡元', symbol: 'S$' },
    { code: 'AUD', name: '澳元', symbol: 'A$' },
    { code: 'CAD', name: '加元', symbol: 'C$' },
    { code: 'TWD', name: '新台币', symbol: 'NT$' },
    { code: 'KRW', name: '韩元', symbol: '₩' }
];

export const CYCLE_OPTIONS = [
    { days: 30, label: '月付' },
    { days: 90, label: '季付' },
    { days: 180, label: '半年' },
    { days: 365, label: '年付' },
    { days: 730, label: '两年' },
    { days: 1095, label: '三年' },
    { days: 1460, label: '四年' },
    { days: 1825, label: '五年' }
];

export const VALID_CYCLES = CYCLE_OPTIONS.map((c) => c.days);

export const VENDOR_PRESETS = [
    '搬瓦工 CN2 GIA',
    'DMIT',
    'RackNerd',
    '斯巴达 Spartan',
    '绿云 GreenCloud',
    'Claw',
    'Misaka',
    'Sharon',
    'VMISS',
    'Netcup',
    'Hetzner',
    'OVH'
];

export const ROUTE_TAG_PRESETS = [
    'CN2 GIA',
    'CMIN2',
    '9929',
    '4837',
    'BGP',
    'IEPL',
    '原生IP',
    '家宽',
    '解锁',
    '传家宝'
];

export const MS_PER_MINUTE = 60_000;
export const MS_PER_DAY = 86_400_000;
export const UTC8_OFFSET_MS = 8 * 3_600_000;
export const MAX_MACHINES = 20;
export const MAX_POOL_MEMBERS = 50;

/**
 * Round to 2 decimal places using Number.EPSILON compensation.
 */
export function roundCents(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    const sign = num < 0 ? -1 : 1;
    return (sign * Math.round((Math.abs(num) + Number.EPSILON) * 100)) / 100;
}

/**
 * Format numeric amount with fixed 2 decimals.
 */
export function formatMoney(amount, currency = 'CNY') {
    const sym = CURRENCY_SYMBOLS[currency] || currency;
    const val = roundCents(amount);
    const abs = Math.abs(val).toFixed(2);
    return val < 0 ? `-${sym}${abs}` : `${sym}${abs}`;
}

/**
 * Compute current UTC+8 date, HH:mm time, and seconds remaining until UTC+8 midnight.
 */
export function getNowUTC8(nowMs = Date.now()) {
    const safeMs = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    const d = new Date(safeMs + UTC8_OFFSET_MS);
    const date = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    const time = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    const elapsedMs = (((safeMs + UTC8_OFFSET_MS) % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY;
    const secToMidnight = Math.max(1, Math.floor((MS_PER_DAY - elapsedMs) / 1000));
    return { date, time, secToMidnight };
}

/**
 * Strictly parse YYYY-MM-DD into a UTC midnight timestamp (ms).
 * Returns null if invalid or non-existent calendar date (e.g. 2026-02-30).
 */
export function parseDateUTC(dateStr) {
    if (typeof dateStr !== 'string') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    const utcMs = Date.UTC(year, month - 1, day);
    const check = new Date(utcMs);
    if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day
    ) {
        return null;
    }

    return utcMs;
}

/**
 * Parse HH:mm time string into milliseconds since midnight. Returns null if invalid.
 */
export function parseTimeHHMM(timeStr) {
    if (typeof timeStr !== 'string') return null;
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
    if (!match) return null;
    return (Number(match[1]) * 60 + Number(match[2])) * MS_PER_MINUTE;
}

/**
 * Format a local Date object as YYYY-MM-DD.
 */
export function formatDateISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/**
 * Add calendar days to a YYYY-MM-DD date string using UTC arithmetic.
 */
export function addDaysISO(dateStr, days) {
    const utcMs = parseDateUTC(dateStr);
    if (utcMs === null) return '';
    const next = new Date(utcMs + Math.round(days) * MS_PER_DAY);
    const y = next.getUTCFullYear();
    const m = String(next.getUTCMonth() + 1).padStart(2, '0');
    const d = String(next.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/**
 * Format YYYY-MM-DD for display as YYYY/MM/DD.
 */
export function formatDateDisplay(value) {
    return value ? value.replace(/-/g, '/') : '--/--/--';
}

/**
 * Get cycle label for a day count (e.g. 365 -> 年付, 400 -> 400天).
 */
export function getCycleLabel(cycleDays) {
    const days = Number(cycleDays);
    const found = CYCLE_OPTIONS.find((c) => c.days === days);
    if (found) return found.label;
    return Number.isFinite(days) && days > 0 ? `${Math.round(days)}天` : '年付';
}

/**
 * Resolve effective rate (CNY per 1 unit of currency) with custom override and fallback.
 */
export function getEffectiveRate(currency, rates = DEFAULT_FALLBACK_RATES, customRates = {}) {
    const code = CURRENCY_SYMBOLS[currency] ? currency : 'USD';
    if (code === 'CNY') return 1;
    const custom = Number(customRates?.[code]);
    if (Number.isFinite(custom) && custom > 0) return custom;
    const live = Number(rates?.[code]);
    if (Number.isFinite(live) && live > 0) return live;
    return DEFAULT_FALLBACK_RATES[code] || 1;
}

/**
 * Convert an amount from one currency to another via CNY bridge.
 * Short-circuits identical currency when no differential custom rate applies.
 */
export function convertCurrency(
    amount,
    fromCurrency,
    toCurrency,
    rates = DEFAULT_FALLBACK_RATES,
    customRates = {}
) {
    const num = Number(amount);
    if (!Number.isFinite(num)) return 0;
    const from = CURRENCY_SYMBOLS[fromCurrency] ? fromCurrency : 'USD';
    const to = CURRENCY_SYMBOLS[toCurrency] ? toCurrency : 'CNY';
    if (from === to) return num;

    const fromRate = getEffectiveRate(from, rates, customRates);
    const toRate = getEffectiveRate(to, rates, customRates);
    if (toRate <= 0) return 0;
    return (num * fromRate) / toRate;
}

/**
 * Sanitize free-form text (strip control & bidirectional chars, replace '~' to preserve query delimiter).
 */
export function sanitizeText(value, maxLen = 32) {
    if (typeof value !== 'string') return '';
    return value
        .replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '')
        .replace(/~/g, ' ')
        .trim()
        .slice(0, maxLen);
}

/**
 * Normalize hardware specs object.
 */
export function normalizeHardware(hw = {}) {
    return {
        cpu: sanitizeText(String(hw.cpu || ''), 12).replace(/_/g, '-'),
        mem: sanitizeText(String(hw.mem || ''), 12).replace(/_/g, '-'),
        disk: sanitizeText(String(hw.disk || ''), 16).replace(/_/g, '-'),
        traffic: sanitizeText(String(hw.traffic || ''), 16).replace(/_/g, '-'),
        bw: sanitizeText(String(hw.bw || ''), 12).replace(/_/g, '-')
    };
}

/**
 * Build display badges from hardware spec and route tags.
 */
export function buildSpecBadges(hw = {}, tags = []) {
    const norm = normalizeHardware(hw);
    const badges = [];
    const coreMem = [norm.cpu, norm.mem].filter(Boolean).join('/');
    if (coreMem) badges.push(coreMem);
    if (norm.disk) badges.push(norm.disk);
    if (norm.traffic && norm.bw) badges.push(`${norm.traffic}@${norm.bw}`);
    else if (norm.traffic) badges.push(norm.traffic);
    else if (norm.bw) badges.push(norm.bw);

    if (Array.isArray(tags)) {
        for (const t of tags) {
            const clean = sanitizeText(String(t || ''), 14);
            if (clean && !badges.includes(clean)) {
                badges.push(clean);
            }
            if (badges.length >= 10) break;
        }
    }
    return badges;
}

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
    const kRenew = Math.max(0, cyclesCount - 1);
    const dBuy = effectiveDays - kRenew * safeCycle;
    const remainingOrig = kRenew * effectiveRenewOrig + (dBuy / safeCycle) * safePrice;
    const remainingCNY = remainingOrig * safeRate;

    const baseDays = safeCycle * cyclesCount;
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

/**
 * Split fee cents deterministically between buyer and seller with zero-cent leakage.
 */
export function splitFeeCents(feeAmount, payer = 'buyer') {
    const safeFee = Math.max(0, roundCents(feeAmount));
    const cents = Math.round((safeFee + Number.EPSILON) * 100);
    if (cents === 0) return { buyer: 0, seller: 0, total: 0 };

    if (payer === 'seller') {
        return { buyer: 0, seller: cents / 100, total: cents / 100 };
    }
    if (payer === 'split') {
        const buyerCents = Math.ceil(cents / 2);
        const sellerCents = cents - buyerCents;
        return { buyer: buyerCents / 100, seller: sellerCents / 100, total: cents / 100 };
    }
    return { buyer: cents / 100, seller: 0, total: cents / 100 };
}

/**
 * Compute full portfolio valuation, resale pricing, premium/discount, and 3-party fees.
 */
export function calculatePortfolioValuation(state, rates = DEFAULT_FALLBACK_RATES) {
    const settleCurrency = CURRENCY_SYMBOLS[state.settleCurrency] ? state.settleCurrency : 'CNY';
    const customRates = state.customRates || {};
    const nowUTC8 = getNowUTC8();
    const tradeDate = state.tradeDate || nowUTC8.date;
    const tradeTime = state.tradeTime || '00:00';
    const useExactTime = Boolean(state.useExactTime);

    const machinesInput = Array.isArray(state.machines) && state.machines.length > 0
        ? state.machines.slice(0, MAX_MACHINES)
        : [];

    const allMachines = machinesInput.map((m) =>
        calculateMachineValuation(m, {
            tradeDate,
            tradeTime,
            useExactTime,
            settleCurrency,
            rates,
            customRates
        })
    );

    const activeMachines = allMachines.filter((m) => m.isComplete);
    const pendingCount = allMachines.length - activeMachines.length;

    const fees = state.fees || {};
    const creditOrig = Math.max(0, Number(fees.credit) || 0);
    const creditCurrency = CURRENCY_SYMBOLS[fees.creditCurrency] ? fees.creditCurrency : settleCurrency;
    const creditSettle = roundCents(
        convertCurrency(creditOrig, creditCurrency, settleCurrency, rates, customRates)
    );

    const machinesTotal = roundCents(
        activeMachines.reduce((sum, m) => sum + m.remainingSettle, 0)
    );
    const totalValue = roundCents(machinesTotal + creditSettle);
    const totalBuySettle = roundCents(
        activeMachines.reduce((sum, m) => sum + m.buySettle, 0)
    );
    const totalDailySettle = roundCents(
        activeMachines.reduce((sum, m) => sum + m.dailySettle, 0)
    );

    const pricing = state.pricing || {};
    const pricingScope = activeMachines.length >= 2 && pricing.scope === 'per_machine'
        ? 'per_machine'
        : 'bundle';
    const askMode = ['price', 'premium_amount', 'premium_pct'].includes(pricing.askMode)
        ? pricing.askMode
        : 'price';
    const floorInteger = Boolean(pricing.floorInteger);

    let hasAsk = false;
    let rawAsk = 0;

    if (pricingScope === 'per_machine') {
        const filledAsks = activeMachines.filter(
            (m) => m.itemAsk !== '' && m.itemAsk !== null && Number.isFinite(Number(m.itemAsk)) && Number(m.itemAsk) >= 0
        );
        if (filledAsks.length > 0) {
            hasAsk = true;
            const machineAskSum = activeMachines.reduce((sum, m) => {
                const v = Number(m.itemAsk);
                if (m.itemAsk !== '' && Number.isFinite(v) && v >= 0) {
                    return sum + roundCents(v);
                }
                return sum + m.remainingSettle;
            }, 0);
            rawAsk = roundCents(machineAskSum + creditSettle);
        }
    } else {
        const askValStr = pricing.askValue;
        const askNum = Number(askValStr);
        if (askValStr !== '' && askValStr !== null && askValStr !== undefined && Number.isFinite(askNum)) {
            hasAsk = true;
            if (askMode === 'price') {
                rawAsk = Math.max(0, askNum);
            } else if (askMode === 'premium_amount') {
                rawAsk = Math.max(0, totalValue + askNum);
            } else if (askMode === 'premium_pct') {
                rawAsk = totalValue > 0 ? Math.max(0, totalValue * (1 + askNum / 100)) : 0;
            }
        }
    }

    const askPrice = hasAsk
        ? (floorInteger ? Math.max(0, Math.floor(roundCents(rawAsk))) : roundCents(rawAsk))
        : 0;
    const askDelta = hasAsk ? roundCents(askPrice - totalValue) : 0;
    const askPremiumPct = hasAsk && totalValue > 0
        ? (askDelta / totalValue) * 100
        : null;

    const pushOrig = Math.max(0, Number(fees.pushFee) || 0);
    const pushCurrency = CURRENCY_SYMBOLS[fees.pushCurrency] ? fees.pushCurrency : settleCurrency;
    const pushSettle = roundCents(
        convertCurrency(pushOrig, pushCurrency, settleCurrency, rates, customRates)
    );
    const pushPayer = ['buyer', 'seller', 'split'].includes(fees.pushPayer) ? fees.pushPayer : 'buyer';
    const pushSplit = splitFeeCents(pushSettle, pushPayer);

    const escrowPct = Math.max(0, Number(fees.escrowPct) || 0);
    const escrowPayer = ['buyer', 'seller', 'split'].includes(fees.escrowPayer) ? fees.escrowPayer : 'buyer';
    const escrowSettle = hasAsk ? roundCents((askPrice * escrowPct) / 100) : 0;
    const escrowSplit = splitFeeCents(escrowSettle, escrowPayer);

    const hasAnyFees = creditSettle > 0 || pushSettle > 0 || escrowSettle > 0;
    const buyerTotal = hasAsk ? roundCents(askPrice + pushSplit.buyer + escrowSplit.buyer) : 0;
    const sellerNet = hasAsk ? roundCents(askPrice - pushSplit.seller - escrowSplit.seller) : 0;
    const buyerDelta = hasAsk ? roundCents(buyerTotal - totalValue) : 0;
    const sellerDelta = hasAsk ? roundCents(sellerNet - totalValue) : 0;

    return {
        settleCurrency,
        settleSymbol: CURRENCY_SYMBOLS[settleCurrency] || settleCurrency,
        tradeDate,
        tradeTime,
        useExactTime,
        allMachines,
        activeMachines,
        pendingCount,
        machinesTotal,
        creditOrig,
        creditCurrency,
        creditSettle,
        totalValue,
        totalBuySettle,
        totalDailySettle,
        pricingScope,
        askMode,
        floorInteger,
        hasAsk,
        askPrice,
        askDelta,
        askPremiumPct,
        hasAnyFees,
        pushOrig,
        pushCurrency,
        pushSettle,
        pushPayer,
        pushSplit,
        escrowPct,
        escrowPayer,
        escrowSettle,
        escrowSplit,
        buyerTotal,
        sellerNet,
        buyerDelta,
        sellerDelta
    };
}

/**
 * Compute exact zero-leakage pool split using BigInt Hamilton largest remainder method.
 */
export function calculatePoolShares(splitState = {}, rates = DEFAULT_FALLBACK_RATES, customRates = {}) {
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

/**
 * Build a Markdown summary suitable for forums / chat sharing (v2.0.0 compatible).
 */
export function buildMarkdownSummary({
    price,
    currency,
    rate,
    cycleLabel,
    tradeDate,
    dueDate,
    result
}) {
    const safePrice = Number.isFinite(Number(price)) ? Math.max(0, Number(price)) : 0;
    const safeRate = Number.isFinite(Number(rate)) ? Math.max(0, Number(rate)) : 0;
    const priceText = price === '' || price === undefined || price === null ? '0' : String(price);
    const rateText = rate === '' || rate === undefined || rate === null ? safeRate.toFixed(4) : String(rate);
    const cnyPrice = (safePrice * safeRate).toFixed(2);
    const dailyCNY = result.dailyCNY.toFixed(2);

    return [
        '## VPS 剩余价值',
        `- 交易日期：${tradeDate || '--'}`,
        `- 外币汇率：1 ${currency} ≈ ${rateText} CNY`,
        `- 续费价格：${priceText} ${currency}/${cycleLabel}（约 ¥${cnyPrice}，日均 ¥${dailyCNY}）`,
        `- 剩余天数：${result.daysRemaining} 天（${dueDate || '--'} 到期）`,
        `- 剩余价值：¥${result.remainingCNY.toFixed(2)}（约 ${result.remainingOrig.toFixed(2)} ${currency}）`
    ].join('\n');
}

/**
 * Build concise trade post text in Markdown / BBCode / Plain Text.
 */
export function buildTradePost(portfolio, options = {}) {
    const format = ['markdown', 'bbcode', 'text'].includes(options.format) ? options.format : 'markdown';
    const showOriginalPrice = options.showOriginalPrice !== false;
    const showSpecs = options.showSpecs !== false;
    const showDetails = options.showDetails !== false;
    const showRates = options.showRates !== false;
    const cardImageUrl = options.cardImageUrl || '';
    const sharePageUrl = options.sharePageUrl || '';

    const active = portfolio.activeMachines;
    const sym = portfolio.settleSymbol;
    const title = active.length === 1
        ? (active[0].name || 'VPS 转让')
        : active.length > 1
            ? `VPS 打包转让（${active.length} 台）`
            : 'VPS 转让';

    const lines = [];

    if (active.length === 1) {
        const m = active[0];
        if (showSpecs && m.badges.length > 0) {
            lines.push({ label: '配置', value: m.badges.join(' / ') });
        }
        if (showOriginalPrice) {
            const origSpec = m.hasDiffRenewal
                ? `首购 ${formatMoney(m.buyOrig, m.currency)}/${m.cycleLabel} · 续费 ${formatMoney(m.renewOrig, m.currency)}/${m.cycleLabel}`
                : `${formatMoney(m.buyOrig, m.currency)} / ${m.cycleLabel}（${formatMoney(m.buySettle, portfolio.settleCurrency)}）`;
            lines.push({ label: '规格', value: origSpec });
        }
        const remainText = m.isExpired
            ? '已到期'
            : (m.useExactTime && m.hoursRemaining > 0
                ? `剩余 ${m.daysRemaining} 天 ${m.hoursRemaining} 小时（${m.progress.toFixed(1)}%）`
                : `剩余 ${m.daysRemaining} / ${m.baseDays} 天（${m.progress.toFixed(1)}%）`);
        lines.push({ label: '到期', value: `${m.dueDate} · ${remainText}` });
        if (showDetails) {
            lines.push({
                label: '日均',
                value: `${formatMoney(m.dailySettle, portfolio.settleCurrency)} / 天`
            });
        }
    } else if (active.length > 1) {
        if (showDetails) {
            active.forEach((m, idx) => {
                const label = m.name || `#${idx + 1}`;
                const specPart = showSpecs && m.badges.length > 0 ? ` · ${m.badges.slice(0, 3).join('/')}` : '';
                const pricePart = showOriginalPrice ? ` · ${formatMoney(m.buyOrig, m.currency)}/${m.cycleLabel}` : '';
                const duePart = m.isExpired ? '已到期' : `${m.daysRemaining}天`;
                lines.push({
                    label,
                    value: `${formatMoney(m.remainingSettle, portfolio.settleCurrency)}（${duePart}${pricePart}${specPart}）`
                });
            });
        }
    }

    if (portfolio.creditSettle > 0) {
        lines.push({ label: '余额', value: formatMoney(portfolio.creditSettle, portfolio.settleCurrency) });
    }

    const totalExtra = active.length === 1 && active[0].currency !== portfolio.settleCurrency && showOriginalPrice
        ? `（原币 ${formatMoney(active[0].remainingOrig, active[0].currency)}）`
        : '';
    lines.push({ label: '剩余价值', value: `${sym}${portfolio.totalValue.toFixed(2)}${totalExtra}` });

    if (portfolio.hasAsk) {
        const deltaText = portfolio.askDelta > 0.005
            ? `溢价 +${sym}${portfolio.askDelta.toFixed(2)}`
            : portfolio.askDelta < -0.005
                ? `折价 -${sym}${Math.abs(portfolio.askDelta).toFixed(2)}`
                : '平价';
        const pctText = portfolio.askPremiumPct !== null
            ? ` / ${portfolio.askDelta > 0 ? '+' : ''}${portfolio.askPremiumPct.toFixed(1)}%`
            : '';
        lines.push({ label: '明盘售价', value: `${sym}${portfolio.askPrice.toFixed(2)}（${deltaText}${pctText}）` });

        if (portfolio.pushSettle > 0 || portfolio.escrowSettle > 0) {
            lines.push({
                label: '费用参考',
                value: `买家实付 ${sym}${portfolio.buyerTotal.toFixed(2)} · 卖家实收 ${sym}${portfolio.sellerNet.toFixed(2)}`
            });
        }
    }

    if (showRates) {
        const foreignCurs = [...new Set(active.map((m) => m.currency).filter((c) => c !== portfolio.settleCurrency))];
        if (foreignCurs.length > 0) {
            const rateStr = foreignCurs.map((c) => {
                const m = active.find((item) => item.currency === c);
                return `1 ${c} ≈ ${m ? m.exactExchangeRate.toFixed(4) : ''}`;
            }).join(' · ');
            lines.push({ label: '参考汇率', value: `${rateStr} ${portfolio.settleCurrency}（${portfolio.tradeDate}）` });
        }
    }

    if (format === 'text') {
        return [title, ...lines.map((l) => `${l.label}：${l.value}`)].join('\n');
    }

    if (format === 'bbcode') {
        const out = [`[b]${title}[/b]`];
        lines.forEach((l) => out.push(`[b]${l.label}[/b]：${l.value}`));
        if (cardImageUrl) {
            out.push('');
            out.push(sharePageUrl ? `[url=${sharePageUrl}][img]${cardImageUrl}[/img][/url]` : `[img]${cardImageUrl}[/img]`);
        }
        return out.join('\n');
    }

    // Markdown
    const md = [`### ${title}`];
    lines.forEach((l) => md.push(`- **${l.label}**：${l.value}`));
    if (cardImageUrl) {
        md.push('');
        md.push(sharePageUrl ? `[![${title}](${cardImageUrl})](${sharePageUrl})` : `![${title}](${cardImageUrl})`);
    }
    return md.join('\n');
}

/**
 * Build concise copyable summary for pool splitting.
 */
export function buildPoolText(poolResult) {
    const sym = poolResult.settleSymbol;
    const modeTitle = poolResult.benchmark === 'remaining' ? '分摊剩余价值' : `${poolResult.cycleLabel}续费分摊`;
    const head = `${modeTitle} · 总计 ${sym}${poolResult.totalSettle.toFixed(2)}`;
    const rows = poolResult.members.map(
        (m) => `- ${m.name}（${m.sharePct.toFixed(1)}%）：${sym}${m.amountSettle.toFixed(2)}`
    );
    return [head, ...rows].join('\n');
}

/**
 * Parse and validate optional calculator parameters from a URL query string (v2.0.0 compatible).
 */
export function parseShareParams(search) {
    if (!search || typeof search !== 'string') return null;
    const params = new URLSearchParams(search);
    const result = {};
    let hasAny = false;

    const price = params.get('price');
    if (price !== null && price !== '' && Number.isFinite(Number(price)) && Number(price) >= 0) {
        result.price = String(Number(price));
        hasAny = true;
    }

    const currency = params.get('currency')?.toUpperCase();
    if (currency && Object.prototype.hasOwnProperty.call(CURRENCY_SYMBOLS, currency)) {
        result.currency = currency;
        hasAny = true;
    }

    const cycle = Number(params.get('cycle'));
    if (VALID_CYCLES.includes(cycle)) {
        result.cycle = String(cycle);
        hasAny = true;
    }

    const dueRaw = params.get('due');
    if (dueRaw) {
        const [dPart] = dueRaw.split('_');
        if (parseDateUTC(dPart) !== null) {
            result.dueDate = dPart;
            hasAny = true;
        }
    }

    const tradeRaw = params.get('trade');
    if (tradeRaw) {
        const [tPart] = tradeRaw.split('_');
        if (parseDateUTC(tPart) !== null) {
            result.tradeDate = tPart;
            hasAny = true;
        }
    }

    const rate = params.get('rate');
    if (rate !== null && rate !== '' && Number.isFinite(Number(rate)) && Number(rate) > 0) {
        result.customRate = String(Number(rate));
        hasAny = true;
    }

    return hasAny ? result : null;
}

/**
 * Build a shareable query string from current calculator inputs (v2.0.0 compatible).
 */
export function buildShareQuery({ price, currency, cycle, dueDate, tradeDate, customRate }) {
    const params = new URLSearchParams();
    if (price !== '' && price !== undefined && Number(price) >= 0) params.set('price', String(price));
    if (currency && Object.prototype.hasOwnProperty.call(CURRENCY_SYMBOLS, currency)) params.set('currency', currency);
    if (VALID_CYCLES.includes(Number(cycle))) params.set('cycle', String(cycle));
    if (dueDate && parseDateUTC(dueDate) !== null) params.set('due', dueDate);
    if (tradeDate && parseDateUTC(tradeDate) !== null) params.set('trade', tradeDate);
    if (customRate !== '' && customRate !== undefined && Number(customRate) > 0 && currency !== 'CNY') {
        params.set('rate', String(customRate));
    }
    return params.toString();
}

function parseDateTimeToken(token) {
    if (!token || typeof token !== 'string') return { date: '', time: '', hasTime: false };
    const parts = token.split('_');
    const date = parseDateUTC(parts[0]) !== null ? parts[0] : '';
    if (!date) return { date: '', time: '', hasTime: false };
    if (parts[1] && /^\d{4}$/.test(parts[1])) {
        const hhmm = `${parts[1].slice(0, 2)}:${parts[1].slice(2, 4)}`;
        if (parseTimeHHMM(hhmm) !== null) {
            return { date, time: hhmm, hasTime: true };
        }
    }
    return { date, time: '00:00', hasTime: false };
}

function formatDateTimeToken(date, time, useExactTime) {
    if (!date || parseDateUTC(date) === null) return '';
    if (!useExactTime) return date;
    const hhmm = parseTimeHHMM(time) !== null ? time.replace(':', '') : '0000';
    return `${date}_${hhmm}`;
}

function parseSpecParam(specRaw) {
    if (!specRaw || typeof specRaw !== 'string') return { hw: normalizeHardware({}), tags: [] };
    const segments = specRaw.split('~').map((s) => s.trim()).filter(Boolean);
    if (segments.length === 0) return { hw: normalizeHardware({}), tags: [] };

    let hw = normalizeHardware({});
    let tagStartIdx = 0;
    if (segments[0].includes('_')) {
        const [cpu = '', mem = '', disk = '', traffic = '', bw = ''] = segments[0].split('_');
        hw = normalizeHardware({ cpu, mem, disk, traffic, bw });
        tagStartIdx = 1;
    }
    const tags = segments
        .slice(tagStartIdx)
        .map((t) => sanitizeText(t, 14))
        .filter(Boolean)
        .slice(0, 6);
    return { hw, tags };
}

function encodeSpecSegments(hw = {}, tags = []) {
    const norm = normalizeHardware(hw);
    const hwFields = [norm.cpu, norm.mem, norm.disk, norm.traffic, norm.bw];
    while (hwFields.length > 0 && !hwFields[hwFields.length - 1]) {
        hwFields.pop();
    }
    const segs = [];
    if (hwFields.length > 0) {
        segs.push(hwFields.length === 1 ? `${hwFields[0]}_` : hwFields.join('_'));
    }
    if (Array.isArray(tags)) {
        tags.slice(0, 6).forEach((t) => {
            const clean = sanitizeText(String(t || ''), 14);
            if (clean) segs.push(clean);
        });
    }
    return segs.join('~');
}

function trimTrailingEmpty(arr) {
    const copy = [...arr];
    while (copy.length > 0 && !copy[copy.length - 1]) {
        copy.pop();
    }
    return copy;
}

/**
 * Encode full application state (single/multi valuation or split mode) into BBCode/Markdown-safe query string.
 */
export function encodeStateToQuery(state = {}, options = {}) {
    const params = new URLSearchParams();
    const activeTab = options.tab || state.activeTab || 'valuation';
    const dailyAutoUpdate = Boolean(options.dailyAutoUpdate);

    if (activeTab === 'split' || activeTab === 'pool') {
        const s = state.split || {};
        params.set('tab', 'pool');
        if (s.benchmark === 'remaining') params.set('pmode', 'rem');
        if (s.price !== '' && s.price !== undefined && Number(s.price) >= 0) params.set('price', String(s.price));
        if (s.currency && CURRENCY_SYMBOLS[s.currency]) params.set('currency', s.currency);
        if (s.settleCurrency && CURRENCY_SYMBOLS[s.settleCurrency] && s.settleCurrency !== 'CNY') {
            params.set('settle', s.settleCurrency);
        }
        if (Number(s.cycle) > 0) params.set('cycle', String(Math.round(Number(s.cycle))));
        if (s.benchmark === 'remaining') {
            if (s.dueDate && parseDateUTC(s.dueDate) !== null) params.set('due', s.dueDate);
            if (!dailyAutoUpdate && s.tradeDate && parseDateUTC(s.tradeDate) !== null) params.set('trade', s.tradeDate);
        }
        if (s.method === 'weighted' && Array.isArray(s.members) && s.members.length > 0) {
            s.members.slice(0, MAX_POOL_MEMBERS).forEach((m) => {
                const w = Number(m.weight) || 0;
                const name = sanitizeText(String(m.name || ''), 20);
                const d = m.days !== undefined && m.days !== '' && Number(m.days) !== Number(s.cycle)
                    ? String(Math.max(0, Number(m.days)))
                    : '';
                const parts = trimTrailingEmpty([String(w), name, d]);
                params.append('u', parts.join('~'));
            });
        } else if (Number(s.memberCount) > 0) {
            params.set('n', String(Math.min(MAX_POOL_MEMBERS, Math.max(1, Math.round(Number(s.memberCount))))));
        }
        return params.toString().replace(/%7E/gi, '~');
    }

    const v = state.valuation || {};
    const machines = Array.isArray(v.machines) ? v.machines.slice(0, MAX_MACHINES) : [];
    const activeMachines = machines.filter((m) => m.price !== '' && m.price !== null && m.price !== undefined);
    const listToEncode = activeMachines.length > 0 ? activeMachines : machines.slice(0, 1);

    const customRates = v.customRates || {};
    const useExactTime = Boolean(v.useExactTime);
    if (!dailyAutoUpdate && v.tradeDate && parseDateUTC(v.tradeDate) !== null) {
        params.set('trade', formatDateTimeToken(v.tradeDate, v.tradeTime || '00:00', useExactTime));
    }

    if (listToEncode.length <= 1) {
        const m = listToEncode[0] || {};
        if (m.price !== '' && m.price !== undefined && Number(m.price) >= 0) params.set('price', String(m.price));
        const cur = CURRENCY_SYMBOLS[m.currency] ? m.currency : 'USD';
        params.set('currency', cur);
        if (Number(m.cycle) > 0) params.set('cycle', String(Math.round(Number(m.cycle))));
        if (m.dueDate && parseDateUTC(m.dueDate) !== null) {
            params.set('due', formatDateTimeToken(m.dueDate, m.dueTime || '00:00', useExactTime));
        }
        const mRate = m.rate || (cur !== 'CNY' && customRates[cur] ? String(customRates[cur]) : '');
        if (mRate && Number(mRate) > 0 && cur !== 'CNY') params.set('rate', String(mRate));
        if (m.hasDiffRenewal && m.renewPrice !== '' && m.renewPrice !== undefined && Number(m.renewPrice) >= 0) {
            params.set('renew', String(m.renewPrice));
        }
        const name = sanitizeText(String(m.name || ''), 32);
        if (name) params.set('name', name);
        const specStr = encodeSpecSegments(m.hw, m.tags);
        if (specStr) params.set('spec', specStr);
    } else {
        listToEncode.forEach((m) => {
            const cur = CURRENCY_SYMBOLS[m.currency] ? m.currency : 'USD';
            const mRate = m.rate || (cur !== 'CNY' && customRates[cur] ? String(customRates[cur]) : '');
            const renewStr = m.hasDiffRenewal && m.renewPrice !== '' ? String(m.renewPrice) : '';
            const itemAskStr = v.pricing?.scope === 'per_machine' && m.itemAsk !== '' ? String(m.itemAsk) : '';
            const nameStr = sanitizeText(String(m.name || ''), 32);
            const hwFields = [
                normalizeHardware(m.hw).cpu,
                normalizeHardware(m.hw).mem,
                normalizeHardware(m.hw).disk,
                normalizeHardware(m.hw).traffic,
                normalizeHardware(m.hw).bw
            ];
            while (hwFields.length > 0 && !hwFields[hwFields.length - 1]) hwFields.pop();
            const hwStr = hwFields.length === 1 ? `${hwFields[0]}_` : hwFields.join('_');
            const tags = Array.isArray(m.tags) ? m.tags.map((t) => sanitizeText(t, 14)).filter(Boolean).slice(0, 6) : [];
            const row = trimTrailingEmpty([
                m.price !== '' && m.price !== undefined ? String(m.price) : '0',
                cur,
                String(Math.round(Number(m.cycle) || 365)),
                formatDateTimeToken(m.dueDate, m.dueTime || '00:00', useExactTime),
                renewStr,
                mRate,
                itemAskStr,
                nameStr,
                hwStr,
                ...tags
            ]);
            params.append('m', row.join('~'));
        });
    }

    const settle = CURRENCY_SYMBOLS[v.settleCurrency] ? v.settleCurrency : 'CNY';
    if (settle !== 'CNY') {
        params.set('settle', settle);
        if (customRates[settle]) params.set('srate', String(customRates[settle]));
    }

    const pricing = v.pricing || {};
    if (pricing.scope === 'per_machine' && listToEncode.length >= 2) {
        params.set('pm', 'm');
    } else if (pricing.askValue !== '' && pricing.askValue !== undefined && Number.isFinite(Number(pricing.askValue))) {
        if (pricing.askMode === 'premium_amount') {
            params.set('pm', 'a');
            params.set('pv', String(pricing.askValue));
        } else if (pricing.askMode === 'premium_pct') {
            params.set('pm', 'p');
            params.set('pv', String(pricing.askValue));
        } else {
            params.set('ask', String(pricing.askValue));
        }
    }
    if (pricing.floorInteger) params.set('fl', '1');

    const fees = v.fees || {};
    if (Number(fees.credit) > 0) {
        params.set('cr', `${fees.credit}~${fees.creditCurrency || settle}`);
    }
    if (Number(fees.pushFee) > 0) {
        const payerCode = fees.pushPayer === 'seller' ? 's' : fees.pushPayer === 'split' ? 'h' : 'b';
        params.set('pf', `${fees.pushFee}~${fees.pushCurrency || settle}~${payerCode}`);
    }
    if (Number(fees.escrowPct) > 0) {
        const payerCode = fees.escrowPayer === 'seller' ? 's' : fees.escrowPayer === 'split' ? 'h' : 'b';
        params.set('ef', `${fees.escrowPct}~${payerCode}`);
    }

    if (options.cardTheme && options.cardTheme !== 'obsidian') {
        params.set('theme', options.cardTheme);
    }
    if (options.showOriginalPrice === false) params.set('ho', '1');
    if (options.showSpecs === false) params.set('hs', '1');
    if (options.showDetails === false) params.set('hd', '1');
    if (options.showRates === false) params.set('hr', '1');

    return params.toString().replace(/%7E/gi, '~');
}

/**
 * Decode URL query string into normalized state object.
 */
export function decodeStateFromQuery(search, fallbackNow = getNowUTC8()) {
    if (!search || typeof search !== 'string') return null;
    const raw = search.startsWith('?') ? search.slice(1) : search;
    if (!raw) return null;

    const params = new URLSearchParams(raw);
    const tabParam = params.get('tab');
    const modeParam = params.get('mode');
    const isPool = tabParam === 'pool' || modeParam === 'split';

    if (isPool) {
        const benchmark = params.get('pmode') === 'rem' ? 'remaining' : 'renew';
        const price = params.get('price');
        const currency = params.get('currency')?.toUpperCase();
        const settle = params.get('settle')?.toUpperCase();
        const cycle = Number(params.get('cycle'));
        const dueTok = parseDateTimeToken(params.get('due'));
        const tradeTok = parseDateTimeToken(params.get('trade'));
        const uParams = params.getAll('u').slice(0, MAX_POOL_MEMBERS);
        const nParam = Number(params.get('n'));

        const members = uParams.map((row, idx) => {
            const [w = '1', name = '', days = ''] = row.split('~');
            const numW = Number(w);
            return {
                id: `u${idx + 1}`,
                name: sanitizeText(name, 20) || `成员 ${idx + 1}`,
                weight: Number.isFinite(numW) && numW >= 0 ? numW : 1,
                days: days !== '' && Number.isFinite(Number(days)) && Number(days) >= 0 ? Number(days) : ''
            };
        });

        return {
            activeTab: 'split',
            split: {
                benchmark,
                method: members.length > 0 ? 'weighted' : 'equal',
                price: price !== null && price !== '' && Number.isFinite(Number(price)) && Number(price) >= 0 ? String(Number(price)) : '',
                currency: currency && CURRENCY_SYMBOLS[currency] ? currency : 'USD',
                settleCurrency: settle && CURRENCY_SYMBOLS[settle] ? settle : 'CNY',
                cycle: Number.isFinite(cycle) && cycle > 0 ? Math.round(cycle) : 365,
                dueDate: dueTok.date || addDaysISO(fallbackNow.date, 365),
                tradeDate: tradeTok.date || fallbackNow.date,
                memberCount: Number.isFinite(nParam) && nParam >= 1 ? Math.min(MAX_POOL_MEMBERS, Math.round(nParam)) : 4,
                members: members.length > 0 ? members : [
                    { id: 'u1', name: '车主', weight: 1, days: '' },
                    { id: 'u2', name: '成员 2', weight: 1, days: '' }
                ]
            }
        };
    }

    const customRates = {};
    const tradeTok = parseDateTimeToken(params.get('trade'));
    let useExactTime = tradeTok.hasTime;
    const tradeDate = tradeTok.date || fallbackNow.date;
    const tradeTime = tradeTok.hasTime ? tradeTok.time : fallbackNow.time;

    const mParams = params.getAll('m').slice(0, MAX_MACHINES);
    const machines = [];

    if (mParams.length > 0) {
        mParams.forEach((rawRow, idx) => {
            const parts = rawRow.split('~');
            const [
                priceStr = '',
                curRaw = 'USD',
                cycleRaw = '365',
                dueRaw = '',
                renewStr = '',
                rateStr = '',
                itemAskStr = '',
                nameStr = '',
                hwStr = '',
                ...tagRest
            ] = parts;
            const cur = CURRENCY_SYMBOLS[curRaw.toUpperCase()] ? curRaw.toUpperCase() : 'USD';
            const cycleNum = Number(cycleRaw);
            const dueTok = parseDateTimeToken(dueRaw);
            if (dueTok.hasTime) useExactTime = true;
            const parsedRate = Number(rateStr);
            if (Number.isFinite(parsedRate) && parsedRate > 0 && cur !== 'CNY') {
                customRates[cur] = String(parsedRate);
            }
            const [cpu = '', mem = '', disk = '', traffic = '', bw = ''] = (hwStr || '').split('_');
            const validPrice = priceStr !== '' && Number.isFinite(Number(priceStr)) && Number(priceStr) >= 0 ? String(Number(priceStr)) : '';
            const validRenew = renewStr !== '' && Number.isFinite(Number(renewStr)) && Number(renewStr) >= 0 ? String(Number(renewStr)) : '';

            machines.push({
                id: `m${idx + 1}`,
                name: sanitizeText(nameStr, 32),
                price: validPrice,
                currency: cur,
                cycle: Number.isFinite(cycleNum) && cycleNum > 0 ? Math.round(cycleNum) : 365,
                dueDate: dueTok.date || addDaysISO(tradeDate, 365),
                dueTime: dueTok.hasTime ? dueTok.time : '00:00',
                hasDiffRenewal: validRenew !== '',
                renewPrice: validRenew,
                rate: Number.isFinite(parsedRate) && parsedRate > 0 ? String(parsedRate) : '',
                itemAsk: itemAskStr !== '' && Number.isFinite(Number(itemAskStr)) && Number(itemAskStr) >= 0 ? String(Number(itemAskStr)) : '',
                hw: normalizeHardware({ cpu, mem, disk, traffic, bw }),
                tags: tagRest.map((t) => sanitizeText(t, 14)).filter(Boolean).slice(0, 6)
            });
        });
    } else {
        const price = params.get('price');
        const curRaw = params.get('currency')?.toUpperCase();
        const cycle = Number(params.get('cycle'));
        const dueTok = parseDateTimeToken(params.get('due'));
        if (dueTok.hasTime) useExactTime = true;
        const rate = params.get('rate');
        const renew = params.get('renew');
        const name = params.get('name');
        const spec = parseSpecParam(params.get('spec'));

        const hasSingleSignal = Boolean(
            (price !== null && price !== '' && Number.isFinite(Number(price)) && Number(price) >= 0) ||
            (curRaw && CURRENCY_SYMBOLS[curRaw]) ||
            (Number.isFinite(cycle) && cycle > 0) ||
            dueTok.date ||
            tradeTok.date ||
            (rate !== null && Number(rate) > 0) ||
            name ||
            params.get('spec')
        );

        if (!hasSingleSignal && !params.get('ask') && !params.get('pm')) {
            return null;
        }

        const cur = curRaw && CURRENCY_SYMBOLS[curRaw] ? curRaw : 'USD';
        const validRate = rate !== null && rate !== '' && Number.isFinite(Number(rate)) && Number(rate) > 0
            ? String(Number(rate))
            : '';
        if (validRate && cur !== 'CNY') customRates[cur] = validRate;

        const validRenew = renew !== null && renew !== '' && Number.isFinite(Number(renew)) && Number(renew) >= 0
            ? String(Number(renew))
            : '';

        machines.push({
            id: 'm1',
            name: sanitizeText(name || '', 32),
            price: price !== null && price !== '' && Number.isFinite(Number(price)) && Number(price) >= 0 ? String(Number(price)) : '',
            currency: cur,
            cycle: Number.isFinite(cycle) && cycle > 0 ? Math.round(cycle) : 365,
            dueDate: dueTok.date || addDaysISO(tradeDate, 365),
            dueTime: dueTok.hasTime ? dueTok.time : '00:00',
            hasDiffRenewal: validRenew !== '',
            renewPrice: validRenew,
            rate: validRate,
            itemAsk: '',
            hw: spec.hw,
            tags: spec.tags
        });
    }

    const settleRaw = params.get('settle')?.toUpperCase();
    const settleCurrency = settleRaw && CURRENCY_SYMBOLS[settleRaw] ? settleRaw : 'CNY';
    const srate = Number(params.get('srate'));
    if (Number.isFinite(srate) && srate > 0 && settleCurrency !== 'CNY') {
        customRates[settleCurrency] = String(srate);
    }

    const pm = params.get('pm');
    const pv = params.get('pv');
    const ask = params.get('ask');
    let pricing = { scope: 'bundle', askMode: 'price', askValue: '', floorInteger: params.get('fl') === '1' };

    if (pm === 'm' && machines.length >= 2) {
        pricing.scope = 'per_machine';
    } else if (pm === 'a' && pv !== null && Number.isFinite(Number(pv))) {
        pricing.askMode = 'premium_amount';
        pricing.askValue = String(Number(pv));
    } else if (pm === 'p' && pv !== null && Number.isFinite(Number(pv))) {
        pricing.askMode = 'premium_pct';
        pricing.askValue = String(Number(pv));
    } else if (ask !== null && ask !== '' && Number.isFinite(Number(ask)) && Number(ask) >= 0) {
        pricing.askMode = 'price';
        pricing.askValue = String(Number(ask));
    }

    const fees = {
        credit: '',
        creditCurrency: settleCurrency,
        pushFee: '',
        pushCurrency: settleCurrency,
        pushPayer: 'buyer',
        escrowPct: '',
        escrowPayer: 'buyer'
    };

    const cr = params.get('cr');
    if (cr) {
        const [amt = '', cur = settleCurrency] = cr.split('~');
        if (Number.isFinite(Number(amt)) && Number(amt) > 0) {
            fees.credit = String(Number(amt));
            fees.creditCurrency = CURRENCY_SYMBOLS[cur.toUpperCase()] ? cur.toUpperCase() : settleCurrency;
        }
    }

    const pf = params.get('pf');
    if (pf) {
        const [amt = '', cur = settleCurrency, payer = 'b'] = pf.split('~');
        if (Number.isFinite(Number(amt)) && Number(amt) > 0) {
            fees.pushFee = String(Number(amt));
            fees.pushCurrency = CURRENCY_SYMBOLS[cur.toUpperCase()] ? cur.toUpperCase() : settleCurrency;
            fees.pushPayer = payer === 's' ? 'seller' : payer === 'h' ? 'split' : 'buyer';
        }
    }

    const ef = params.get('ef');
    if (ef) {
        const [pct = '', payer = 'b'] = ef.split('~');
        if (Number.isFinite(Number(pct)) && Number(pct) > 0) {
            fees.escrowPct = String(Number(pct));
            fees.escrowPayer = payer === 's' ? 'seller' : payer === 'h' ? 'split' : 'buyer';
        }
    }

    const themeParam = params.get('theme');
    const cardTheme = themeParam || 'obsidian';

    return {
        activeTab: 'valuation',
        cardTheme,
        dailyAutoUpdate: !tradeTok.date,
        showOriginalPrice: params.get('ho') !== '1',
        showSpecs: params.get('hs') !== '1',
        showDetails: params.get('hd') !== '1',
        showRates: params.get('hr') !== '1',
        valuation: {
            machines,
            tradeDate,
            tradeTime,
            useExactTime,
            settleCurrency,
            customRates,
            pricing,
            fees
        }
    };
}
