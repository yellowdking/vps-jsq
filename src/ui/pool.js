import { CURRENCY_SYMBOLS } from '../core/constants.js';
import { buildPoolText } from '../share/text.js';
import { escapeXml } from '../cards/common.js';
import { state, results } from '../state/defaults.js';
import { persistState, debouncedPersist } from '../state/storage.js';
import { els } from './elements.js';
import {
    MAIN_CYCLES,
    CURRENCY_LABEL_MAP,
    syncDateDisplayEl,
    adjustSymbolPadding
} from './controls.js';
import { copyText, flashButtonCopied } from './clipboard.js';
import { openCurrencyMenu } from './currency.js';
import { openImageModal } from './modal.js';
import { refreshPool } from './results.js';
import { getCycleTheme } from '../cycles.js';

export function renderSplitForm() {
    const s = state.split;
    const isRem = s.benchmark === 'remaining';
    els.splitBenchRenewBtn.setAttribute('aria-selected', String(!isRem));
    els.splitBenchRemBtn.setAttribute('aria-selected', String(isRem));
    els.splitSettleDisplay.textContent = `结算 ${s.settleCurrency}`;
    if (els.splitCurrencyDisplay) els.splitCurrencyDisplay.textContent = CURRENCY_LABEL_MAP[s.currency] || s.currency;
    els.splitCurrencySymbol.textContent = CURRENCY_SYMBOLS[s.currency] || s.currency;
    adjustSymbolPadding(els.splitPriceInput, els.splitCurrencySymbol);
    if (document.activeElement !== els.splitPriceInput) els.splitPriceInput.value = s.price || '';

    els.splitCycleGrid.innerHTML = MAIN_CYCLES.map((opt) => {
        const theme = getCycleTheme(opt.days);
        const active = Number(s.cycle) === opt.days;
        return `<button type="button" data-split-cycle="${opt.days}" aria-pressed="${active ? 'true' : 'false'}" class="cycle-btn" style="--cycle-light:${theme.light};--cycle-dark:${theme.dark}">${opt.label}</button>`;
    }).join('');

    els.splitDatesRow.classList.toggle('hidden', !isRem);
    els.splitDueDate.value = s.dueDate;
    els.splitTradeDate.value = s.tradeDate;
    syncDateDisplayEl(els.splitDueDate);
    syncDateDisplayEl(els.splitTradeDate);

    const isWeighted = s.method === 'weighted';
    els.splitEqualModeBtn.setAttribute('aria-selected', String(!isWeighted));
    els.splitWeightedModeBtn.setAttribute('aria-selected', String(isWeighted));
    els.splitEqualControls.classList.toggle('hidden', isWeighted);
    els.splitWeightedBox.classList.toggle('hidden', !isWeighted);
    if (document.activeElement !== els.splitCountInput) els.splitCountInput.value = String(s.memberCount || 4);

    if (isWeighted) {
        els.splitMembersList.innerHTML = (s.members || []).map((mem, idx) => `
            <div class="flex items-center gap-1.5">
                <input type="text" data-member-field="name" data-midx="${idx}" value="${escapeXml(mem.name)}" maxlength="20" placeholder="成员"
                       class="glass-input w-24 h-8 px-2 text-xs">
                <input type="number" data-member-field="weight" data-midx="${idx}" value="${escapeXml(String(mem.weight))}" min="0" step="0.1" placeholder="份额"
                       class="glass-input flex-1 min-w-0 h-8 px-2 text-xs">
                <input type="number" data-member-field="days" data-midx="${idx}" value="${escapeXml(String(mem.days ?? s.cycle))}" min="0" max="3650" placeholder="天"
                       class="glass-input w-16 h-8 px-2 text-xs">
                <button type="button" data-remove-member="${idx}" class="glass-input w-8 h-8 text-slate-400 hover:text-rose-500 shrink-0">×</button>
            </div>`).join('');
    }
}

