import './style.css';
import {
    CURRENCY_SYMBOLS,
    CURRENCY_LIST,
    DEFAULT_FALLBACK_RATES,
    CYCLE_OPTIONS,
    ROUTE_TAG_PRESETS,
    getNowUTC8,
    parseDateUTC,
    addDaysISO,
    formatDateDisplay,
    getEffectiveRate,
    convertCurrency,
    calculatePortfolioValuation,
    calculatePoolShares,
    buildTradePost,
    buildPoolText,
    encodeStateToQuery,
    decodeStateFromQuery,
    roundCents
} from './calculator.js';
import { getCycleTheme } from './cycles.js';
import { renderCardSvg, renderPoolCardSvg, resolveCardTheme, escapeXml } from './card-svg.js';
import { fetchBestRates } from './rates-store.js';
import { svgToWebpBlob, copySvgAsPng } from './export-image.js';

if (typeof navigator !== 'undefined' && /firefox/i.test(navigator.userAgent)) {
    document.documentElement.classList.add('is-firefox');
}

const STORAGE_VAL_KEY = 'vps_val_v3';
const STORAGE_SPLIT_KEY = 'vps_split_v3';
const STORAGE_RATES_KEY = 'vps_rates_v3';

const PAYER_LABELS = { buyer: '买家付', seller: '卖家付', split: '平摊' };
const PAYER_ORDER = ['buyer', 'seller', 'split'];
const MAIN_CYCLES = CYCLE_OPTIONS.slice(0, 6);

const CURRENCY_LABEL_MAP = Object.fromEntries(
    CURRENCY_LIST.map((c) => [c.code, `${c.code} ${c.name}`])
);

let activeCurrencyMenu = null;

function getNextBlackFridayISO(todayISO) {
    const [y] = todayISO.split('-').map(Number);
    const calcBF = (year) => {
        const nov1 = new Date(Date.UTC(year, 10, 1));
        const firstThu = 1 + ((4 - nov1.getUTCDay() + 7) % 7);
        const bf = new Date(Date.UTC(year, 10, firstThu + 22));
        return bf.toISOString().slice(0, 10);
    };
    const thisBF = calcBF(y);
    return todayISO < thisBF ? thisBF : calcBF(y + 1);
}

