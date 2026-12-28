import { CURRENCY_SYMBOLS } from '../core/constants.js';
import { addDaysISO } from '../core/date.js';
import { makeMachine, state, results } from '../state/defaults.js';
import { persistState, debouncedPersist } from '../state/storage.js';
import { els } from './elements.js';
import { CURRENCY_LABEL_MAP, syncDateDisplayEl, adjustSymbolPadding } from './controls.js';
import { showToast } from './clipboard.js';
import { openCurrencyMenu } from './currency.js';
import { renderMachinesList } from './machines.js';
import { renderMoreDrawerControls } from './options.js';
import { syncRateInputFromState } from './rates.js';
import { refreshValuation } from './results.js';

export function bindMachineEvents() {
    // Machines Container delegated events
    els.machinesContainer.addEventListener('input', (e) => {
        const t = e.target;
        const field = t.dataset.field;
        if (!field) return;
        const idx = Number(t.dataset.idx);
        const m = state.valuation.machines[idx];

        // A later valuation date must not turn already paid renewals back into the first purchase.
        if (field === 'tradeDate' || field === 'tradeTime') {
            state.valuation.machines.forEach((machine, i) => {
                const paid = results.portfolio?.allMachines[i]?.renewalCycles;
                if (!machine.hasDiffRenewal || !paid || paid <= Number(machine.prepaidRenewals || 0)) return;
                machine.prepaidRenewals = String(paid);
                const input = els.machinesContainer.querySelector(`[data-field="prepaidRenewals"][data-idx="${i}"]`);
                if (input) input.value = machine.prepaidRenewals;
            });
        }
        if (field === 'tradeDate') {
            state.valuation.tradeDate = t.value;
            els.machinesContainer.querySelectorAll('input[data-field="tradeDate"]').forEach((el) => {
                if (el !== t) el.value = t.value;
                syncDateDisplayEl(el);
            });
        } else if (field === 'tradeTime') {
            state.valuation.tradeTime = t.value || '00:00';
        } else if (m) {
            if (field === 'price') {
                const v = parseFloat(t.value);
                t.classList.toggle('input-invalid', t.value.trim() !== '' && (!Number.isFinite(v) || v < 0));
                m.price = t.value;
            } else if (field === 'renewPrice') {
                m.renewPrice = t.value;
            } else if (field === 'prepaidRenewals') {
                m.prepaidRenewals = t.validity.valid ? t.value : '';
                t.classList.toggle('input-invalid', !t.validity.valid);
            } else if (field === 'name') {
                m.name = t.value;
                if (idx === 0 && document.activeElement !== els.machineNameInput) {
                    els.machineNameInput.value = t.value;
                }
            } else if (field === 'dueDate') {
                m.dueDate = t.value;
                syncDateDisplayEl(t);
            } else if (field === 'dueTime') {
                m.dueTime = t.value || '00:00';
            } else if (field === 'remainingDays') {
                const days = Math.max(0, Math.min(36500, Math.round(Number(t.value) || 0)));
                m.dueDate = addDaysISO(state.valuation.tradeDate, days);
            }
        }
        refreshValuation();
        debouncedPersist();
    });

    els.machinesContainer.addEventListener('click', (e) => {
        const dateWrap = e.target.closest('.date-input-wrapper');
        if (dateWrap && (e.target.closest('.date-input-icon') || document.documentElement.classList.contains('is-firefox'))) {
            const input = dateWrap.querySelector('input[type="date"]');
            if (input) {
                try {
                    if (typeof input.showPicker === 'function') input.showPicker();
                    else input.focus();
                } catch { input.focus(); }
            }
            return;
        }

        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        const idx = Number(btn.dataset.idx);
        const m = state.valuation.machines[idx];

        if (action === 'open-currency-menu' && m) {
            openCurrencyMenu(btn, m.currency, (code) => {
                m.currency = code;
                const symEl = els.machinesContainer.querySelector(`[data-sym-idx="${idx}"]`);
                const displayEl = els.machinesContainer.querySelector(`[data-cur-display="${idx}"]`);
                const priceEl = els.machinesContainer.querySelector(`input[data-field="price"][data-idx="${idx}"]`);
                if (symEl) symEl.textContent = CURRENCY_SYMBOLS[m.currency] || m.currency;
                if (displayEl) displayEl.textContent = CURRENCY_LABEL_MAP[m.currency] || m.currency;
                adjustSymbolPadding(priceEl, symEl);
                syncRateInputFromState();
                refreshValuation();
                persistState();
            });
        } else if (action === 'set-cycle' && m) {
            m.cycle = Number(btn.dataset.days) || 365;
            const group = btn.closest('[data-cycle-group]');
            group?.querySelectorAll('.cycle-btn').forEach((b) => {
                b.setAttribute('aria-pressed', String(Number(b.dataset.days) === m.cycle));
            });
            if (idx === 0) els.customCycleInput.value = '';
            refreshValuation();
            persistState();
        } else if (action === 'toggle-days-mode' && m) {
            m.daysInputMode = !m.daysInputMode;
            renderMachinesList();
            refreshValuation();
        } else if (action === 'toggle-collapse' && m) {
            m.collapsed = !m.collapsed;
            renderMachinesList();
        } else if (action === 'duplicate-machine' && m && state.valuation.machines.length < 20) {
            state.valuation.machines.splice(idx + 1, 0, makeMachine({ ...m, id: undefined, hw: { ...m.hw }, tags: [...(m.tags || [])], collapsed: false }));
            renderMachinesList();
            renderMoreDrawerControls();
            refreshValuation();
            persistState();
        } else if (action === 'remove-machine' && state.valuation.machines.length > 1) {
            state.valuation.machines.splice(idx, 1);
            renderMachinesList();
            renderMoreDrawerControls();
            syncRateInputFromState();
            refreshValuation();
            persistState();
        }
    });

    els.addMachineBottomBtn.addEventListener('click', () => {
        if (state.valuation.machines.length >= 20) return showToast('最多支持 20 台');
        state.valuation.machines.push(makeMachine());
        renderMachinesList();
        renderMoreDrawerControls();
        refreshValuation();
        persistState();
    });
}