export function bindPoolEvents() {
    // Split View Events
    els.splitBenchRenewBtn.addEventListener('click', () => {
        state.split.benchmark = 'renew';
        renderSplitForm();
        refreshPool();
        persistState();
    });
    els.splitBenchRemBtn.addEventListener('click', () => {
        state.split.benchmark = 'remaining';
        renderSplitForm();
        refreshPool();
        persistState();
    });
    els.splitSettleBtn.addEventListener('click', () => {
        openCurrencyMenu(els.splitSettleBtn, state.split.settleCurrency, (code) => {
            state.split.settleCurrency = code;
            renderSplitForm();
            refreshPool();
            persistState();
        });
    });
    els.splitCurrencyBtn.addEventListener('click', () => {
        openCurrencyMenu(els.splitCurrencyBtn, state.split.currency, (code) => {
            state.split.currency = code;
            if (els.splitCurrencyDisplay) els.splitCurrencyDisplay.textContent = CURRENCY_LABEL_MAP[code] || code;
            els.splitCurrencySymbol.textContent = CURRENCY_SYMBOLS[code] || code;
            adjustSymbolPadding(els.splitPriceInput, els.splitCurrencySymbol);
            refreshPool();
            persistState();
        });
    });
    els.splitPriceInput.addEventListener('input', () => {
        state.split.price = els.splitPriceInput.value;
        refreshPool();
        debouncedPersist();
    });
    els.splitCycleGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-split-cycle]');
        if (!btn) return;
        state.split.cycle = Number(btn.dataset.splitCycle) || 30;
        renderSplitForm();
        refreshPool();
        persistState();
    });
    [els.splitDueDate, els.splitTradeDate].forEach((el) => {
        el.addEventListener('input', () => {
            if (el === els.splitDueDate) state.split.dueDate = el.value;
            else state.split.tradeDate = el.value;
            syncDateDisplayEl(el);
            refreshPool();
            debouncedPersist();
        });
    });
    els.splitEqualModeBtn.addEventListener('click', () => {
        state.split.method = 'equal';
        renderSplitForm();
        refreshPool();
        persistState();
    });
    els.splitWeightedModeBtn.addEventListener('click', () => {
        state.split.method = 'weighted';
        renderSplitForm();
        refreshPool();
        persistState();
    });
    els.splitMinusBtn.addEventListener('click', () => {
        state.split.memberCount = Math.max(1, (Number(state.split.memberCount) || 4) - 1);
        els.splitCountInput.value = String(state.split.memberCount);
        refreshPool();
        persistState();
    });
    els.splitPlusBtn.addEventListener('click', () => {
        state.split.memberCount = Math.min(50, (Number(state.split.memberCount) || 4) + 1);
        els.splitCountInput.value = String(state.split.memberCount);
        refreshPool();
        persistState();
    });
    els.splitCountInput.addEventListener('input', () => {
        state.split.memberCount = Math.min(50, Math.max(1, Math.round(Number(els.splitCountInput.value) || 1)));
        refreshPool();
        debouncedPersist();
    });
    els.addSplitMemberBtn.addEventListener('click', () => {
        if (state.split.members.length >= 50) return;
        state.split.members.push({
            id: `u_${Date.now()}`,
            name: `成员 ${state.split.members.length + 1}`,
            weight: 1,
            days: state.split.cycle
        });
        renderSplitForm();
        refreshPool();
        persistState();
    });
    els.splitMembersList.addEventListener('input', (e) => {
        const t = e.target;
        const field = t.dataset.memberField;
        const idx = Number(t.dataset.midx);
        const mem = state.split.members[idx];
        if (!field || !mem) return;
        mem[field] = field === 'name' ? t.value : Number(t.value);
        refreshPool();
        debouncedPersist();
    });
    els.splitMembersList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove-member]');
        if (!btn || state.split.members.length <= 1) return;
        state.split.members.splice(Number(btn.dataset.removeMember), 1);
        renderSplitForm();
        refreshPool();
        persistState();
    });
    els.copyPoolBtn.addEventListener('click', () => {
        copyText(buildPoolText(results.pool), () => flashButtonCopied(els.copyPoolBtn, '复制账单'));
    });
    els.openPoolCardBtn.addEventListener('click', openImageModal);
}
