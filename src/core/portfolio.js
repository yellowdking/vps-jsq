import { CURRENCY_SYMBOLS, DEFAULT_FALLBACK_RATES, MAX_MACHINES } from './constants.js';
import { getNowUTC8 } from './date.js';
import { roundCents, convertCurrency } from './money.js';
import { calculateMachineValuation } from './valuation.js';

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

// Compute the machine values once, before the UI resolves the active quote field.
export function calculatePortfolioBase(state, rates = DEFAULT_FALLBACK_RATES) {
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
        totalDailySettle
    };
}

export function applyPortfolioPricing(base, state, rates = DEFAULT_FALLBACK_RATES) {
    const { activeMachines, settleCurrency, totalValue, creditSettle } = base;
    const customRates = state.customRates || {};
    const fees = state.fees || {};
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
        ...base,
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
 * Compute full portfolio valuation, resale pricing, premium/discount, and 3-party fees.
 */
export function calculatePortfolioValuation(state, rates = DEFAULT_FALLBACK_RATES) {
    return applyPortfolioPricing(calculatePortfolioBase(state, rates), state, rates);
}
