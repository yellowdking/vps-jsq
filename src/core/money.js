import { CURRENCY_SYMBOLS, DEFAULT_FALLBACK_RATES } from './constants.js';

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
