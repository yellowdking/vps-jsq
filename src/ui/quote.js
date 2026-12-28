import { state, results } from '../state/defaults.js';
import { persistState, debouncedPersist } from '../state/storage.js';
import { els } from './elements.js';

export function hydrateQuoteInputsFromState() {
    const p = state.valuation.pricing;
    if (!p || p.askValue === '' || p.askValue === undefined) return;
    if (p.askMode === 'price') {
        state.quoteLastEdited = 'sale';
        els.salePriceInput.value = String(p.askValue);
    } else if (p.askMode === 'premium_amount') {
        state.quoteLastEdited = 'premium';
        els.premiumInput.value = String(p.askValue);
    }
}

function updateQuoteStyles(premiumVal, saleNeutral) {
    els.premiumInput.classList.remove('premium-positive', 'premium-negative', 'premium-neutral');
    if (!Number.isFinite(premiumVal) || Math.abs(premiumVal) < 0.005) {
        els.premiumInput.classList.add('premium-neutral');
    } else if (premiumVal > 0) {
        els.premiumInput.classList.add('premium-positive');
    } else {
        els.premiumInput.classList.add('premium-negative');
    }
    els.salePriceInput.classList.toggle('sale-neutral', saleNeutral);
}

export function syncInlineQuoteFields(totalValue, { formatActive = false } = {}) {
    const pRaw = els.premiumInput.value.trim();
    const sRaw = els.salePriceInput.value.trim();
    els.salePriceInput.placeholder = totalValue.toFixed(2);

    if (state.quoteLastEdited === 'sale') {
        const sale = parseFloat(sRaw);
        if (sRaw !== '' && Number.isFinite(sale)) {
            const prem = sale - totalValue;
            if (document.activeElement !== els.premiumInput) els.premiumInput.value = prem.toFixed(2);
            if (formatActive) els.salePriceInput.value = sale.toFixed(2);
            state.valuation.pricing.askMode = 'price';
            state.valuation.pricing.askValue = String(sale);
            updateQuoteStyles(prem, false);
        } else {
            if (document.activeElement !== els.premiumInput) els.premiumInput.value = '';
            state.valuation.pricing.askValue = '';
            updateQuoteStyles(NaN, true);
        }
        return;
    }

    if (pRaw === '') {
        if (document.activeElement !== els.salePriceInput) els.salePriceInput.value = '';
        state.valuation.pricing.askValue = '';
        updateQuoteStyles(0, true);
        return;
    }

    const prem = parseFloat(pRaw);
    if (Number.isFinite(prem)) {
        const sale = totalValue + prem;
        if (document.activeElement !== els.salePriceInput) els.salePriceInput.value = sale.toFixed(2);
        if (formatActive) els.premiumInput.value = prem.toFixed(2);
        state.valuation.pricing.askMode = 'premium_amount';
        state.valuation.pricing.askValue = String(prem);
        updateQuoteStyles(prem, Math.abs(prem) < 0.005);
    } else {
        if (document.activeElement !== els.salePriceInput) els.salePriceInput.value = '';
        state.valuation.pricing.askValue = '';
        updateQuoteStyles(NaN, true);
    }
}

export function bindQuoteEvents(refreshValuation) {
    // Inline Quote Inputs (Bidirectional Premium <-> Sale Price)
    els.premiumInput.addEventListener('input', () => {
        state.quoteLastEdited = 'premium';
        refreshValuation();
        debouncedPersist();
    });
    els.premiumInput.addEventListener('blur', () => {
        syncInlineQuoteFields(results.portfolio?.totalValue || 0, { formatActive: true });
        persistState();
    });
    els.salePriceInput.addEventListener('input', () => {
        const v = parseFloat(els.salePriceInput.value);
        els.salePriceInput.classList.toggle('input-invalid', els.salePriceInput.value.trim() !== '' && (!Number.isFinite(v) || v < 0));
        state.quoteLastEdited = 'sale';
        refreshValuation();
        debouncedPersist();
    });
    els.salePriceInput.addEventListener('blur', () => {
        syncInlineQuoteFields(results.portfolio?.totalValue || 0, { formatActive: true });
        persistState();
    });
}
