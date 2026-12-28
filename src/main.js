import './style.css';
import { makeDefaultValuationState, state } from './state/defaults.js';
import { loadState, persistState } from './state/storage.js';
import { els } from './ui/elements.js';
import { showToast, bindCopyEvents } from './ui/clipboard.js';
import { closeCurrencyMenu, bindCurrencyEvents } from './ui/currency.js';
import { renderMachinesList } from './ui/machines.js';
import { renderMoreDrawerControls, bindOptionsEvents, bindFeesEvents } from './ui/options.js';
import { bindMachineEvents } from './ui/machine-events.js';
import { renderSplitForm, bindPoolEvents } from './ui/pool.js';
import { hydrateQuoteInputsFromState, bindQuoteEvents } from './ui/quote.js';
import { initRates, syncRateInputFromState, bindRateEvents } from './ui/rates.js';
import { closeImageModal, bindShareEvents, bindExportEvents } from './ui/modal.js';
import { refreshValuation, refreshResults } from './ui/results.js';

if (typeof navigator !== 'undefined' && /firefox/i.test(navigator.userAgent)) {
    document.documentElement.classList.add('is-firefox');
}

window.addEventListener('DOMContentLoaded', () => {
    loadState();
    hydrateQuoteInputsFromState();
    renderAll();
    bindPageEvents();
    bindMachineEvents();
    bindCurrencyEvents();
    bindRateEvents();
    bindOptionsEvents();
    bindFeesEvents();
    bindCopyEvents();
    bindQuoteEvents(refreshValuation);
    bindPoolEvents();
    bindShareEvents();
    bindExportEvents();
    initRates();
});

function selectTab(tab) {
    state.activeTab = tab === 'split' ? 'split' : 'valuation';
    const isVal = state.activeTab === 'valuation';
    els.tabValuationBtn.setAttribute('aria-selected', String(isVal));
    els.tabSplitBtn.setAttribute('aria-selected', String(!isVal));
    els.valuationView.classList.toggle('hidden', !isVal);
    els.splitView.classList.toggle('hidden', isVal);
}

function switchTab(tab) {
    selectTab(tab);
    refreshResults();
}

function renderAll() {
    selectTab(state.activeTab);
    renderMachinesList();
    renderMoreDrawerControls();
    renderSplitForm();
    syncRateInputFromState();
    refreshResults();
}

function bindPageEvents() {
    // Theme & Tab
    els.themeToggle.addEventListener('click', () => {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });

    els.tabValuationBtn.addEventListener('click', () => switchTab('valuation'));
    els.tabSplitBtn.addEventListener('click', () => switchTab('split'));

    els.resetBtn.addEventListener('click', () => {
        state.valuation = makeDefaultValuationState();
        state.specOpen = false;
        state.feesOpen = false;
        state.quoteLastEdited = 'premium';
        els.premiumInput.value = '';
        els.salePriceInput.value = '';
        renderAll();
        persistState();
        showToast('已重置');
    });

    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        closeCurrencyMenu();
        if (state.modal.open) closeImageModal();
    });
}
