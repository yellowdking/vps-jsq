import { CURRENCY_SYMBOLS } from '../core/constants.js';
import { parseDateUTC, formatDateDisplay } from '../core/date.js';
import { roundCents, convertCurrency } from '../core/money.js';
import { escapeXml } from '../cards/common.js';
import { state } from '../state/defaults.js';
import { els } from './elements.js';
import { MAIN_CYCLES, CURRENCY_LABEL_MAP, adjustSymbolPadding } from './controls.js';
import { getCycleTheme } from '../cycles.js';

function renderCycleButtonsHtml(selectedDays, idx) {
    return MAIN_CYCLES.map((opt) => {
        const theme = getCycleTheme(opt.days);
        const active = Number(selectedDays) === opt.days;
        return `<button type="button" data-action="set-cycle" data-idx="${idx}" data-days="${opt.days}" aria-pressed="${active ? 'true' : 'false'}" class="cycle-btn" style="--cycle-light:${theme.light};--cycle-dark:${theme.dark}">${opt.label}</button>`;
    }).join('');
}

export function renderMachinesList() {
    const machines = state.valuation.machines;
    const isMulti = machines.length >= 2;
    const settleCode = state.valuation.settleCurrency;
    const settleSym = CURRENCY_SYMBOLS[settleCode] || settleCode;
    els.addMachineBottomBtn.classList.toggle('hidden', !isMulti);

    els.machinesContainer.innerHTML = machines.map((m, index) => {
        const sym = CURRENCY_SYMBOLS[m.currency] || m.currency;
        const customMap = { ...state.valuation.customRates, ...(m.rate ? { [m.currency]: m.rate } : {}) };
        const previewVal = roundCents(convertCurrency(Number(m.price) || 0, m.currency, settleCode, state.ratesInfo.rates, customMap));
        const previewText = settleCode === 'CNY' ? `≈${previewVal.toFixed(2)}元` : `≈${settleSym}${previewVal.toFixed(2)}`;

        const dueUtc = parseDateUTC(m.dueDate);
        const tradeUtc = parseDateUTC(state.valuation.tradeDate);
        const currentDiffDays = dueUtc !== null && tradeUtc !== null
            ? Math.max(0, Math.round((dueUtc - tradeUtc) / 86_400_000))
            : 0;

        const multiHeader = isMulti ? `
            <div class="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-200/70 dark:border-white/10">
                <button type="button" data-action="toggle-collapse" data-idx="${index}" class="min-w-0 flex-1 flex items-center gap-2 text-left">
                    <svg class="w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${m.collapsed ? '-rotate-90' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                    <span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-bold shrink-0">#${String(index + 1).padStart(2, '0')}</span>
                    <span class="text-xs text-slate-600 dark:text-zinc-300 truncate">${escapeXml(m.name || `服务器 ${index + 1}`)} · ${escapeXml(sym)}${escapeXml(m.price || '0')} · ${currentDiffDays}天</span>
                </button>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" data-action="duplicate-machine" data-idx="${index}" class="text-[11px] text-slate-500 dark:text-zinc-400 hover:text-amber-500">复制</button>
                    <button type="button" data-action="remove-machine" data-idx="${index}" class="text-[11px] text-slate-500 dark:text-zinc-400 hover:text-rose-500">删除</button>
                </div>
            </div>` : '';

        const body = m.collapsed ? '' : `
            <div class="space-y-3 md:space-y-5">
                ${isMulti ? `
                <input type="text" data-field="name" data-idx="${index}" list="vendorPresetList" value="${escapeXml(m.name)}" maxlength="32" placeholder="机器名称（可选）"
                       class="glass-input w-full h-8 px-2.5 text-xs font-medium">` : ''}

                <div class="flex flex-row gap-3 md:gap-6">
                    <div class="w-1/2 group">
                        <div class="flex justify-between items-end mb-1 md:mb-2 h-4">
                            <label class="text-[10px] md:text-xs text-slate-500 dark:text-zinc-500 uppercase font-bold group-focus-within:text-amber-500 leading-none transition-colors flex items-center gap-1">
                                <svg class="field-icon icon-renewal w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M17.9,2.6c-1-1.1-2.7-1.6-5-1.6H6.3C5.8,1,5.4,1.3,5.4,1.8L2.6,19c-0.1,0.3,0.2,0.7,0.6,0.7h4.1l1-6.3c0.1-0.5,0.5-0.8,0.9-0.8h1.9c3.8,0,6.7-1.5,7.6-6c0-0.1,0.1-0.3,0.1-0.4C19,4.7,18.8,3.6,17.9,2.6 M19.7,7.2c0,0.1-0.1,0.2-0.1,0.4c-0.9,4.4-3.8,6-7.6,6h-1.9c-0.5,0-0.8,0.3-0.9,0.8l-1,6.3l-0.3,1.8c0,0.3,0.2,0.6,0.5,0.6h3.4c0.4,0,0.7-0.3,0.8-0.7l0.6-4.3c0.1-0.4,0.4-0.7,0.8-0.7h0.6c3.3,0,5.9-1.3,6.7-5.2c0.3-1.6,0.2-3-0.7-3.9C20.3,7.7,20,7.4,19.7,7.2"/>
                                </svg>
                                ${m.hasDiffRenewal ? '首购' : '续费'}
                            </label>
                            <span data-preview-idx="${index}" class="text-[10px] md:text-xs text-slate-400 dark:text-zinc-500 font-bold leading-none whitespace-nowrap mr-0.5 tabular-nums">${escapeXml(previewText)}</span>
                        </div>
                        <div class="relative">
                            <span data-sym-idx="${index}" class="symbol-display absolute left-3 md:left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 font-medium text-base md:text-lg z-10 pointer-events-none">${escapeXml(sym)}</span>
                            <input type="number" data-field="price" data-idx="${index}" value="${escapeXml(m.price)}" step="0.01" min="0" inputmode="decimal" placeholder="0.00"
                                   class="glass-input w-full h-10 md:h-12 pl-8 md:pl-10 pr-2.5 md:pr-4 text-base md:text-xl font-medium">
                        </div>
                    </div>

                    <div class="w-1/2 group">
                        <div class="flex justify-between items-end mb-1 md:mb-2 h-4">
                            <label class="text-[10px] md:text-xs text-slate-500 dark:text-zinc-500 uppercase font-bold group-focus-within:text-amber-500 leading-none transition-colors flex items-center gap-1">
                                <svg class="field-icon icon-currency w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path fill-rule="evenodd" clip-rule="evenodd" d="M1.5 12C1.5 6.20101 6.20101 1.5 12 1.5C17.799 1.5 22.5 6.20101 22.5 12C22.5 17.799 17.799 22.5 12 22.5C6.20101 22.5 1.5 17.799 1.5 12ZM9.75 9.75C9.75 9.39934 9.93156 9.04321 10.3279 8.74936C10.7277 8.45299 11.3164 8.25 12 8.25C12.6836 8.25 13.2723 8.45299 13.6721 8.74936C14.0684 9.04321 14.25 9.39934 14.25 9.75C14.25 10.1642 14.5858 10.5 15 10.5C15.4142 10.5 15.75 10.1642 15.75 9.75C15.75 8.82566 15.2566 8.05679 14.5654 7.54439C14.059 7.16898 13.4315 6.91574 12.75 6.80828V6C12.75 5.58579 12.4142 5.25 12 5.25C11.5858 5.25 11.25 5.58579 11.25 6V6.80828C10.5685 6.91574 9.94095 7.16898 9.43458 7.54439C8.74344 8.05679 8.25 8.82566 8.25 9.75C8.25 10.6743 8.74344 11.4432 9.43458 11.9556C10.1223 12.4655 11.0336 12.75 12 12.75C12.6836 12.75 13.2723 12.953 13.6721 13.2494C14.0684 13.5432 14.25 13.8993 14.25 14.25C14.25 14.6007 14.0684 14.9568 13.6721 15.2506C13.2723 15.547 12.6836 15.75 12 15.75C11.3164 15.75 10.7277 15.547 10.3279 15.2506C9.93156 14.9568 9.75 14.6007 9.75 14.25C9.75 13.8358 9.41421 13.5 9 13.5C8.58579 13.5 8.25 13.8358 8.25 14.25C8.25 15.1743 8.74344 15.9432 9.43458 16.4556C9.94095 16.831 10.5685 17.0843 11.25 17.1917V18C11.25 18.4142 11.5858 18.75 12 18.75C12.4142 18.75 12.75 18.4142 12.75 18V17.1917C13.4315 17.0843 14.059 16.831 14.5654 16.4556C15.2566 15.9432 15.75 15.1743 15.75 14.25C15.75 13.3257 15.2566 12.5568 14.5654 12.0444C13.8777 11.5345 12.9664 11.25 12 11.25C11.3164 11.25 10.7277 11.047 10.3279 10.7506C9.93156 10.4568 9.75 10.1007 9.75 9.75Z"/>
                                </svg>
                                币种
                            </label>
                        </div>
                        <button type="button" data-action="open-currency-menu" data-idx="${index}" aria-haspopup="listbox" aria-expanded="false"
                                class="glass-input w-full h-10 md:h-12 pl-3.5 md:pl-4 pr-3 text-sm md:text-base font-medium flex items-center justify-between cursor-pointer">
                            <span data-cur-display="${index}" class="truncate">${escapeXml(CURRENCY_LABEL_MAP[m.currency] || m.currency)}</span>
                            <svg class="cur-trigger-chevron w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                        </button>
                    </div>
                </div>

                ${m.hasDiffRenewal ? `
                <div class="flex items-center gap-3">
                    <span class="text-[11px] font-bold text-slate-500 dark:text-zinc-400 shrink-0">续费价格</span>
                    <div class="relative flex-1 min-w-0">
                        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 dark:text-zinc-500 pointer-events-none">${escapeXml(sym)}</span>
                        <input type="number" data-field="renewPrice" data-idx="${index}" value="${escapeXml(m.renewPrice)}" min="0" step="0.01" inputmode="decimal" placeholder="0.00"
                               class="glass-input w-full h-9 pl-8 pr-3 text-sm font-medium">
                    </div>
                    <label class="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400 shrink-0" title="到期日前已付款的续费周期数，留空按剩余时间推算">
                        已续期数
                        <input type="number" data-field="prepaidRenewals" data-idx="${index}" value="${escapeXml(String(m.prepaidRenewals ?? ''))}" min="0" step="1" inputmode="numeric" placeholder="自动"
                               class="glass-input w-16 h-9 px-2 text-xs font-medium">
                    </label>
                </div>` : ''}

                <div>
                    <div class="text-[10px] md:text-xs text-slate-500 dark:text-zinc-500 uppercase font-bold mb-1.5 md:mb-2 flex items-center gap-1">
                        <svg class="field-icon icon-cycle w-3.5 h-3.5 shrink-0" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">
                            <path d="M32,0C14.328,0,0,14.328,0,32s14.328,32,32,32s32-14.328,32-32S49.672,0,32,0z M42.844,42.844c-1.566,1.566-4.168,1.488-5.734-0.078l-7.934-7.934c-0.371-0.367-0.664-0.812-0.867-1.305C28.105,33.039,28,32.523,28,32V16c0-2.211,1.789-4,4-4s4,1.789,4,4v14.344l6.859,6.859C44.426,38.77,44.406,41.281,42.844,42.844z"/>
                        </svg>
                        付款周期
                    </div>
                    <div class="grid grid-cols-3 sm:grid-cols-6 gap-1.5 md:gap-3" data-cycle-group="${index}">
                        ${renderCycleButtonsHtml(m.cycle, index)}
                    </div>
                </div>

                <div class="flex flex-row gap-3 md:gap-6">
                    <div class="w-1/2 min-w-0 group">
                        <div class="flex items-center justify-between mb-1 md:mb-2">
                            <label class="text-[10px] md:text-xs text-slate-500 dark:text-zinc-500 uppercase font-bold flex items-center gap-1 group-focus-within:text-amber-500 transition-colors">
                                <svg class="field-icon icon-due-date w-3.5 h-3.5 shrink-0" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">
                                    <path d="M60,4H48c0-2.211-1.789-4-4-4s-4,1.789-4,4H24c0-2.211-1.789-4-4-4s-4,1.789-4,4H4C1.789,4,0,5.789,0,8v52c0,2.211,1.789,4,4,4h56c2.211,0,4-1.789,4-4V8C64,5.789,62.211,4,60,4z M8,12h8c0,2.211,1.789,4,4,4s4-1.789,4-4h16c0,2.211,1.789,4,4,4s4-1.789,4-4h8v8H8V12z"/>
                                </svg>
                                ${m.daysInputMode ? '剩余天数' : '到期日期'}
                            </label>
                            <button type="button" data-action="toggle-days-mode" data-idx="${index}"
                                    class="text-[10px] text-slate-400 dark:text-zinc-500 hover:text-amber-500 transition-colors">
                                ${m.daysInputMode ? '⇄日期' : '⇄天数'}
                            </button>
                        </div>

                        ${m.daysInputMode ? `
                        <div class="relative">
                            <input type="number" data-field="remainingDays" data-idx="${index}" value="${currentDiffDays}" min="0" max="36500" inputmode="numeric"
                                   class="glass-input w-full h-10 md:h-12 pl-3 md:pl-4 pr-8 text-xs md:text-sm font-medium">
                            <span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">天</span>
                        </div>` : `
                        <div class="relative date-input-wrapper">
                            <input type="date" data-field="dueDate" data-idx="${index}" value="${escapeXml(m.dueDate)}"
                                   class="date-native-input glass-input w-full h-10 md:h-12 pl-3 md:pl-4 pr-8 md:pr-10 text-xs md:text-sm font-medium">
                            <span class="date-display-value text-xs md:text-sm font-medium" aria-hidden="true">${formatDateDisplay(m.dueDate)}</span>
                            <span class="date-input-icon absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-500 dark:text-zinc-500 cursor-pointer" style="opacity:.85" aria-hidden="true">
                                <svg class="h-[15px] w-[15px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 2v4m8-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>
                            </span>
                        </div>`}

                        ${state.valuation.useExactTime ? `
                        <input type="time" data-field="dueTime" data-idx="${index}" value="${escapeXml(m.dueTime || '00:00')}"
                               class="glass-input mt-1.5 w-full h-8 px-2.5 text-xs">` : ''}
                    </div>

                    <div class="w-1/2 min-w-0 group">
                        <label class="text-[10px] md:text-xs text-slate-500 dark:text-zinc-500 uppercase font-bold mb-1 md:mb-2 flex items-center gap-1 group-focus-within:text-amber-500 transition-colors">
                            <svg class="field-icon icon-trade-date w-3.5 h-3.5 shrink-0" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">
                                <path d="M62.828,29.172l-28-28C34.078,0.422,33.062,0,32,0H4C1.789,0,0,1.789,0,4v28c0,1.062,0.422,2.078,1.172,2.828l28,28C29.953,63.609,30.977,64,32,64s2.047-0.391,2.828-1.172l28-28C64.391,33.266,64.391,30.734,62.828,29.172z M20,28.004c-4.418,0-8-3.582-8-8s3.582-8,8-8s8,3.582,8,8S24.418,28.004,20,28.004z"/>
                            </svg>
                            交易日期
                        </label>
                        <div class="relative date-input-wrapper">
                            <input type="date" data-field="tradeDate" value="${escapeXml(state.valuation.tradeDate)}"
                                   class="date-native-input glass-input w-full h-10 md:h-12 pl-3 md:pl-4 pr-8 md:pr-10 text-xs md:text-sm font-medium">
                            <span class="date-display-value text-xs md:text-sm font-medium" aria-hidden="true">${formatDateDisplay(state.valuation.tradeDate)}</span>
                            <span class="date-input-icon absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-500 dark:text-zinc-500 cursor-pointer" style="opacity:.85" aria-hidden="true">
                                <svg class="h-[15px] w-[15px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 2v4m8-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>
                            </span>
                        </div>

                        ${state.valuation.useExactTime && index === 0 ? `
                        <input type="time" data-field="tradeTime" value="${escapeXml(state.valuation.tradeTime || '00:00')}"
                               class="glass-input mt-1.5 w-full h-8 px-2.5 text-xs">` : ''}
                    </div>
                </div>
            </div>`;

        return `<div class="${isMulti ? 'sub-glass-panel p-3.5' : ''}">${multiHeader}${body}</div>`;
    }).join('');

    // Sync currency symbol paddings after DOM insert
    machines.forEach((m, idx) => {
        const priceEl = els.machinesContainer.querySelector(`input[data-field="price"][data-idx="${idx}"]`);
        const symEl = els.machinesContainer.querySelector(`[data-sym-idx="${idx}"]`);
        adjustSymbolPadding(priceEl, symEl);
    });
}
