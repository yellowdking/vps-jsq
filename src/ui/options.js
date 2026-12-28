import { ROUTE_TAG_PRESETS } from '../core/constants.js';
import { escapeXml } from '../cards/common.js';
import { makeMachine, state } from '../state/defaults.js';
import { persistState, debouncedPersist } from '../state/storage.js';
import { els } from './elements.js';
import { MAIN_CYCLES, CURRENCY_LABEL_MAP } from './controls.js';
import { showToast } from './clipboard.js';
import { openCurrencyMenu } from './currency.js';
import { renderMachinesList } from './machines.js';
import { refreshValuation } from './results.js';

const PAYER_LABELS = { buyer: '买家付', seller: '卖家付', split: '平摊' };
const PAYER_ORDER = ['buyer', 'seller', 'split'];

export function renderMoreDrawerControls() {
    const v = state.valuation;
    const m0 = v.machines[0] || makeMachine();
    els.moreOptionsDrawer.setAttribute('data-open', state.moreOpen ? 'true' : 'false');
    els.moreOptionsBtn.setAttribute('aria-expanded', String(state.moreOpen));
    els.moreChevron.classList.toggle('rotate-180', state.moreOpen);

    const hasAdvancedActive = Boolean(
        v.machines.length > 1 ||
        m0.name || m0.tags?.length || Object.values(m0.hw || {}).some(Boolean) ||
        m0.hasDiffRenewal || v.useExactTime || v.pricing.floorInteger ||
        v.settleCurrency !== 'CNY' || v.fees.credit || v.fees.pushFee || v.fees.escrowPct
    );
    els.moreActiveDot.classList.toggle('hidden', !hasAdvancedActive);

    const styleToggle = (btn, active) => {
        btn.setAttribute('aria-pressed', String(active));
        btn.classList.toggle('border-amber-500', active);
        btn.classList.toggle('text-amber-600', active);
        btn.classList.toggle('dark:text-amber-400', active);
        btn.classList.toggle('bg-amber-500/10', active);
    };

    styleToggle(els.toggleSpecPanelBtn, state.specOpen);
    styleToggle(els.toggleDiffRenewBtn, Boolean(m0.hasDiffRenewal));
    styleToggle(els.toggleFeesPanelBtn, state.feesOpen);
    styleToggle(els.toggleExactTimeBtn, Boolean(v.useExactTime));
    styleToggle(els.toggleFloorBtn, Boolean(v.pricing.floorInteger));

    els.specSubPanel.classList.toggle('hidden', !state.specOpen);
    els.feesSubPanel.classList.toggle('hidden', !state.feesOpen);

    els.settleCurrencyDisplay.textContent = CURRENCY_LABEL_MAP[v.settleCurrency] || v.settleCurrency;
    const isPreset = MAIN_CYCLES.some((c) => c.days === Number(m0.cycle));
    if (document.activeElement !== els.customCycleInput) {
        els.customCycleInput.value = isPreset ? '' : String(m0.cycle);
    }

    if (document.activeElement !== els.machineNameInput) els.machineNameInput.value = m0.name || '';
    if (document.activeElement !== els.hwCpuInput) els.hwCpuInput.value = m0.hw?.cpu || '';
    if (document.activeElement !== els.hwMemInput) els.hwMemInput.value = m0.hw?.mem || '';
    if (document.activeElement !== els.hwDiskInput) els.hwDiskInput.value = m0.hw?.disk || '';
    if (document.activeElement !== els.hwTrafficInput) els.hwTrafficInput.value = m0.hw?.traffic || '';
    if (document.activeElement !== els.hwBwInput) els.hwBwInput.value = m0.hw?.bw || '';

    els.routeTagsBox.innerHTML = ROUTE_TAG_PRESETS.map((tag) => {
        const active = (m0.tags || []).includes(tag);
        return `<button type="button" data-route-tag="${escapeXml(tag)}"
                        class="h-6 px-2.5 rounded-full text-[11px] font-medium border transition-colors ${active
                            ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold'
                            : 'border-slate-300/60 dark:border-white/10 text-slate-500 dark:text-zinc-400 hover:border-amber-500'}">${escapeXml(tag)}</button>`;
    }).join('');

    if (document.activeElement !== els.creditInput) els.creditInput.value = v.fees.credit || '';
    els.creditCurrencyDisplay.textContent = v.fees.creditCurrency || 'USD';
    if (document.activeElement !== els.pushFeeInput) els.pushFeeInput.value = v.fees.pushFee || '';
    els.pushCurrencyDisplay.textContent = v.fees.pushCurrency || 'USD';
    els.pushPayerBtn.textContent = PAYER_LABELS[v.fees.pushPayer] || '买家付';
    if (document.activeElement !== els.escrowPctInput) els.escrowPctInput.value = v.fees.escrowPct || '';
    els.escrowPayerBtn.textContent = PAYER_LABELS[v.fees.escrowPayer] || '买家付';
}