function makeMachine(overrides = {}) {
    const today = getNowUTC8().date;
    return {
        id: overrides.id || `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: '',
        price: '',
        currency: 'USD',
        cycle: 365,
        dueDate: getNextBlackFridayISO(today),
        dueTime: '00:00',
        hasDiffRenewal: false,
        renewPrice: '',
        rate: '',
        itemAsk: '',
        hw: { cpu: '', mem: '', disk: '', traffic: '', bw: '' },
        tags: [],
        daysInputMode: false,
        collapsed: false,
        ...overrides
    };
}

function makeDefaultValuationState() {
    const now = getNowUTC8();
    return {
        machines: [makeMachine({ id: 'm1' })],
        tradeDate: now.date,
        tradeTime: now.time,
        useExactTime: false,
        settleCurrency: 'CNY',
        customRates: {},
        pricing: { scope: 'bundle', askMode: 'premium_amount', askValue: '', floorInteger: false },
        fees: {
            credit: '',
            creditCurrency: 'USD',
            pushFee: '',
            pushCurrency: 'USD',
            pushPayer: 'buyer',
            escrowPct: '',
            escrowPayer: 'buyer'
        }
    };
}

function makeDefaultSplitState() {
    const now = getNowUTC8();
    return {
        benchmark: 'renew',
        method: 'equal',
        price: '',
        currency: 'USD',
        settleCurrency: 'CNY',
        cycle: 30,
        dueDate: addDaysISO(now.date, 30),
        tradeDate: now.date,
        memberCount: 4,
        members: [
            { id: 'u1', name: '车主', weight: 1, days: 30 },
            { id: 'u2', name: '成员 2', weight: 1, days: 30 }
        ]
    };
}

const state = {
    activeTab: 'valuation',
    moreOpen: false,
    specOpen: false,
    feesOpen: false,
    quoteLastEdited: 'premium',
    modal: {
        open: false,
        theme: 'dark',
        dailyAutoUpdate: true,
        format: 'markdown',
        svgUrl: '',
        staticSvg: ''
    },
    ratesInfo: {
        rates: { ...DEFAULT_FALLBACK_RATES },
        source: 'offline-fallback',
        isFallback: true,
        updatedAt: 0
    },
    valuation: makeDefaultValuationState(),
    split: makeDefaultSplitState()
};

let latestPortfolio = null;
let latestPool = null;
let toastTimer = null;
let amountTipTimer = null;

const els = {
    tabValuationBtn: document.getElementById('tabValuationBtn'),
    tabSplitBtn: document.getElementById('tabSplitBtn'),
    valuationView: document.getElementById('valuationView'),
    splitView: document.getElementById('splitView'),
    themeToggle: document.getElementById('themeToggle'),

    machinesContainer: document.getElementById('machinesContainer'),
    addMachineBottomBtn: document.getElementById('addMachineBottomBtn'),
    rateFieldLabel: document.getElementById('rateFieldLabel'),
    customRate: document.getElementById('customRate'),
    refreshRateBtn: document.getElementById('refreshRateBtn'),
    apiRateDisplay: document.getElementById('apiRateDisplay'),
    refreshIcon: document.getElementById('refreshIcon'),
    moreOptionsBtn: document.getElementById('moreOptionsBtn'),
    moreActiveDot: document.getElementById('moreActiveDot'),
    moreChevron: document.getElementById('moreChevron'),
    moreOptionsDrawer: document.getElementById('moreOptionsDrawer'),

    toggleMultiBtn: document.getElementById('toggleMultiBtn'),
    toggleSpecPanelBtn: document.getElementById('toggleSpecPanelBtn'),
    toggleDiffRenewBtn: document.getElementById('toggleDiffRenewBtn'),
    toggleFeesPanelBtn: document.getElementById('toggleFeesPanelBtn'),
    toggleExactTimeBtn: document.getElementById('toggleExactTimeBtn'),
    toggleFloorBtn: document.getElementById('toggleFloorBtn'),
    settleCurrencyBtn: document.getElementById('settleCurrencyBtn'),
    settleCurrencyDisplay: document.getElementById('settleCurrencyDisplay'),
    customCycleInput: document.getElementById('customCycleInput'),
    shareLinkBtn: document.getElementById('shareLinkBtn'),
    resetBtn: document.getElementById('resetBtn'),

    specSubPanel: document.getElementById('specSubPanel'),
    machineNameInput: document.getElementById('machineNameInput'),
    hwCpuInput: document.getElementById('hwCpuInput'),
    hwMemInput: document.getElementById('hwMemInput'),
    hwDiskInput: document.getElementById('hwDiskInput'),
    hwTrafficInput: document.getElementById('hwTrafficInput'),
    hwBwInput: document.getElementById('hwBwInput'),
    routeTagsBox: document.getElementById('routeTagsBox'),

    feesSubPanel: document.getElementById('feesSubPanel'),
    creditInput: document.getElementById('creditInput'),
    creditCurrencyBtn: document.getElementById('creditCurrencyBtn'),
    creditCurrencyDisplay: document.getElementById('creditCurrencyDisplay'),
    pushFeeInput: document.getElementById('pushFeeInput'),
    pushCurrencyBtn: document.getElementById('pushCurrencyBtn'),
    pushCurrencyDisplay: document.getElementById('pushCurrencyDisplay'),
    pushPayerBtn: document.getElementById('pushPayerBtn'),
    escrowPctInput: document.getElementById('escrowPctInput'),
    escrowPayerBtn: document.getElementById('escrowPayerBtn'),

    resultTitleLabel: document.getElementById('resultTitleLabel'),
    heroAmountRow: document.getElementById('heroAmountRow'),
    resultCurrencySymbol: document.getElementById('resultCurrencySymbol'),
    finalValue: document.getElementById('finalValue'),
    amountCopyTip: document.getElementById('amountCopyTip'),
    originalCurrencyValue: document.getElementById('originalCurrencyValue'),
    daysLabelTitle: document.getElementById('daysLabelTitle'),
    daysRemaining: document.getElementById('daysRemaining'),
    daysUnitLabel: document.getElementById('daysUnitLabel'),
    progressBar: document.getElementById('progressBar'),
    progressText: document.getElementById('progressText'),
    extraSummaryLine: document.getElementById('extraSummaryLine'),
    premiumPctBadge: document.getElementById('premiumPctBadge'),
    premiumPrefix: document.getElementById('premiumPrefix'),
    salePrefix: document.getElementById('salePrefix'),
    premiumInput: document.getElementById('premiumInput'),
    salePriceInput: document.getElementById('salePriceInput'),
    feeSettlementLine: document.getElementById('feeSettlementLine'),
    copyBtn: document.getElementById('copyBtn'),
    imgBtn: document.getElementById('imgBtn'),

    // Split View
    splitBenchRenewBtn: document.getElementById('splitBenchRenewBtn'),
    splitBenchRemBtn: document.getElementById('splitBenchRemBtn'),
    splitSettleBtn: document.getElementById('splitSettleBtn'),
    splitSettleDisplay: document.getElementById('splitSettleDisplay'),
    splitPriceInput: document.getElementById('splitPriceInput'),
    splitPricePreview: document.getElementById('splitPricePreview'),
    splitCurrencySymbol: document.getElementById('splitCurrencySymbol'),
    splitCurrencyBtn: document.getElementById('splitCurrencyBtn'),
    splitCurrencyDisplay: document.getElementById('splitCurrencyDisplay'),
    splitCycleGrid: document.getElementById('splitCycleGrid'),
    splitDatesRow: document.getElementById('splitDatesRow'),
    splitDueDate: document.getElementById('splitDueDate'),
    splitTradeDate: document.getElementById('splitTradeDate'),
    splitEqualModeBtn: document.getElementById('splitEqualModeBtn'),
    splitWeightedModeBtn: document.getElementById('splitWeightedModeBtn'),
    splitEqualControls: document.getElementById('splitEqualControls'),
    splitMinusBtn: document.getElementById('splitMinusBtn'),
    splitCountInput: document.getElementById('splitCountInput'),
    splitPlusBtn: document.getElementById('splitPlusBtn'),
    splitWeightedBox: document.getElementById('splitWeightedBox'),
    splitMembersList: document.getElementById('splitMembersList'),
    addSplitMemberBtn: document.getElementById('addSplitMemberBtn'),
    splitResultTitle: document.getElementById('splitResultTitle'),
    splitValSymbol: document.getElementById('splitValSymbol'),
    splitFinalValue: document.getElementById('splitFinalValue'),
    splitResultSub: document.getElementById('splitResultSub'),
    splitMemberRows: document.getElementById('splitMemberRows'),
    copyPoolBtn: document.getElementById('copyPoolBtn'),
    openPoolCardBtn: document.getElementById('openPoolCardBtn'),

    // Custom Frosted Glass Currency Popover
    currencyMenu: document.getElementById('currencyMenu'),
    currencyMenuGrid: document.getElementById('currencyMenuGrid'),

    // Image Modal
    imageModal: document.getElementById('imageModal'),
    closeImageModalBtn: document.getElementById('closeImageModalBtn'),
    svgPreviewHost: document.getElementById('svgPreviewHost'),
    cardThemeDarkBtn: document.getElementById('cardThemeDarkBtn'),
    cardThemeLightBtn: document.getElementById('cardThemeLightBtn'),
    cardDailyToggleBtn: document.getElementById('cardDailyToggleBtn'),
    cardFmtToggleBtn: document.getElementById('cardFmtToggleBtn'),
    copyMdBtn: document.getElementById('copyMdBtn'),
    copySvgBtn: document.getElementById('copySvgBtn'),
    openSvgLink: document.getElementById('openSvgLink'),
    copyImgBtn: document.getElementById('copyImgBtn'),
    downloadWebpBtn: document.getElementById('downloadWebpBtn'),

    toastPortal: document.getElementById('toastPortal')
};

window.addEventListener('DOMContentLoaded', () => {
    loadState();
    hydrateQuoteInputsFromState();
    renderAll();
    bindEvents();
    initRates();
});

function hydrateQuoteInputsFromState() {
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

function debounce(fn, wait = 250) {
    let t = null;
    return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), wait);
    };
}

const debouncedPersist = debounce(persistState, 300);

function showToast(msg) {
    els.toastPortal.textContent = msg;
    els.toastPortal.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toastPortal.classList.remove('show'), 2000);
}

function copyText(text, onSuccess) {
    const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch {}
        document.body.removeChild(ta);
        if (ok) onSuccess();
        else showToast('复制失败');
    };
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(onSuccess, fallback);
    } else {
        fallback();
    }
}

function flashButtonCopied(btn, restoreText) {
    const span = btn.querySelector('span');
    const prev = restoreText ?? (span ? span.textContent : '');
    btn.classList.add('btn-copied');
    if (span) span.textContent = '已复制 ✓';
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => {
        btn.classList.remove('btn-copied');
        if (span) span.textContent = prev;
    }, 1500);
}

function syncDateDisplayEl(input) {
    const display = input?.parentElement?.querySelector('.date-display-value');
    if (display) display.textContent = formatDateDisplay(input.value);
}

function adjustSymbolPadding(inputEl, symEl) {
    if (!inputEl || !symEl) return;
    requestAnimationFrame(() => {
        const symRect = symEl.getBoundingClientRect();
        const inputRect = inputEl.getBoundingClientRect();
        if (symRect.width > 0 && inputRect.width > 0) {
            inputEl.style.paddingLeft = `${Math.max(32, Math.ceil(symRect.right - inputRect.left + 7))}px`;
        }
    });
}

function loadState() {
    const decoded = decodeStateFromQuery(window.location.search, getNowUTC8());
    if (decoded) {
        if (decoded.activeTab === 'split' && decoded.split) {
            state.activeTab = 'split';
            state.split = { ...makeDefaultSplitState(), ...decoded.split };
            return;
        }
        if (decoded.valuation) {
            state.activeTab = 'valuation';
            const base = makeDefaultValuationState();
            const machines = decoded.valuation.machines.map((m, idx) =>
                makeMachine({ ...m, collapsed: decoded.valuation.machines.length > 2 && idx > 0 })
            );
            state.valuation = { ...base, ...decoded.valuation, machines };
            state.quoteLastEdited = decoded.valuation.pricing?.askMode === 'premium_amount' ? 'premium' : 'sale';
            const hasSpecs = Boolean(machines[0]?.name || machines[0]?.tags?.length || Object.values(machines[0]?.hw || {}).some(Boolean));
            const hasFees = Boolean(decoded.valuation.fees?.credit || decoded.valuation.fees?.pushFee || decoded.valuation.fees?.escrowPct);
            state.specOpen = hasSpecs;
            state.feesOpen = hasFees;
            state.moreOpen = hasSpecs || hasFees || machines[0]?.hasDiffRenewal || Boolean(decoded.valuation.useExactTime);
            return;
        }
    }

    try {
        const rawVal = localStorage.getItem(STORAGE_VAL_KEY);
        if (rawVal) {
            const parsed = JSON.parse(rawVal);
            if (parsed && Array.isArray(parsed.machines) && parsed.machines.length > 0) {
                state.valuation = {
                    ...makeDefaultValuationState(),
                    ...parsed,
                    machines: parsed.machines.slice(0, 20).map((m) => makeMachine(m))
                };
                if (state.valuation.pricing?.askMode === 'price' && state.valuation.pricing.askValue !== '') {
                    state.quoteLastEdited = 'sale';
                }
            }
        }
    } catch {}

    try {
        const rawSplit = localStorage.getItem(STORAGE_SPLIT_KEY);
        if (rawSplit) {
            const parsed = JSON.parse(rawSplit);
            if (parsed && typeof parsed === 'object') {
                state.split = { ...makeDefaultSplitState(), ...parsed };
            }
        }
    } catch {}
}

function persistState() {
    try {
        localStorage.setItem(STORAGE_VAL_KEY, JSON.stringify(state.valuation));
        localStorage.setItem(STORAGE_SPLIT_KEY, JSON.stringify(state.split));
    } catch {}
}

async function initRates() {
    try {
        const cachedRaw = localStorage.getItem(STORAGE_RATES_KEY);
        if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw);
            if (parsed?.expiresAt > Date.now() && parsed?.rates) {
                state.ratesInfo = parsed;
                syncRateInputFromState();
                recalculateAndRenderResults();
                return;
            }
        }
    } catch {}
    await refreshLiveRates(false);
}

async function refreshLiveRates(showFeedback = true) {
    els.refreshIcon.classList.add('spin');
    els.apiRateDisplay.textContent = '刷新中';
    try {
        let next = null;
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3000);
            const res = await fetch('/api/rates', { signal: controller.signal });
            clearTimeout(timer);
            if (res.ok) {
                const json = await res.json();
                if (json?.rates && !json.isFallback) next = json;
            }
        } catch {}

        if (!next) {
            next = await fetchBestRates({ timeoutMs: 4000 });
        }

        if (next) {
            state.ratesInfo = next;
            if (showFeedback) {
                // 手动刷新时清除当前币种手动覆写，恢复最新实时汇率
                const cur = state.valuation.machines[0]?.currency || 'USD';
                delete state.valuation.customRates[cur];
                if (state.valuation.machines[0]) state.valuation.machines[0].rate = '';
            }
            try {
                localStorage.setItem(STORAGE_RATES_KEY, JSON.stringify({ ...next, expiresAt: Date.now() + 12 * 3600_000 }));
            } catch {}
            if (showFeedback) showToast('汇率已更新');
        } else if (showFeedback) {
            showToast('汇率暂不可用，使用参考汇率');
        }
    } finally {
        els.refreshIcon.classList.remove('spin');
        els.apiRateDisplay.textContent = '汇率刷新';
        syncRateInputFromState();
        recalculateAndRenderResults();
    }
}

function syncRateInputFromState() {
    const primary = state.valuation.machines[0] || makeMachine();
    const code = primary.currency || 'USD';
    const rate = getEffectiveRate(code, state.ratesInfo.rates, {
        ...state.valuation.customRates,
        ...(primary.rate ? { [code]: primary.rate } : {})
    });
    els.rateFieldLabel.textContent = code === 'CNY' ? 'CNY 汇率' : `${code} 汇率`;
    if (document.activeElement !== els.customRate) {
        els.customRate.value = rate.toFixed(4);
    }
    els.customRate.disabled = code === 'CNY';
}

function switchTab(tab) {
    state.activeTab = tab === 'split' ? 'split' : 'valuation';
    const isVal = state.activeTab === 'valuation';
    els.tabValuationBtn.setAttribute('aria-selected', String(isVal));
    els.tabSplitBtn.setAttribute('aria-selected', String(!isVal));
    els.valuationView.classList.toggle('hidden', !isVal);
    els.splitView.classList.toggle('hidden', isVal);
    recalculateAndRenderResults();
}

function renderAll() {
    switchTab(state.activeTab);
    renderMachinesList();
    renderMoreDrawerControls();
    renderSplitForm();
    syncRateInputFromState();
    recalculateAndRenderResults();
}

function renderCycleButtonsHtml(selectedDays, idx) {
    return MAIN_CYCLES.map((opt) => {
        const theme = getCycleTheme(opt.days);
        const active = Number(selectedDays) === opt.days;
        return `<button type="button" data-action="set-cycle" data-idx="${idx}" data-days="${opt.days}" aria-pressed="${active ? 'true' : 'false'}" class="cycle-btn" style="--cycle-light:${theme.light};--cycle-dark:${theme.dark}">${opt.label}</button>`;
    }).join('');
}

function renderMachinesList() {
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
                    <div class="relative flex-1">
                        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 dark:text-zinc-500 pointer-events-none">${escapeXml(sym)}</span>
                        <input type="number" data-field="renewPrice" data-idx="${index}" value="${escapeXml(m.renewPrice)}" min="0" step="0.01" inputmode="decimal" placeholder="0.00"
                               class="glass-input w-full h-9 pl-8 pr-3 text-sm font-medium">
                    </div>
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

function renderMoreDrawerControls() {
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

function renderSplitForm() {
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

function syncInlineQuoteFields(totalValue, { formatActive = false } = {}) {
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

function recalculateAndRenderResults() {
    // 1. Valuation Calculation
    const v = state.valuation;
    const sym = CURRENCY_SYMBOLS[v.settleCurrency] || v.settleCurrency;
    const basePortfolio = calculatePortfolioValuation(
        { ...v, pricing: { ...v.pricing, askValue: '' } },
        state.ratesInfo.rates
    );

    syncInlineQuoteFields(basePortfolio.totalValue);
    latestPortfolio = calculatePortfolioValuation(v, state.ratesInfo.rates);
    const p = latestPortfolio;

    // Update each machine's converted price preview
    v.machines.forEach((m, idx) => {
        const previewEl = els.machinesContainer.querySelector(`[data-preview-idx="${idx}"]`);
        if (!previewEl) return;
        const customMap = { ...v.customRates, ...(m.rate ? { [m.currency]: m.rate } : {}) };
        const converted = roundCents(convertCurrency(Number(m.price) || 0, m.currency, v.settleCurrency, state.ratesInfo.rates, customMap));
        previewEl.textContent = v.settleCurrency === 'CNY' ? `≈${converted.toFixed(2)}元` : `≈${sym}${converted.toFixed(2)}`;
    });

    // Hero Value Display
    const valStr = p.totalValue.toFixed(2);
    els.resultTitleLabel.textContent = v.settleCurrency === 'CNY' ? '剩余价值' : `剩余价值 (${v.settleCurrency})`;
    els.resultCurrencySymbol.textContent = sym;
    els.premiumPrefix.textContent = sym;
    els.salePrefix.textContent = sym;
    els.finalValue.textContent = valStr;
    const isLong = valStr.replace(/[^0-9]/g, '').length >= 7;
    els.finalValue.classList.toggle('final-value-long', isLong);
    els.heroAmountRow.classList.toggle('final-value-row-long', isLong);

    const active = p.activeMachines;
    const isMulti = active.length >= 2;
    const m0 = active[0];

    if (isMulti) {
        els.originalCurrencyValue.textContent = `共 ${active.length} 台 · 日均 ${sym}${p.totalDailySettle.toFixed(2)}`;
        const avgPct = Math.round(active.reduce((s, item) => s + item.progress, 0) / active.length);
        const maxDays = Math.max(...active.map((item) => item.daysRemaining));
        els.daysLabelTitle.textContent = '最长剩余';
        els.daysRemaining.textContent = String(maxDays);
        els.daysUnitLabel.textContent = 'DAYS';
        els.progressBar.style.width = `${Math.min(100, Math.max(0, avgPct))}%`;
        els.progressText.textContent = `${avgPct}%`;
    } else if (m0) {
        if (m0.currency !== p.settleCurrency) {
            els.originalCurrencyValue.textContent = `≈ ${m0.remainingOrig.toFixed(2)} ${m0.currency} · 日均 ${sym}${m0.dailySettle.toFixed(2)}`;
        } else {
            els.originalCurrencyValue.textContent = `日均 ${sym}${m0.dailySettle.toFixed(2)} / 天`;
        }
        const days = m0.daysRemaining;
        const pct = days > 0 ? Math.max(1, Math.round(m0.progress)) : 0;
        els.daysLabelTitle.textContent = '剩余天数';
        els.daysRemaining.textContent = m0.useExactTime && m0.hoursRemaining > 0 ? `${days}天${m0.hoursRemaining}h` : String(days);
        els.daysUnitLabel.textContent = m0.useExactTime && m0.hoursRemaining > 0 ? '' : 'DAYS';
        els.progressBar.style.width = `${Math.min(100, pct)}%`;
        els.progressText.textContent = `${pct}%`;
    } else {
        const cur0 = v.machines[0]?.currency || 'USD';
        els.originalCurrencyValue.textContent = `≈ 0.00 ${cur0}`;
        els.daysLabelTitle.textContent = '剩余天数';
        els.daysRemaining.textContent = '0';
        els.daysUnitLabel.textContent = 'DAYS';
        els.progressBar.style.width = '0%';
        els.progressText.textContent = '0%';
    }

    // Smart premium % micro-badge
    if (p.hasAsk && p.askPremiumPct !== null && Math.abs(p.askDelta) >= 0.005) {
        const isPos = p.askDelta > 0;
        els.premiumPctBadge.textContent = `${isPos ? '+' : ''}${p.askPremiumPct.toFixed(1)}%`;
        els.premiumPctBadge.className = `text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-full leading-none ${isPos
            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'}`;
    } else {
        els.premiumPctBadge.classList.add('hidden');
    }

    // Optional credit / fee concise lines
    if (p.creditSettle > 0) {
        els.extraSummaryLine.textContent = `含附带余额 ${sym}${p.creditSettle.toFixed(2)}`;
        els.extraSummaryLine.classList.remove('hidden');
    } else {
        els.extraSummaryLine.classList.add('hidden');
    }

    if (p.hasAsk && (p.pushSettle > 0 || p.escrowSettle > 0)) {
        els.feeSettlementLine.textContent = `买家实付 ${sym}${p.buyerTotal.toFixed(2)} · 卖家实收 ${sym}${p.sellerNet.toFixed(2)}`;
        els.feeSettlementLine.classList.remove('hidden');
    } else {
        els.feeSettlementLine.classList.add('hidden');
    }

    // 2. Pool Split Calculation
    const s = state.split;
    latestPool = calculatePoolShares(s, state.ratesInfo.rates, v.customRates);
    const sSym = latestPool.settleSymbol;
    const rawConverted = roundCents(convertCurrency(Number(s.price) || 0, s.currency, s.settleCurrency, state.ratesInfo.rates, v.customRates));
    els.splitPricePreview.textContent = s.settleCurrency === 'CNY' ? `≈${rawConverted.toFixed(2)}元` : `≈${sSym}${rawConverted.toFixed(2)}`;

    const perPerson = latestPool.members.length > 0 ? latestPool.members[0].amountSettle : 0;
    els.splitResultTitle.textContent = s.method === 'equal' ? '人均应付' : '分摊总额';
    els.splitValSymbol.textContent = sSym;
    els.splitFinalValue.textContent = (s.method === 'equal' ? perPerson : latestPool.totalSettle).toFixed(2);
    els.splitResultSub.textContent = `总额 ${sSym}${latestPool.totalSettle.toFixed(2)} · ${latestPool.members.length} 人`;
    els.splitMemberRows.innerHTML = latestPool.members.slice(0, 8).map((mem) => `
        <div class="flex items-center justify-between text-slate-600 dark:text-zinc-400 tabular-nums">
            <span class="truncate pr-2">${escapeXml(mem.name)} (${mem.sharePct.toFixed(1)}%)</span>
            <span class="font-bold text-slate-800 dark:text-zinc-200">${escapeXml(sSym)}${mem.amountSettle.toFixed(2)}</span>
        </div>`).join('');

    if (state.modal.open) {
        updateModalPreview();
    }
}

function buildShareCardUrl() {
    const query = encodeStateToQuery(state, {
        tab: state.activeTab,
        dailyAutoUpdate: state.modal.dailyAutoUpdate,
        cardTheme: state.modal.theme
    });
    const params = new URLSearchParams(query);
    params.set('theme', state.modal.theme);
    return `${window.location.origin}/card.svg?${params.toString().replace(/%7E/gi, '~')}`;
}

function openImageModal() {
    state.modal.open = true;
    state.modal.theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    els.openSvgLink.removeAttribute('href');
    els.copySvgBtn.querySelector('span').textContent = 'SVG 链接';
    updateModalPreview();

    els.imageModal.classList.remove('hidden');
    requestAnimationFrame(() => els.imageModal.classList.add('opacity-100'));
}

function closeImageModal() {
    state.modal.open = false;
    els.imageModal.classList.remove('opacity-100');
    setTimeout(() => {
        if (!state.modal.open) els.imageModal.classList.add('hidden');
    }, 200);
}

function updateModalPreview() {
    const isDark = resolveCardTheme(state.modal.theme).dark;
    els.cardThemeDarkBtn.setAttribute('aria-pressed', String(isDark));
    els.cardThemeDarkBtn.classList.toggle('is-active', isDark);
    els.cardThemeLightBtn.setAttribute('aria-pressed', String(!isDark));
    els.cardThemeLightBtn.classList.toggle('is-active', !isDark);
    els.cardDailyToggleBtn.setAttribute('aria-pressed', String(state.modal.dailyAutoUpdate));
    els.cardDailyToggleBtn.classList.toggle('is-active', state.modal.dailyAutoUpdate);
    els.cardDailyToggleBtn.textContent = state.modal.dailyAutoUpdate ? '每日更新' : '锁定快照';
    els.cardFmtToggleBtn.textContent = state.modal.format === 'bbcode' ? 'BBCode' : 'MD';
    els.cardFmtToggleBtn.setAttribute('aria-pressed', String(state.modal.format === 'bbcode'));
    els.cardFmtToggleBtn.classList.toggle('is-active', state.modal.format === 'bbcode');
    els.copyMdBtn.querySelector('span').textContent = state.modal.format === 'bbcode' ? '复制 BBCode' : '复制 MD';

    // Reset open link when options change
    els.openSvgLink.removeAttribute('href');
    els.copySvgBtn.querySelector('span').textContent = 'SVG 链接';

    state.modal.svgUrl = buildShareCardUrl();
    const opts = {
        theme: state.modal.theme,
        dailyAutoUpdate: state.modal.dailyAutoUpdate,
        showSpecs: true
    };

    const animatedSvg = state.activeTab === 'split'
        ? renderPoolCardSvg(latestPool, { ...opts, animated: true })
        : renderCardSvg(latestPortfolio, { ...opts, animated: true });
    state.modal.staticSvg = state.activeTab === 'split'
        ? renderPoolCardSvg(latestPool, { ...opts, animated: false })
        : renderCardSvg(latestPortfolio, { ...opts, animated: false });

    els.svgPreviewHost.innerHTML = animatedSvg;
}

function closeCurrencyMenu() {
    if (!activeCurrencyMenu) return;
    activeCurrencyMenu.trigger?.setAttribute('aria-expanded', 'false');
    activeCurrencyMenu = null;
    els.currencyMenu.classList.add('hidden');
}

function openCurrencyMenu(triggerEl, selectedCode, onSelect) {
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

function bindEvents() {
    // Theme & Tab
    els.themeToggle.addEventListener('click', () => {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });

    els.tabValuationBtn.addEventListener('click', () => switchTab('valuation'));
    els.tabSplitBtn.addEventListener('click', () => switchTab('split'));

    // Machines Container delegated events
    els.machinesContainer.addEventListener('input', (e) => {
        const t = e.target;
        const field = t.dataset.field;
        if (!field) return;
        const idx = Number(t.dataset.idx);
        const m = state.valuation.machines[idx];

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
        recalculateAndRenderResults();
        debouncedPersist();
    });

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
                recalculateAndRenderResults();
                persistState();
            });
        } else if (action === 'set-cycle' && m) {
            m.cycle = Number(btn.dataset.days) || 365;
            const group = btn.closest('[data-cycle-group]');
            group?.querySelectorAll('.cycle-btn').forEach((b) => {
                b.setAttribute('aria-pressed', String(Number(b.dataset.days) === m.cycle));
            });
            if (idx === 0) els.customCycleInput.value = '';
            recalculateAndRenderResults();
            persistState();
        } else if (action === 'toggle-days-mode' && m) {
            m.daysInputMode = !m.daysInputMode;
            renderMachinesList();
            recalculateAndRenderResults();
        } else if (action === 'toggle-collapse' && m) {
            m.collapsed = !m.collapsed;
            renderMachinesList();
        } else if (action === 'duplicate-machine' && m && state.valuation.machines.length < 20) {
            state.valuation.machines.splice(idx + 1, 0, makeMachine({ ...m, id: undefined, hw: { ...m.hw }, tags: [...(m.tags || [])], collapsed: false }));
            renderMachinesList();
            renderMoreDrawerControls();
            recalculateAndRenderResults();
            persistState();
        } else if (action === 'remove-machine' && state.valuation.machines.length > 1) {
            state.valuation.machines.splice(idx, 1);
            renderMachinesList();
            renderMoreDrawerControls();
            syncRateInputFromState();
            recalculateAndRenderResults();
            persistState();
        }
    });

    els.addMachineBottomBtn.addEventListener('click', () => {
        if (state.valuation.machines.length >= 20) return showToast('最多支持 20 台');
        state.valuation.machines.push(makeMachine());
        renderMachinesList();
        renderMoreDrawerControls();
        recalculateAndRenderResults();
        persistState();
    });

    // Inline rate input & refresh
    els.customRate.addEventListener('input', () => {
        const raw = els.customRate.value.trim();
        const val = parseFloat(raw);
        const invalid = raw !== '' && (!Number.isFinite(val) || val <= 0);
        els.customRate.classList.toggle('input-invalid', invalid);
        const cur = state.valuation.machines[0]?.currency || 'USD';
        if (cur !== 'CNY') {
            if (!invalid && raw !== '') {
                state.valuation.customRates[cur] = raw;
                if (state.valuation.machines[0]) state.valuation.machines[0].rate = raw;
            } else if (raw === '') {
                delete state.valuation.customRates[cur];
                if (state.valuation.machines[0]) state.valuation.machines[0].rate = '';
            }
        }
        recalculateAndRenderResults();
        debouncedPersist();
    });

    els.refreshRateBtn.addEventListener('click', () => refreshLiveRates(true));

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
        recalculateAndRenderResults();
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
        renderMachinesList();
        renderMoreDrawerControls();
        recalculateAndRenderResults();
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
        recalculateAndRenderResults();
        persistState();
    });

    els.toggleFloorBtn.addEventListener('click', () => {
        state.valuation.pricing.floorInteger = !state.valuation.pricing.floorInteger;
        renderMoreDrawerControls();
        recalculateAndRenderResults();
        persistState();
    });

    els.settleCurrencyBtn.addEventListener('click', () => {
        openCurrencyMenu(els.settleCurrencyBtn, state.valuation.settleCurrency, (code) => {
            state.valuation.settleCurrency = code;
            renderMoreDrawerControls();
            recalculateAndRenderResults();
            persistState();
        });
    });

    els.customCycleInput.addEventListener('input', () => {
        const days = Math.round(Number(els.customCycleInput.value));
        const m0 = state.valuation.machines[0];
        if (!m0) return;
        if (days >= 1 && days <= 3650) {
            m0.cycle = days;
            els.machinesContainer.querySelectorAll('[data-cycle-group="0"] .cycle-btn').forEach((b) => {
                b.setAttribute('aria-pressed', String(Number(b.dataset.days) === days));
            });
            recalculateAndRenderResults();
            debouncedPersist();
        }
    });

    // Spec sub-panel inputs
    els.machineNameInput.addEventListener('input', () => {
        if (state.valuation.machines[0]) state.valuation.machines[0].name = els.machineNameInput.value;
        renderMoreDrawerControls();
        recalculateAndRenderResults();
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
            recalculateAndRenderResults();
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
        recalculateAndRenderResults();
        persistState();
    });

    // Fees sub-panel inputs
    els.creditInput.addEventListener('input', () => {
        state.valuation.fees.credit = els.creditInput.value;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.creditCurrencyBtn.addEventListener('click', () => {
        openCurrencyMenu(els.creditCurrencyBtn, state.valuation.fees.creditCurrency || 'USD', (code) => {
            state.valuation.fees.creditCurrency = code;
            renderMoreDrawerControls();
            recalculateAndRenderResults();
            persistState();
        });
    });
    els.pushFeeInput.addEventListener('input', () => {
        state.valuation.fees.pushFee = els.pushFeeInput.value;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.pushCurrencyBtn.addEventListener('click', () => {
        openCurrencyMenu(els.pushCurrencyBtn, state.valuation.fees.pushCurrency || 'USD', (code) => {
            state.valuation.fees.pushCurrency = code;
            renderMoreDrawerControls();
            recalculateAndRenderResults();
            persistState();
        });
    });
    els.pushPayerBtn.addEventListener('click', () => {
        const cur = state.valuation.fees.pushPayer || 'buyer';
        state.valuation.fees.pushPayer = PAYER_ORDER[(PAYER_ORDER.indexOf(cur) + 1) % PAYER_ORDER.length];
        renderMoreDrawerControls();
        recalculateAndRenderResults();
        persistState();
    });
    els.escrowPctInput.addEventListener('input', () => {
        state.valuation.fees.escrowPct = els.escrowPctInput.value;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.escrowPayerBtn.addEventListener('click', () => {
        const cur = state.valuation.fees.escrowPayer || 'buyer';
        state.valuation.fees.escrowPayer = PAYER_ORDER[(PAYER_ORDER.indexOf(cur) + 1) % PAYER_ORDER.length];
        renderMoreDrawerControls();
        recalculateAndRenderResults();
        persistState();
    });

    // Share link & Reset
    els.shareLinkBtn.addEventListener('click', () => {
        const q = encodeStateToQuery(state, { tab: state.activeTab, dailyAutoUpdate: false });
        const url = `${window.location.origin}${window.location.pathname}${q ? `?${q}` : ''}`;
        copyText(url, () => showToast('分享链接已复制'));
    });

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

    // Click Hero Value to Copy Amount
    const copyHeroAmount = () => {
        const amt = els.finalValue.textContent.trim();
        if (!amt) return;
        copyText(amt, () => {
            els.amountCopyTip.classList.add('show');
            clearTimeout(amountTipTimer);
            amountTipTimer = setTimeout(() => els.amountCopyTip.classList.remove('show'), 1500);
        });
    };
    els.finalValue.addEventListener('click', copyHeroAmount);
    els.finalValue.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            copyHeroAmount();
        }
    });

    // Inline Quote Inputs (Bidirectional Premium <-> Sale Price)
    els.premiumInput.addEventListener('input', () => {
        state.quoteLastEdited = 'premium';
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.premiumInput.addEventListener('blur', () => {
        syncInlineQuoteFields(latestPortfolio?.totalValue || 0, { formatActive: true });
        persistState();
    });
    els.salePriceInput.addEventListener('input', () => {
        const v = parseFloat(els.salePriceInput.value);
        els.salePriceInput.classList.toggle('input-invalid', els.salePriceInput.value.trim() !== '' && (!Number.isFinite(v) || v < 0));
        state.quoteLastEdited = 'sale';
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.salePriceInput.addEventListener('blur', () => {
        syncInlineQuoteFields(latestPortfolio?.totalValue || 0, { formatActive: true });
        persistState();
    });

    // Bottom Action Bar
    els.copyBtn.addEventListener('click', () => {
        const text = buildTradePost(latestPortfolio, { format: 'markdown' });
        copyText(text, () => flashButtonCopied(els.copyBtn, '复制文本'));
    });
    els.imgBtn.addEventListener('click', openImageModal);

    // Split View Events
    els.splitBenchRenewBtn.addEventListener('click', () => {
        state.split.benchmark = 'renew';
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    els.splitBenchRemBtn.addEventListener('click', () => {
        state.split.benchmark = 'remaining';
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    els.splitSettleBtn.addEventListener('click', () => {
        openCurrencyMenu(els.splitSettleBtn, state.split.settleCurrency, (code) => {
            state.split.settleCurrency = code;
            renderSplitForm();
            recalculateAndRenderResults();
            persistState();
        });
    });
    els.splitCurrencyBtn.addEventListener('click', () => {
        openCurrencyMenu(els.splitCurrencyBtn, state.split.currency, (code) => {
            state.split.currency = code;
            if (els.splitCurrencyDisplay) els.splitCurrencyDisplay.textContent = CURRENCY_LABEL_MAP[code] || code;
            els.splitCurrencySymbol.textContent = CURRENCY_SYMBOLS[code] || code;
            adjustSymbolPadding(els.splitPriceInput, els.splitCurrencySymbol);
            recalculateAndRenderResults();
            persistState();
        });
    });
    els.splitPriceInput.addEventListener('input', () => {
        state.split.price = els.splitPriceInput.value;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.splitCycleGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-split-cycle]');
        if (!btn) return;
        state.split.cycle = Number(btn.dataset.splitCycle) || 30;
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    [els.splitDueDate, els.splitTradeDate].forEach((el) => {
        el.addEventListener('input', () => {
            if (el === els.splitDueDate) state.split.dueDate = el.value;
            else state.split.tradeDate = el.value;
            syncDateDisplayEl(el);
            recalculateAndRenderResults();
            debouncedPersist();
        });
    });
    els.splitEqualModeBtn.addEventListener('click', () => {
        state.split.method = 'equal';
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    els.splitWeightedModeBtn.addEventListener('click', () => {
        state.split.method = 'weighted';
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    els.splitMinusBtn.addEventListener('click', () => {
        state.split.memberCount = Math.max(1, (Number(state.split.memberCount) || 4) - 1);
        els.splitCountInput.value = String(state.split.memberCount);
        recalculateAndRenderResults();
        persistState();
    });
    els.splitPlusBtn.addEventListener('click', () => {
        state.split.memberCount = Math.min(50, (Number(state.split.memberCount) || 4) + 1);
        els.splitCountInput.value = String(state.split.memberCount);
        recalculateAndRenderResults();
        persistState();
    });
    els.splitCountInput.addEventListener('input', () => {
        state.split.memberCount = Math.min(50, Math.max(1, Math.round(Number(els.splitCountInput.value) || 1)));
        recalculateAndRenderResults();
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
        recalculateAndRenderResults();
        persistState();
    });
    els.splitMembersList.addEventListener('input', (e) => {
        const t = e.target;
        const field = t.dataset.memberField;
        const idx = Number(t.dataset.midx);
        const mem = state.split.members[idx];
        if (!field || !mem) return;
        mem[field] = field === 'name' ? t.value : Number(t.value);
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.splitMembersList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove-member]');
        if (!btn || state.split.members.length <= 1) return;
        state.split.members.splice(Number(btn.dataset.removeMember), 1);
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    els.copyPoolBtn.addEventListener('click', () => {
        copyText(buildPoolText(latestPool), () => flashButtonCopied(els.copyPoolBtn, '复制账单'));
    });
    els.openPoolCardBtn.addEventListener('click', openImageModal);

    // Image Preview Modal Events
    els.closeImageModalBtn.addEventListener('click', closeImageModal);
    els.imageModal.addEventListener('click', (e) => {
        if (e.target === els.imageModal) closeImageModal();
    });
    els.cardThemeDarkBtn.addEventListener('click', () => {
        state.modal.theme = 'dark';
        updateModalPreview();
    });
    els.cardThemeLightBtn.addEventListener('click', () => {
        state.modal.theme = 'light';
        updateModalPreview();
    });
    els.cardDailyToggleBtn.addEventListener('click', () => {
        state.modal.dailyAutoUpdate = !state.modal.dailyAutoUpdate;
        updateModalPreview();
    });
    els.cardFmtToggleBtn.addEventListener('click', () => {
        state.modal.format = state.modal.format === 'markdown' ? 'bbcode' : 'markdown';
        updateModalPreview();
    });

    els.copyMdBtn.addEventListener('click', () => {
        const url = state.modal.svgUrl;
        const text = state.modal.format === 'bbcode'
            ? `[img]${url}[/img]`
            : `![🐔 VPS 剩余价值](${url})`;
        const restore = state.modal.format === 'bbcode' ? '复制 BBCode' : '复制 MD';
        copyText(text, () => flashButtonCopied(els.copyMdBtn, restore));
    });

    els.copySvgBtn.addEventListener('click', () => {
        const url = state.modal.svgUrl;
        copyText(url, () => {
            els.copySvgBtn.querySelector('span').textContent = '已复制 ✓';
            els.openSvgLink.href = url;
        });
    });

    els.copyImgBtn.addEventListener('click', async () => {
        const label = els.copyImgBtn.querySelector('span');
        els.copyImgBtn.disabled = true;
        label.textContent = '复制中…';
        try {
            await copySvgAsPng(state.modal.staticSvg, 2);
            flashButtonCopied(els.copyImgBtn, '复制图片');
        } catch {
            showToast('当前环境不支持复制图片，请下载 WebP');
            label.textContent = '复制图片';
        } finally {
            els.copyImgBtn.disabled = false;
        }
    });

    els.downloadWebpBtn.addEventListener('click', async () => {
        const label = els.downloadWebpBtn.querySelector('span');
        els.downloadWebpBtn.disabled = true;
        label.textContent = '生成中…';
        try {
            const blob = await svgToWebpBlob(state.modal.staticSvg, 2);
            const isWebp = blob.type === 'image/webp';
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = isWebp ? 'VPS-剩余价值.webp' : 'VPS-剩余价值.png';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
            label.textContent = '下载 WebP';
        } catch {
            showToast('生成图片失败');
            label.textContent = '重试下载';
        } finally {
            els.downloadWebpBtn.disabled = false;
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (activeCurrencyMenu) closeCurrencyMenu();
        if (state.modal.open) closeImageModal();
    });
}
