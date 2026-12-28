import { CURRENCY_LIST } from '../core/constants.js';
import { getEffectiveRate } from '../core/money.js';
import { escapeXml } from '../cards/common.js';
import { state } from '../state/defaults.js';
import { els } from './elements.js';

let activeCurrencyMenu = null;

export function closeCurrencyMenu() {
    if (!activeCurrencyMenu) return;
    activeCurrencyMenu.trigger?.setAttribute('aria-expanded', 'false');
    activeCurrencyMenu = null;
    els.currencyMenu.classList.add('hidden');
}

export function openCurrencyMenu(triggerEl, selectedCode, onSelect) {
    if (activeCurrencyMenu && activeCurrencyMenu.trigger === triggerEl) {
        closeCurrencyMenu();
        return;
    }
    closeCurrencyMenu();
    activeCurrencyMenu = { trigger: triggerEl, onSelect };
    triggerEl.setAttribute('aria-expanded', 'true');

    els.currencyMenuGrid.innerHTML = CURRENCY_LIST.map((c) => {
        const selected = c.code === selectedCode;
        const rate = getEffectiveRate(c.code, state.ratesInfo.rates, state.valuation.customRates);
        const rateText = c.code === 'CNY' ? '1.00' : (rate < 0.1 ? rate.toFixed(4) : rate.toFixed(2));
        return `<button type="button" role="option" data-pick-currency="${c.code}" aria-selected="${selected ? 'true' : 'false'}" class="cur-option">
            <span class="flex items-center gap-2 min-w-0">
                <span class="cur-badge tabular-nums">${escapeXml(c.symbol)}</span>
                <span class="flex flex-col min-w-0 leading-tight">
                    <span class="text-xs font-bold text-slate-800 dark:text-zinc-100">${c.code}</span>
                    <span class="text-[10px] text-slate-400 dark:text-zinc-500 truncate">${c.name}</span>
                </span>
            </span>
            <span class="text-[10px] font-semibold tabular-nums text-slate-400 dark:text-zinc-500 shrink-0">${rateText}</span>
        </button>`;
    }).join('');

    els.currencyMenu.classList.remove('hidden');
    const rect = triggerEl.getBoundingClientRect();
    const menuRect = els.currencyMenu.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = rect.left + (rect.width - menuRect.width) / 2;
    left = Math.max(12, Math.min(vw - menuRect.width - 12, left));
    let top = rect.bottom + 8;
    if (top + menuRect.height > vh - 12 && rect.top - menuRect.height - 8 >= 12) {
        top = rect.top - menuRect.height - 8;
        els.currencyMenu.style.transformOrigin = 'bottom center';
    } else {
        els.currencyMenu.style.transformOrigin = 'top center';
    }
    els.currencyMenu.style.left = `${Math.round(left)}px`;
    els.currencyMenu.style.top = `${Math.round(top)}px`;
}

export function bindCurrencyEvents() {
    els.currencyMenuGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-pick-currency]');
        if (!btn || !activeCurrencyMenu) return;
        const code = btn.dataset.pickCurrency;
        const cb = activeCurrencyMenu.onSelect;
        closeCurrencyMenu();
        cb(code);
    });

    document.addEventListener('click', (e) => {
        if (!activeCurrencyMenu) return;
        if (els.currencyMenu.contains(e.target) || activeCurrencyMenu.trigger.contains(e.target)) return;
        closeCurrencyMenu();
    });

    window.addEventListener('resize', closeCurrencyMenu);
}