export function bindOptionsEvents() {
    // More drawer toggles
    els.moreOptionsBtn.addEventListener('click', () => {
        state.moreOpen = !state.moreOpen;
        renderMoreDrawerControls();
    });

    els.toggleMultiBtn.addEventListener('click', () => {
        if (state.valuation.machines.length >= 20) return showToast('最多支持 20 台');
        state.valuation.machines.push(makeMachine());
        renderMachinesList();
        renderMoreDrawerControls();
        refreshValuation();
        persistState();
    });

    els.toggleSpecPanelBtn.addEventListener('click', () => {
        state.specOpen = !state.specOpen;
        renderMoreDrawerControls();
    });

    els.toggleDiffRenewBtn.addEventListener('click', () => {
        const m0 = state.valuation.machines[0];
        if (!m0) return;
        m0.hasDiffRenewal = !m0.hasDiffRenewal;
        if (!m0.hasDiffRenewal) m0.prepaidRenewals = 0;
        renderMachinesList();
        renderMoreDrawerControls();
        refreshValuation();
        persistState();
    });

    els.toggleFeesPanelBtn.addEventListener('click', () => {
        state.feesOpen = !state.feesOpen;
        renderMoreDrawerControls();
    });

    els.toggleExactTimeBtn.addEventListener('click', () => {
        state.valuation.useExactTime = !state.valuation.useExactTime;
        renderMachinesList();
        renderMoreDrawerControls();
        refreshValuation();
        persistState();
    });

    els.toggleFloorBtn.addEventListener('click', () => {
        state.valuation.pricing.floorInteger = !state.valuation.pricing.floorInteger;
        renderMoreDrawerControls();
        refreshValuation();
        persistState();
    });

    els.settleCurrencyBtn.addEventListener('click', () => {
        openCurrencyMenu(els.settleCurrencyBtn, state.valuation.settleCurrency, (code) => {
            state.valuation.settleCurrency = code;
            renderMoreDrawerControls();
            refreshValuation();
            persistState();
        });
    });

    els.customCycleInput.addEventListener('input', () => {
        const days = Math.round(Number(els.customCycleInput.value));
        const m0 = state.valuation.machines[0];
        if (!m0) return;
        if (days >= 1 && days <= 3650) {
            if (m0.cycle !== days) m0.prepaidRenewals = 0;
            m0.cycle = days;
            els.machinesContainer.querySelectorAll('[data-cycle-group="0"] .cycle-btn').forEach((b) => {
                b.setAttribute('aria-pressed', String(Number(b.dataset.days) === days));
            });
            refreshValuation();
            debouncedPersist();
        }
    });

    // Spec sub-panel inputs
    els.machineNameInput.addEventListener('input', () => {
        if (state.valuation.machines[0]) state.valuation.machines[0].name = els.machineNameInput.value;
        renderMoreDrawerControls();
        refreshValuation();
        debouncedPersist();
    });

    [
        [els.hwCpuInput, 'cpu'],
        [els.hwMemInput, 'mem'],
        [els.hwDiskInput, 'disk'],
        [els.hwTrafficInput, 'traffic'],
        [els.hwBwInput, 'bw']
    ].forEach(([el, key]) => {
        el.addEventListener('input', () => {
            if (state.valuation.machines[0]) state.valuation.machines[0].hw[key] = el.value;
            refreshValuation();
            debouncedPersist();
        });
    });

    els.routeTagsBox.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-route-tag]');
        if (!btn || !state.valuation.machines[0]) return;
        const tag = btn.dataset.routeTag;
        const tags = state.valuation.machines[0].tags || [];
        const i = tags.indexOf(tag);
        if (i >= 0) tags.splice(i, 1);
        else if (tags.length < 6) tags.push(tag);
        state.valuation.machines[0].tags = tags;
        renderMoreDrawerControls();
        refreshValuation();
        persistState();
    });
}

export function bindFeesEvents() {
    // Fees sub-panel inputs
    els.creditInput.addEventListener('input', () => {
        state.valuation.fees.credit = els.creditInput.value;
        refreshValuation();
        debouncedPersist();
    });
    els.creditCurrencyBtn.addEventListener('click', () => {
        openCurrencyMenu(els.creditCurrencyBtn, state.valuation.fees.creditCurrency || 'USD', (code) => {
            state.valuation.fees.creditCurrency = code;
            renderMoreDrawerControls();
            refreshValuation();
            persistState();
        });
    });
    els.pushFeeInput.addEventListener('input', () => {
        state.valuation.fees.pushFee = els.pushFeeInput.value;
        refreshValuation();
        debouncedPersist();
    });
    els.pushCurrencyBtn.addEventListener('click', () => {
        openCurrencyMenu(els.pushCurrencyBtn, state.valuation.fees.pushCurrency || 'USD', (code) => {
            state.valuation.fees.pushCurrency = code;
            renderMoreDrawerControls();
            refreshValuation();
            persistState();
        });
    });
    els.pushPayerBtn.addEventListener('click', () => {
        const cur = state.valuation.fees.pushPayer || 'buyer';
        state.valuation.fees.pushPayer = PAYER_ORDER[(PAYER_ORDER.indexOf(cur) + 1) % PAYER_ORDER.length];
        renderMoreDrawerControls();
        refreshValuation();
        persistState();
    });
    els.escrowPctInput.addEventListener('input', () => {
        state.valuation.fees.escrowPct = els.escrowPctInput.value;
        refreshValuation();
        debouncedPersist();
    });
    els.escrowPayerBtn.addEventListener('click', () => {
        const cur = state.valuation.fees.escrowPayer || 'buyer';
        state.valuation.fees.escrowPayer = PAYER_ORDER[(PAYER_ORDER.indexOf(cur) + 1) % PAYER_ORDER.length];
        renderMoreDrawerControls();
        refreshValuation();
        persistState();
    });
}
