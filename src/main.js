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
    roundCents,
    sanitizeText
} from './calculator.js';
import {
    CARD_THEME_OPTIONS,
    renderCardSvg,
    renderPoolCardSvg,
    resolveCardTheme,
    escapeXml
} from './card-svg.js';
import { fetchBestRates } from './rates-store.js';
import { svgToPngBlob, copySvgAsPng } from './export-image.js';

const STORAGE_VAL_KEY = 'vps_val_v3';
const STORAGE_SPLIT_KEY = 'vps_split_v3';
const STORAGE_RATES_KEY = 'vps_rates_v3';
const STORAGE_CARD_THEME_KEY = 'vps_card_theme_v3';
const STORAGE_LEGACY_V2_KEY = 'vps_inputs';

const PAYER_LABELS = {
    buyer: '买家付',
    seller: '卖家付',
    split: '平摊'
};
const PAYER_ORDER = ['buyer', 'seller', 'split'];

let toastTimer = null;
let currencyPopoverTarget = null;
let currencyActiveList = [];
let currencyHighlightIdx = -1;
let latestPortfolio = null;
let latestPool = null;
let latestSvgMarkup = '';
let modalMobileView = 'card';
let keyboardOpen = false;
let receiptOutOfView = false;

function makeMachine(overrides = {}) {
    const today = getNowUTC8().date;
    return {
        id: overrides.id || `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: '',
        price: '',
        currency: 'USD',
        cycle: 365,
        dueDate: addDaysISO(today, 365),
        dueTime: '00:00',
        hasDiffRenewal: false,
        renewPrice: '',
        rate: '',
        itemAsk: '',
        hw: { cpu: '', mem: '', disk: '', traffic: '', bw: '' },
        tags: [],
        daysInputMode: false,
        specOpen: false,
        moreCycleOpen: false,
        collapsed: false,
        ...overrides
    };
}

function makeDefaultValuationState() {
    const now = getNowUTC8();
    return {
        machines: [makeMachine({ id: 'm1', dueDate: addDaysISO(now.date, 365) })],
        tradeDate: now.date,
        tradeTime: now.time,
        useExactTime: false,
        settleCurrency: 'CNY',
        customRates: {},
        pricing: { scope: 'bundle', askMode: 'price', askValue: '', floorInteger: false },
        fees: {
            credit: '',
            creditCurrency: 'USD',
            pushFee: '',
            pushCurrency: 'USD',
            pushPayer: 'buyer',
            escrowPct: '',
            escrowPayer: 'buyer'
        },
        resaleOpen: false,
        feesOpen: false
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
        ],
        customCycleOpen: false
    };
}

const state = {
    activeTab: 'valuation',
    cardTheme: 'obsidian',
    postFormat: 'markdown',
    cardOptions: {
        dailyAutoUpdate: true,
        showOriginalPrice: true,
        showSpecs: true,
        showDetails: true,
        showRates: true,
        includeCard: true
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

const els = {
    tabValuationBtn: document.getElementById('tabValuationBtn'),
    tabSplitBtn: document.getElementById('tabSplitBtn'),
    valuationView: document.getElementById('valuationView'),
    splitView: document.getElementById('splitView'),
    navRatePill: document.getElementById('navRatePill'),
    rateStatusDot: document.getElementById('rateStatusDot'),
    navRateCompact: document.getElementById('navRateCompact'),
    navRateFull: document.getElementById('navRateFull'),
    shareLinkBtn: document.getElementById('shareLinkBtn'),
    resetBtn: document.getElementById('resetBtn'),
    themeToggle: document.getElementById('themeToggle'),

    machinesContainer: document.getElementById('machinesContainer'),
    addMachineBottomBtn: document.getElementById('addMachineBottomBtn'),
    resaleToggleBtn: document.getElementById('resaleToggleBtn'),
    resaleChevron: document.getElementById('resaleChevron'),
    resaleSummaryBadge: document.getElementById('resaleSummaryBadge'),
    resaleDrawer: document.getElementById('resaleDrawer'),
    askModeGroup: document.getElementById('askModeGroup'),
    perMachineScopeBtn: document.getElementById('perMachineScopeBtn'),
    floorIntBtn: document.getElementById('floorIntBtn'),
    feesToggleBtn: document.getElementById('feesToggleBtn'),
    feesDrawer: document.getElementById('feesDrawer'),
    askInputCol: document.getElementById('askInputCol'),
    askInputPrefix: document.getElementById('askInputPrefix'),
    askValueInput: document.getElementById('askValueInput'),
    askInputSuffix: document.getElementById('askInputSuffix'),
    settleCurrencyBtn: document.getElementById('settleCurrencyBtn'),
    settleCurrencyText: document.getElementById('settleCurrencyText'),
    perMachineTip: document.getElementById('perMachineTip'),
    creditInput: document.getElementById('creditInput'),
    creditCurrencyBtn: document.getElementById('creditCurrencyBtn'),
    creditCurrencyText: document.getElementById('creditCurrencyText'),
    pushFeeInput: document.getElementById('pushFeeInput'),
    pushCurrencyBtn: document.getElementById('pushCurrencyBtn'),
    pushPayerBtn: document.getElementById('pushPayerBtn'),
    escrowPctInput: document.getElementById('escrowPctInput'),
    escrowPayerBtn: document.getElementById('escrowPayerBtn'),

    resultCard: document.getElementById('resultCard'),
    receiptTradeDate: document.getElementById('receiptTradeDate'),
    expiredBadge: document.getElementById('expiredBadge'),
    valSymbol: document.getElementById('valSymbol'),
    valInt: document.getElementById('valInt'),
    valDec: document.getElementById('valDec'),
    valSubLine: document.getElementById('valSubLine'),
    ringBox: document.getElementById('ringBox'),
    ringArc: document.getElementById('ringArc'),
    ringPctText: document.getElementById('ringPctText'),
    ringSubText: document.getElementById('ringSubText'),
    singleProgressBlock: document.getElementById('singleProgressBlock'),
    progressBar: document.getElementById('progressBar'),
    daysLeftLabel: document.getElementById('daysLeftLabel'),
    daysUsedLabel: document.getElementById('daysUsedLabel'),
    receiptBreakdown: document.getElementById('receiptBreakdown'),
    resaleReceiptBlock: document.getElementById('resaleReceiptBlock'),
    stampOverlay: document.getElementById('stampOverlay'),
    resaleRows: document.getElementById('resaleRows'),
    copyPostBtn: document.getElementById('copyPostBtn'),
    openCardModalBtn: document.getElementById('openCardModalBtn'),

    // Split View
    splitBenchRenewBtn: document.getElementById('splitBenchRenewBtn'),
    splitBenchRemBtn: document.getElementById('splitBenchRemBtn'),
    splitSettleBtn: document.getElementById('splitSettleBtn'),
    splitSettleText: document.getElementById('splitSettleText'),
    splitPriceInput: document.getElementById('splitPriceInput'),
    splitPricePreview: document.getElementById('splitPricePreview'),
    splitCurrencySymbol: document.getElementById('splitCurrencySymbol'),
    splitCurrencyBtn: document.getElementById('splitCurrencyBtn'),
    splitCurrencyText: document.getElementById('splitCurrencyText'),
    splitCycleGrid: document.getElementById('splitCycleGrid'),
    splitCustomCycleToggle: document.getElementById('splitCustomCycleToggle'),
    splitCustomCycleRow: document.getElementById('splitCustomCycleRow'),
    splitCustomCycleInput: document.getElementById('splitCustomCycleInput'),
    splitDatesRow: document.getElementById('splitDatesRow'),
    splitDueDate: document.getElementById('splitDueDate'),
    splitDueDisplay: document.getElementById('splitDueDisplay'),
    splitTradeDate: document.getElementById('splitTradeDate'),
    splitTradeDisplay: document.getElementById('splitTradeDisplay'),
    splitEqualModeBtn: document.getElementById('splitEqualModeBtn'),
    splitWeightedModeBtn: document.getElementById('splitWeightedModeBtn'),
    splitEqualBox: document.getElementById('splitEqualBox'),
    splitWeightedBox: document.getElementById('splitWeightedBox'),
    splitMinusBtn: document.getElementById('splitMinusBtn'),
    splitCountInput: document.getElementById('splitCountInput'),
    splitPlusBtn: document.getElementById('splitPlusBtn'),
    splitMembersList: document.getElementById('splitMembersList'),
    addSplitMemberBtn: document.getElementById('addSplitMemberBtn'),
    splitResultCard: document.getElementById('splitResultCard'),
    splitResultTitle: document.getElementById('splitResultTitle'),
    splitResultCount: document.getElementById('splitResultCount'),
    splitValSymbol: document.getElementById('splitValSymbol'),
    splitValInt: document.getElementById('splitValInt'),
    splitValDec: document.getElementById('splitValDec'),
    splitResultSub: document.getElementById('splitResultSub'),
    splitMemberRows: document.getElementById('splitMemberRows'),
    copyPoolBtn: document.getElementById('copyPoolBtn'),
    openPoolCardBtn: document.getElementById('openPoolCardBtn'),

    // Mobile Sticky Bar
    stickyValuationBar: document.getElementById('stickyValuationBar'),
    stickyJumpBtn: document.getElementById('stickyJumpBtn'),
    stickyAmount: document.getElementById('stickyAmount'),
    stickyDelta: document.getElementById('stickyDelta'),
    stickyMeta: document.getElementById('stickyMeta'),
    stickyCopyBtn: document.getElementById('stickyCopyBtn'),
    stickyCardBtn: document.getElementById('stickyCardBtn'),

    // Currency Popover
    currencyPopoverRoot: document.getElementById('currencyPopoverRoot'),
    currencyBackdrop: document.getElementById('currencyBackdrop'),
    currencyPanel: document.getElementById('currencyPanel'),
    currencyPopoverTitle: document.getElementById('currencyPopoverTitle'),
    refreshRatesBtn: document.getElementById('refreshRatesBtn'),
    refreshRateIcon: document.getElementById('refreshRateIcon'),
    currencySearchInput: document.getElementById('currencySearchInput'),
    customRateRow: document.getElementById('customRateRow'),
    customRateLabel: document.getElementById('customRateLabel'),
    popoverCustomRateInput: document.getElementById('popoverCustomRateInput'),
    restoreLiveRateBtn: document.getElementById('restoreLiveRateBtn'),
    currencyListBox: document.getElementById('currencyListBox'),

    // Export Modal
    exportModal: document.getElementById('exportModal'),
    modalTabCardBtn: document.getElementById('modalTabCardBtn'),
    modalTabPostBtn: document.getElementById('modalTabPostBtn'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    modalPreviewPane: document.getElementById('modalPreviewPane'),
    modalControlsPane: document.getElementById('modalControlsPane'),
    svgPreviewHost: document.getElementById('svgPreviewHost'),
    cardThemeGrid: document.getElementById('cardThemeGrid'),
    cardOptionsGroup: document.getElementById('cardOptionsGroup'),
    postFormatSection: document.getElementById('postFormatSection'),
    postOutputArea: document.getElementById('postOutputArea'),
    modalCopyPostBtn: document.getElementById('modalCopyPostBtn'),
    modalDownloadSvgBtn: document.getElementById('modalDownloadSvgBtn'),
    modalCopyImgBtn: document.getElementById('modalCopyImgBtn'),
    modalDownloadPngBtn: document.getElementById('modalDownloadPngBtn'),

    toastPortal: document.getElementById('toastPortal')
};

window.addEventListener('DOMContentLoaded', () => {
    initTheme();
    loadPersistedState();
    renderAll();
    bindGlobalEvents();
    setupStickyObserver();
    initRates();
});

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
    toastTimer = setTimeout(() => {
        els.toastPortal.classList.remove('show');
    }, 2000);
}

function initTheme() {
    const saved = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = saved ? saved === 'dark' : prefersDark;
    document.documentElement.classList.toggle('dark', isDark);
}

function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
}

function loadPersistedState() {
    const savedCardTheme = localStorage.getItem(STORAGE_CARD_THEME_KEY);
    if (savedCardTheme) {
        state.cardTheme = resolveCardTheme(savedCardTheme).id;
    }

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
                makeMachine({
                    ...m,
                    specOpen: Boolean(m.name || m.tags?.length || Object.values(m.hw || {}).some(Boolean)),
                    moreCycleOpen: m.cycle > 1095 || ![30, 90, 180, 365, 730, 1095].includes(Number(m.cycle)),
                    collapsed: decoded.valuation.machines.length > 2 && idx > 0
                })
            );
            state.valuation = {
                ...base,
                ...decoded.valuation,
                machines,
                resaleOpen: Boolean(
                    decoded.valuation.pricing?.askValue ||
                    decoded.valuation.pricing?.scope === 'per_machine' ||
                    decoded.valuation.fees?.credit ||
                    decoded.valuation.fees?.pushFee ||
                    decoded.valuation.fees?.escrowPct
                ),
                feesOpen: Boolean(
                    decoded.valuation.fees?.credit ||
                    decoded.valuation.fees?.pushFee ||
                    decoded.valuation.fees?.escrowPct
                )
            };
            if (decoded.cardTheme) state.cardTheme = resolveCardTheme(decoded.cardTheme).id;
            state.cardOptions.dailyAutoUpdate = decoded.dailyAutoUpdate;
            state.cardOptions.showOriginalPrice = decoded.showOriginalPrice;
            state.cardOptions.showSpecs = decoded.showSpecs;
            state.cardOptions.showDetails = decoded.showDetails;
            state.cardOptions.showRates = decoded.showRates;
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
            }
        } else {
            // Migrate v2.0.0 localStorage entry seamlessly
            const legacyRaw = localStorage.getItem(STORAGE_LEGACY_V2_KEY);
            if (legacyRaw) {
                const wrapper = JSON.parse(legacyRaw);
                const payload = wrapper?.value ? JSON.parse(wrapper.value) : null;
                if (payload) {
                    const m = makeMachine({
                        id: 'm1',
                        price: payload.price || '',
                        currency: CURRENCY_SYMBOLS[payload.currency] ? payload.currency : 'USD',
                        cycle: Number(payload.cycle) || 365,
                        dueDate: payload.dueDate || addDaysISO(getNowUTC8().date, 365),
                        rate: payload.customRateOverride ? (payload.customRate || '') : ''
                    });
                    state.valuation.machines = [m];
                    if (payload.customRateOverride && payload.customRate && m.currency !== 'CNY') {
                        state.valuation.customRates[m.currency] = payload.customRate;
                    }
                }
            }
        }
    } catch {
        // Ignore corrupted local storage
    }

    try {
        const rawSplit = localStorage.getItem(STORAGE_SPLIT_KEY);
        if (rawSplit) {
            const parsed = JSON.parse(rawSplit);
            if (parsed && typeof parsed === 'object') {
                state.split = { ...makeDefaultSplitState(), ...parsed };
            }
        }
    } catch {
        // Ignore corrupted local storage
    }
}

function persistState() {
    try {
        localStorage.setItem(STORAGE_VAL_KEY, JSON.stringify(state.valuation));
        localStorage.setItem(STORAGE_SPLIT_KEY, JSON.stringify(state.split));
        localStorage.setItem(STORAGE_CARD_THEME_KEY, state.cardTheme);
    } catch {
        // Storage quota ignored
    }
}

async function initRates() {
    try {
        const cachedRaw = localStorage.getItem(STORAGE_RATES_KEY);
        if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw);
            if (parsed?.expiresAt > Date.now() && parsed?.rates) {
                state.ratesInfo = parsed;
                updateNavRatePill();
                recalculateAndRenderResults();
                return;
            }
        }
    } catch {
        // ignore cache error
    }
    await refreshLiveRates(false);
}

async function refreshLiveRates(showFeedback = true) {
    els.refreshRateIcon?.classList.add('spin');
    try {
        let next = null;
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3000);
            const res = await fetch('/api/rates', { signal: controller.signal });
            clearTimeout(timer);
            if (res.ok) {
                const json = await res.json();
                if (json?.rates && !json.isFallback) {
                    next = json;
                }
            }
        } catch {
            // Fall through to client-side sources
        }

        if (!next) {
            next = await fetchBestRates({ timeoutMs: 4000 });
        }

        if (next) {
            state.ratesInfo = next;
            try {
                localStorage.setItem(
                    STORAGE_RATES_KEY,
                    JSON.stringify({ ...next, expiresAt: Date.now() + 12 * 3600_000 })
                );
            } catch {
                // ignore
            }
            if (showFeedback) showToast('汇率已更新');
        } else if (showFeedback) {
            showToast('汇率暂不可用，使用参考汇率');
        }
    } finally {
        els.refreshRateIcon?.classList.remove('spin');
        updateNavRatePill();
        recalculateAndRenderResults();
        if (!els.currencyPopoverRoot.classList.contains('hidden')) {
            renderCurrencyPopoverList();
        }
    }
}

function getPrimaryWatchCurrency() {
    if (state.activeTab === 'split') {
        return state.split.currency === 'CNY' ? 'USD' : state.split.currency;
    }
    const first = state.valuation.machines[0]?.currency || 'USD';
    return first === 'CNY' ? 'USD' : first;
}

function updateNavRatePill() {
    const code = getPrimaryWatchCurrency();
    const hasCustom = Boolean(state.valuation.customRates[code]);
    const rate = getEffectiveRate(code, state.ratesInfo.rates, state.valuation.customRates);

    els.navRateCompact.textContent = `${code} ${rate.toFixed(2)}`;
    els.navRateFull.textContent = `1 ${code} ≈ ¥${rate.toFixed(4)}`;

    els.rateStatusDot.classList.remove('bg-emerald-500', 'bg-amber-500', 'bg-rose-500');
    if (hasCustom) {
        els.rateStatusDot.classList.add('bg-amber-500');
    } else if (state.ratesInfo.isFallback) {
        els.rateStatusDot.classList.add('bg-rose-500');
    } else {
        els.rateStatusDot.classList.add('bg-emerald-500');
    }
}

function switchTab(tab) {
    state.activeTab = tab === 'split' ? 'split' : 'valuation';
    const isVal = state.activeTab === 'valuation';

    els.tabValuationBtn.setAttribute('aria-selected', String(isVal));
    els.tabSplitBtn.setAttribute('aria-selected', String(!isVal));
    els.valuationView.classList.toggle('hidden', !isVal);
    els.splitView.classList.toggle('hidden', isVal);

    updateNavRatePill();
    recalculateAndRenderResults();
    setupStickyObserver();
}

function renderAll() {
    switchTab(state.activeTab);
    renderMachinesList();
    renderResaleControls();
    renderSplitForm();
    updateNavRatePill();
    recalculateAndRenderResults();
}

function formatCollapsedSummary(m) {
    const name = m.name || '未命名';
    const sym = CURRENCY_SYMBOLS[m.currency] || m.currency;
    const priceStr = m.price !== '' ? `${sym}${m.price}` : '--';
    const cycleObj = CYCLE_OPTIONS.find((c) => c.days === Number(m.cycle));
    const cycleStr = cycleObj ? cycleObj.label : `${m.cycle}天`;
    const dueUtc = parseDateUTC(m.dueDate);
    const tradeUtc = parseDateUTC(state.valuation.tradeDate);
    const diff = dueUtc !== null && tradeUtc !== null
        ? Math.max(0, Math.round((dueUtc - tradeUtc) / 86_400_000))
        : 0;
    return `${name} · ${priceStr}/${cycleStr} · ${diff}天`;
}

function renderMachinesList() {
    const machines = state.valuation.machines;
    const isMulti = machines.length >= 2;
    els.addMachineBottomBtn.classList.toggle('hidden', !isMulti);

    els.machinesContainer.innerHTML = machines.map((m, index) => {
        const sym = CURRENCY_SYMBOLS[m.currency] || m.currency;
        const primaryCycles = m.moreCycleOpen ? CYCLE_OPTIONS : CYCLE_OPTIONS.slice(0, 6);
        const isPresetCycle = CYCLE_OPTIONS.some((c) => c.days === Number(m.cycle));
        const dueUtc = parseDateUTC(m.dueDate);
        const tradeUtc = parseDateUTC(state.valuation.tradeDate);
        const currentDiffDays = dueUtc !== null && tradeUtc !== null
            ? Math.max(0, Math.round((dueUtc - tradeUtc) / 86_400_000))
            : 0;

        const specSummary = [m.name, m.hw?.cpu, m.hw?.mem, m.tags?.[0]].filter(Boolean).join(' · ');
        const hasSpecs = Boolean(specSummary);
        const perMachinePricing = isMulti && state.valuation.pricing.scope === 'per_machine';

        const headerHtml = isMulti
            ? `<div class="h-9 flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#E5E0D5] dark:border-zinc-800">
                    <button type="button" data-action="toggle-collapse" data-idx="${index}" class="min-w-0 flex-1 flex items-center gap-2 text-left">
                        <svg class="w-3.5 h-3.5 text-stone-400 shrink-0 transition-transform ${m.collapsed ? '-rotate-90' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                        <span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 font-mono text-[11px] font-bold shrink-0">#${String(index + 1).padStart(2, '0')}</span>
                        <span class="text-xs font-mono tabular-nums text-stone-600 dark:text-zinc-300 truncate">${escapeXml(formatCollapsedSummary(m))}</span>
                    </button>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button" data-action="duplicate-machine" data-idx="${index}" class="h-7 px-2 rounded text-[11px] font-semibold text-stone-500 dark:text-zinc-400 hover:text-amber-600 dark:hover:text-amber-400">复制</button>
                        <button type="button" data-action="remove-machine" data-idx="${index}" class="h-7 px-2 rounded text-[11px] font-semibold text-stone-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-rose-400">删除</button>
                    </div>
               </div>`
            : '';

        const topChipsHtml = `
            <div class="flex items-center justify-between gap-2">
                <button type="button" data-action="toggle-spec" data-idx="${index}"
                        class="h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${hasSpecs
                            ? 'border border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                            : 'border border-dashed border-[#DED8CC] dark:border-zinc-700 text-stone-500 dark:text-zinc-400 hover:border-amber-500 hover:text-amber-600'}">
                    <span class="truncate max-w-[200px]">${escapeXml(hasSpecs ? specSummary : '+ 备注 / 配置')}</span>
                    <svg class="w-3 h-3 shrink-0 transition-transform ${m.specOpen ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                </button>
                ${!isMulti ? `<button type="button" data-action="add-machine" class="h-7 px-2.5 rounded-md border border-dashed border-[#DED8CC] dark:border-zinc-700 text-xs font-medium text-stone-500 dark:text-zinc-400 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400 transition-colors">+ 添加机器</button>` : ''}
            </div>
        `;

        const specDrawerHtml = `
            <div class="collapse-grid" data-open="${m.specOpen ? 'true' : 'false'}">
                <div class="collapse-inner">
                    <div class="pt-2.5 space-y-2.5">
                        <input type="text" list="vendorPresetList" data-field="name" data-idx="${index}" value="${escapeXml(m.name)}" maxlength="32" placeholder="机器名称"
                               class="w-full h-9 px-3 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-medium text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            <input type="text" data-hw="cpu" data-idx="${index}" value="${escapeXml(m.hw?.cpu || '')}" maxlength="12" placeholder="CPU 2C" class="h-9 px-2.5 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                            <input type="text" data-hw="mem" data-idx="${index}" value="${escapeXml(m.hw?.mem || '')}" maxlength="12" placeholder="内存 2G" class="h-9 px-2.5 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                            <input type="text" data-hw="disk" data-idx="${index}" value="${escapeXml(m.hw?.disk || '')}" maxlength="16" placeholder="硬盘 40G" class="h-9 px-2.5 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                            <input type="text" data-hw="traffic" data-idx="${index}" value="${escapeXml(m.hw?.traffic || '')}" maxlength="16" placeholder="流量 1TB" class="h-9 px-2.5 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                            <input type="text" data-hw="bw" data-idx="${index}" value="${escapeXml(m.hw?.bw || '')}" maxlength="12" placeholder="带宽 1Gbps" class="col-span-2 sm:col-span-1 h-9 px-2.5 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5">
                            ${ROUTE_TAG_PRESETS.map((tag) => {
                                const active = m.tags?.includes(tag);
                                return `<button type="button" data-action="toggle-tag" data-idx="${index}" data-tag="${escapeXml(tag)}"
                                                class="h-7 px-2.5 rounded-full text-[11px] font-semibold border transition-colors ${active
                                                    ? 'bg-amber-600 border-amber-600 text-white dark:bg-amber-500 dark:border-amber-500 dark:text-zinc-950'
                                                    : 'bg-[#FAF9F5] border-[#DED8CC] text-stone-600 dark:bg-[#0B0B0E] dark:border-zinc-800 dark:text-zinc-400 hover:border-amber-500'}">${escapeXml(tag)}</button>`;
                            }).join('')}
                            ${(m.tags || []).filter((t) => !ROUTE_TAG_PRESETS.includes(t)).map((tag) => `
                                <button type="button" data-action="toggle-tag" data-idx="${index}" data-tag="${escapeXml(tag)}"
                                        class="h-7 px-2.5 rounded-full text-[11px] font-semibold bg-amber-600 border border-amber-600 text-white dark:bg-amber-500 dark:border-amber-500 dark:text-zinc-950">${escapeXml(tag)} ×</button>
                            `).join('')}
                            <div class="inline-flex items-center">
                                <input type="text" data-custom-tag-idx="${index}" maxlength="14" placeholder="+ 标签"
                                       class="w-20 h-7 px-2 rounded-full border border-dashed border-[#DED8CC] dark:border-zinc-700 bg-transparent text-[11px] text-stone-700 dark:text-zinc-300 focus:border-amber-500 outline-none">
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        const settleCode = state.valuation.settleCurrency;
        const settleSym = CURRENCY_SYMBOLS[settleCode] || settleCode;
        const customMap = { ...state.valuation.customRates };
        if (m.rate) customMap[m.currency] = m.rate;
        const priceNum = Number(m.price) || 0;
        const convertedPreview = roundCents(convertCurrency(priceNum, m.currency, settleCode, state.ratesInfo.rates, customMap));

        const bodyHtml = m.collapsed ? '' : `
            <div class="space-y-3.5">
                ${topChipsHtml}
                ${specDrawerHtml}

                <div class="flex gap-3">
                    <div class="w-[62%]">
                        <div class="flex items-center justify-between mb-1.5 h-4">
                            <label class="text-xs font-bold text-stone-600 dark:text-zinc-400">${m.hasDiffRenewal ? '购买价格' : '续费金额'}</label>
                            <span data-preview-idx="${index}" class="text-[11px] font-mono tabular-nums text-[#8C857B] dark:text-zinc-500">≈ ${escapeXml(settleSym)}${convertedPreview.toFixed(2)}</span>
                        </div>
                        <div class="relative">
                            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-base font-mono text-[#8C857B] dark:text-zinc-500 pointer-events-none">${escapeXml(sym)}</span>
                            <input type="number" data-field="price" data-idx="${index}" value="${escapeXml(m.price)}" min="0" step="0.01" inputmode="decimal" placeholder="0.00"
                                   class="w-full h-10 md:h-11 pl-9 pr-3 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-base md:text-lg font-mono font-semibold text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none transition-colors">
                        </div>
                    </div>

                    <div class="w-[38%]">
                        <div class="flex items-center justify-between mb-1.5 h-4">
                            <span class="text-xs font-bold text-stone-600 dark:text-zinc-400">币种</span>
                        </div>
                        <button type="button" data-action="pick-machine-currency" data-idx="${index}" role="combobox"
                                class="w-full h-10 md:h-11 px-3 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-sm font-mono font-semibold text-stone-900 dark:text-zinc-100 flex items-center justify-between hover:border-amber-500/60 transition-colors">
                            <span class="truncate">${escapeXml(m.currency)}</span>
                            <svg class="w-3.5 h-3.5 text-stone-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                        </button>
                    </div>
                </div>

                <div class="flex items-center justify-between -mt-2">
                    <span class="text-[11px] font-mono text-[#8C857B] dark:text-zinc-500">${m.rate ? `1 ${m.currency} = ¥${Number(m.rate).toFixed(4)}` : ''}</span>
                    <button type="button" role="switch" aria-checked="${m.hasDiffRenewal ? 'true' : 'false'}" data-action="toggle-diff-renew" data-idx="${index}"
                            class="text-[11px] font-semibold transition-colors ${m.hasDiffRenewal ? 'text-amber-600 dark:text-amber-400' : 'text-[#8C857B] dark:text-zinc-500 hover:text-amber-500'}">
                        续费价不同
                    </button>
                </div>

                ${m.hasDiffRenewal ? `
                <div class="flex items-center gap-3">
                    <label class="text-xs font-bold text-stone-600 dark:text-zinc-400 shrink-0">续费价格</label>
                    <div class="relative flex-1">
                        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-[#8C857B] dark:text-zinc-500 pointer-events-none">${escapeXml(sym)}</span>
                        <input type="number" data-field="renewPrice" data-idx="${index}" value="${escapeXml(m.renewPrice)}" min="0" step="0.01" inputmode="decimal" placeholder="0.00"
                               class="w-full h-9 pl-8 pr-3 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-sm font-mono font-semibold text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                    </div>
                </div>` : ''}

                <div>
                    <div class="flex items-center justify-between mb-1.5">
                        <span class="text-xs font-bold text-stone-600 dark:text-zinc-400">付款周期</span>
                        <button type="button" data-action="toggle-more-cycle" data-idx="${index}"
                                class="text-[11px] font-medium text-[#8C857B] dark:text-zinc-500 hover:text-amber-500">
                            ${m.moreCycleOpen ? '收起周期' : '更多 / 自定义'}
                        </button>
                    </div>
                    <div class="grid grid-cols-3 sm:grid-cols-6 gap-1.5 md:gap-2">
                        ${primaryCycles.map((opt) => {
                            const active = Number(m.cycle) === opt.days;
                            return `<button type="button" data-action="set-cycle" data-idx="${index}" data-days="${opt.days}"
                                            class="h-9 md:h-10 rounded-lg border text-xs transition-all ${active
                                                ? 'bg-amber-600 border-amber-600 text-white font-semibold dark:bg-amber-500 dark:border-amber-500 dark:text-zinc-950 font-bold'
                                                : 'bg-[#F3EFE6] border-[#DED8CC] text-stone-600 hover:bg-[#EAE4D7] dark:bg-[#0B0B0E] dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-600'}">${opt.label}</button>`;
                        }).join('')}
                    </div>
                    ${m.moreCycleOpen ? `
                    <div class="mt-2 flex items-center gap-2">
                        <input type="number" data-field="customCycle" data-idx="${index}" value="${!isPresetCycle ? escapeXml(String(m.cycle)) : ''}" min="1" max="3650" placeholder="自定义天数"
                               class="w-32 h-9 px-2.5 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                        <span class="text-xs text-stone-500 dark:text-zinc-400">天</span>
                    </div>` : ''}
                </div>

                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <div class="flex items-center justify-between mb-1.5 h-5 gap-1">
                            <span class="text-xs font-bold text-stone-600 dark:text-zinc-400 truncate">${m.daysInputMode ? '剩余天数' : '到期日期'}</span>
                            <div class="flex items-center gap-1 shrink-0">
                                ${index === 0 ? `<button type="button" data-action="toggle-exact-time" class="h-5 px-1.5 rounded text-[10px] font-semibold border transition-colors ${state.valuation.useExactTime ? 'border-amber-500 text-amber-600 dark:text-amber-400 bg-amber-500/10' : 'border-[#DED8CC] dark:border-zinc-700 text-[#8C857B] dark:text-zinc-500'}">时分</button>` : ''}
                                <button type="button" data-action="toggle-days-mode" data-idx="${index}" class="h-5 px-1.5 rounded text-[10px] font-semibold border border-[#DED8CC] dark:border-zinc-700 text-[#8C857B] dark:text-zinc-400 hover:border-amber-500 hover:text-amber-500">
                                    ${m.daysInputMode ? '⇄ 日期' : '⇄ 天数'}
                                </button>
                            </div>
                        </div>

                        ${m.daysInputMode ? `
                        <div class="relative">
                            <input type="number" data-field="remainingDaysInput" data-idx="${index}" value="${currentDiffDays}" min="0" max="36500" inputmode="numeric"
                                   class="w-full h-10 px-3 pr-9 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-sm font-mono font-semibold text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                            <span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#8C857B] dark:text-zinc-500 pointer-events-none">天</span>
                        </div>` : `
                        <div class="relative date-input-wrapper">
                            <div class="date-display w-full h-10 px-3 pr-9 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono font-medium text-stone-900 dark:text-zinc-200 flex items-center">
                                <span data-due-display="${index}" class="date-display-value">${formatDateDisplay(m.dueDate)}</span>
                            </div>
                            <span class="date-input-icon absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 dark:text-zinc-400 pointer-events-none">
                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 2v4m8-4v4M3 10h18M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z"/></svg>
                            </span>
                            <input type="date" data-field="dueDate" data-idx="${index}" value="${escapeXml(m.dueDate)}" class="date-native absolute inset-0 w-full h-full opacity-0 cursor-pointer">
                        </div>`}

                        ${state.valuation.useExactTime ? `
                        <input type="time" data-field="dueTime" data-idx="${index}" value="${escapeXml(m.dueTime || '00:00')}"
                               class="mt-1.5 w-full h-8 px-2.5 rounded-md border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-800 dark:text-zinc-200 focus:border-amber-500 outline-none">` : ''}
                    </div>

                    <div>
                        <div class="flex items-center justify-between mb-1.5 h-5">
                            <span class="text-xs font-bold text-stone-600 dark:text-zinc-400">交易日期</span>
                        </div>
                        <div class="relative date-input-wrapper">
                            <div class="date-display w-full h-10 px-3 pr-9 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono font-medium text-stone-900 dark:text-zinc-200 flex items-center">
                                <span data-trade-display class="date-display-value">${formatDateDisplay(state.valuation.tradeDate)}</span>
                            </div>
                            <span class="date-input-icon absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 dark:text-zinc-400 pointer-events-none">
                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 2v4m8-4v4M3 10h18M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z"/></svg>
                            </span>
                            <input type="date" data-field="tradeDate" value="${escapeXml(state.valuation.tradeDate)}" class="date-native absolute inset-0 w-full h-full opacity-0 cursor-pointer">
                        </div>

                        ${state.valuation.useExactTime && index === 0 ? `
                        <input type="time" data-field="tradeTime" value="${escapeXml(state.valuation.tradeTime || '00:00')}"
                               class="mt-1.5 w-full h-8 px-2.5 rounded-md border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-800 dark:text-zinc-200 focus:border-amber-500 outline-none">` : ''}
                    </div>
                </div>

                ${perMachinePricing ? `
                <div class="flex items-center gap-3 pt-1">
                    <label class="text-xs font-bold text-stone-600 dark:text-zinc-400 shrink-0">单台售价</label>
                    <div class="relative flex-1">
                        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#8C857B]">${escapeXml(settleSym)}</span>
                        <input type="number" data-field="itemAsk" data-idx="${index}" value="${escapeXml(m.itemAsk || '')}" min="0" step="0.01" placeholder="留空按剩余价值"
                               class="w-full h-9 pl-7 pr-3 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                    </div>
                </div>` : ''}
            </div>
        `;

        return `<div class="${isMulti ? 'rounded-xl border border-[#E5E0D5] dark:border-zinc-800 bg-[#FAF9F5] dark:bg-[#1A1A1F] p-3.5' : ''}">${headerHtml}${bodyHtml}</div>`;
    }).join('');
}

function renderResaleControls() {
    const v = state.valuation;
    const isMulti = v.machines.length >= 2;
    els.resaleDrawer.setAttribute('data-open', v.resaleOpen ? 'true' : 'false');
    els.resaleChevron.classList.toggle('rotate-180', v.resaleOpen);
    els.resaleToggleBtn.setAttribute('aria-expanded', String(v.resaleOpen));

    els.feesDrawer.setAttribute('data-open', v.feesOpen ? 'true' : 'false');
    els.feesToggleBtn.setAttribute('aria-expanded', String(v.feesOpen));

    els.perMachineScopeBtn.classList.toggle('hidden', !isMulti);
    const isPerMachine = isMulti && v.pricing.scope === 'per_machine';

    document.querySelectorAll('.ask-mode-btn').forEach((btn) => {
        const active = !isPerMachine && btn.dataset.askMode === v.pricing.askMode;
        btn.className = `ask-mode-btn h-7 px-2.5 rounded-md text-[11px] font-bold transition-all ${active
            ? 'bg-white text-stone-900 shadow-sm dark:bg-[#141417] dark:text-amber-400'
            : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'}`;
    });

    els.perMachineScopeBtn.className = `${isMulti ? '' : 'hidden'} h-7 px-2.5 rounded-md text-[11px] font-bold transition-all ${isPerMachine
        ? 'bg-white text-stone-900 shadow-sm dark:bg-[#141417] dark:text-amber-400'
        : 'text-stone-600 dark:text-zinc-400'}`;

    els.floorIntBtn.setAttribute('aria-pressed', String(v.pricing.floorInteger));
    els.floorIntBtn.className = `h-7 px-2.5 rounded-md border text-[11px] font-semibold transition-colors ${v.pricing.floorInteger
        ? 'bg-amber-600 border-amber-600 text-white dark:bg-amber-500 dark:border-amber-500 dark:text-zinc-950'
        : 'border-[#DED8CC] dark:border-zinc-700 text-stone-600 dark:text-zinc-400 hover:border-amber-500'}`;

    const sym = CURRENCY_SYMBOLS[v.settleCurrency] || v.settleCurrency;
    els.settleCurrencyText.textContent = `结算 ${v.settleCurrency}`;
    els.askInputCol.classList.toggle('hidden', isPerMachine);
    els.perMachineTip.classList.toggle('hidden', !isPerMachine);

    if (v.pricing.askMode === 'premium_pct') {
        els.askInputPrefix.textContent = '±';
        els.askInputSuffix.classList.remove('hidden');
        els.askValueInput.placeholder = '溢价比例';
    } else if (v.pricing.askMode === 'premium_amount') {
        els.askInputPrefix.textContent = '±';
        els.askInputSuffix.classList.add('hidden');
        els.askValueInput.placeholder = `溢价金额 (${sym})`;
    } else {
        els.askInputPrefix.textContent = sym;
        els.askInputSuffix.classList.add('hidden');
        els.askValueInput.placeholder = '期望售价';
    }
    if (document.activeElement !== els.askValueInput) {
        els.askValueInput.value = v.pricing.askValue ?? '';
    }

    if (document.activeElement !== els.creditInput) els.creditInput.value = v.fees.credit ?? '';
    els.creditCurrencyText.textContent = v.fees.creditCurrency || v.settleCurrency;
    if (document.activeElement !== els.pushFeeInput) els.pushFeeInput.value = v.fees.pushFee ?? '';
    els.pushCurrencyBtn.textContent = v.fees.pushCurrency || v.settleCurrency;
    els.pushPayerBtn.textContent = PAYER_LABELS[v.fees.pushPayer] || '买家付';
    if (document.activeElement !== els.escrowPctInput) els.escrowPctInput.value = v.fees.escrowPct ?? '';
    els.escrowPayerBtn.textContent = PAYER_LABELS[v.fees.escrowPayer] || '买家付';
}

function renderSplitForm() {
    const s = state.split;
    const isRem = s.benchmark === 'remaining';

    els.splitBenchRenewBtn.className = `h-8 px-3 rounded-md text-xs font-bold transition-all ${!isRem
        ? 'bg-white text-stone-900 shadow-sm dark:bg-[#141417] dark:text-amber-400'
        : 'text-stone-600 dark:text-zinc-400'}`;
    els.splitBenchRemBtn.className = `h-8 px-3 rounded-md text-xs font-bold transition-all ${isRem
        ? 'bg-white text-stone-900 shadow-sm dark:bg-[#141417] dark:text-amber-400'
        : 'text-stone-600 dark:text-zinc-400'}`;

    els.splitSettleText.textContent = `结算 ${s.settleCurrency}`;
    els.splitCurrencySymbol.textContent = CURRENCY_SYMBOLS[s.currency] || s.currency;
    els.splitCurrencyText.textContent = s.currency;
    if (document.activeElement !== els.splitPriceInput) els.splitPriceInput.value = s.price ?? '';

    const gridCycles = CYCLE_OPTIONS.slice(0, 6);
    els.splitCycleGrid.innerHTML = gridCycles.map((opt) => {
        const active = Number(s.cycle) === opt.days;
        return `<button type="button" data-split-cycle="${opt.days}"
                        class="h-9 rounded-lg border text-xs transition-all ${active
                            ? 'bg-amber-600 border-amber-600 text-white font-semibold dark:bg-amber-500 dark:border-amber-500 dark:text-zinc-950 font-bold'
                            : 'bg-[#F3EFE6] border-[#DED8CC] text-stone-600 hover:bg-[#EAE4D7] dark:bg-[#0B0B0E] dark:border-zinc-800 dark:text-zinc-400'}">${opt.label}</button>`;
    }).join('');

    const isPreset = gridCycles.some((c) => c.days === Number(s.cycle));
    const showCustom = s.customCycleOpen || !isPreset;
    els.splitCustomCycleRow.classList.toggle('hidden', !showCustom);
    if (showCustom && document.activeElement !== els.splitCustomCycleInput) {
        els.splitCustomCycleInput.value = !isPreset ? String(s.cycle) : '';
    }

    els.splitDatesRow.classList.toggle('hidden', !isRem);
    els.splitDueDate.value = s.dueDate;
    els.splitTradeDate.value = s.tradeDate;
    els.splitDueDisplay.textContent = formatDateDisplay(s.dueDate);
    els.splitTradeDisplay.textContent = formatDateDisplay(s.tradeDate);

    const isWeighted = s.method === 'weighted';
    els.splitEqualModeBtn.className = `h-8 rounded-md text-xs font-bold transition-all ${!isWeighted
        ? 'bg-white text-stone-900 shadow-sm dark:bg-[#141417] dark:text-amber-400'
        : 'text-stone-600 dark:text-zinc-400'}`;
    els.splitWeightedModeBtn.className = `h-8 rounded-md text-xs font-bold transition-all ${isWeighted
        ? 'bg-white text-stone-900 shadow-sm dark:bg-[#141417] dark:text-amber-400'
        : 'text-stone-600 dark:text-zinc-400'}`;

    els.splitEqualBox.classList.toggle('hidden', isWeighted);
    els.splitWeightedBox.classList.toggle('hidden', !isWeighted);
    if (document.activeElement !== els.splitCountInput) {
        els.splitCountInput.value = String(s.memberCount || 4);
    }

    if (isWeighted) {
        els.splitMembersList.innerHTML = (s.members || []).map((mem, idx) => `
            <div class="flex items-center gap-1.5">
                <input type="text" data-member-field="name" data-midx="${idx}" value="${escapeXml(mem.name)}" maxlength="20" placeholder="成员"
                       class="w-24 h-9 px-2.5 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                <input type="number" data-member-field="weight" data-midx="${idx}" value="${escapeXml(String(mem.weight))}" min="0" step="0.1" placeholder="份额"
                       class="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                <input type="number" data-member-field="days" data-midx="${idx}" value="${escapeXml(String(mem.days ?? s.cycle))}" min="0" max="3650" placeholder="天"
                       class="w-16 h-9 px-2 rounded-lg border border-[#DED8CC] dark:border-zinc-800 bg-white dark:bg-[#0B0B0E] text-xs font-mono text-stone-900 dark:text-zinc-100 focus:border-amber-500 outline-none">
                <button type="button" data-remove-member="${idx}" class="w-9 h-9 rounded-lg border border-[#DED8CC] dark:border-zinc-800 text-stone-400 hover:text-red-500 flex items-center justify-center shrink-0">×</button>
            </div>
        `).join('');
    }
}

function buildInlineStampHtml(portfolio) {
    const sym = portfolio.settleSymbol;
    let label = '平价';
    let colorClass = 'text-slate-700 dark:text-amber-400';
    if (portfolio.askDelta >= 0.01) {
        label = '溢价';
        colorClass = 'text-[#D93829] dark:text-rose-400';
    } else if (portfolio.askDelta <= -0.01) {
        label = '折价';
        colorClass = 'text-emerald-600 dark:text-emerald-400';
    }
    const sign = portfolio.askDelta >= 0.01 ? '+' : portfolio.askDelta <= -0.01 ? '-' : '';
    const deltaStr = `${sign}${sym}${Math.abs(portfolio.askDelta).toFixed(2)}`;
    const pctStr = portfolio.totalValue > 0 && portfolio.askPremiumPct !== null
        ? `${portfolio.askDelta >= 0.01 ? '+' : ''}${portfolio.askPremiumPct.toFixed(1)}%`
        : '--';

    return `
    <svg width="84" height="84" viewBox="0 0 100 100" class="${colorClass}" aria-hidden="true">
        <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" stroke-width="2.6" stroke-dasharray="56 1.8 28 1.2 74 2"/>
        <circle cx="50" cy="50" r="39.5" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2.5" stroke-opacity="0.85"/>
        <line x1="12" y1="36" x2="88" y2="36" stroke="currentColor" stroke-width="1" stroke-opacity="0.65"/>
        <line x1="12" y1="66" x2="88" y2="66" stroke="currentColor" stroke-width="1" stroke-opacity="0.65"/>
        <text x="50" y="27.5" text-anchor="middle" class="font-mono" font-size="7.2" font-weight="600" fill="currentColor">${escapeXml(portfolio.tradeDate)}</text>
        <text x="50" y="51.5" text-anchor="middle" font-size="16.5" font-weight="800" letter-spacing="3" fill="currentColor">${label}</text>
        <text x="50" y="62.5" text-anchor="middle" class="font-mono" font-size="9.2" font-weight="700" fill="currentColor">${escapeXml(deltaStr)}</text>
        <text x="50" y="78.5" text-anchor="middle" class="font-mono" font-size="8.5" font-weight="700" fill="currentColor">${escapeXml(pctStr)}</text>
    </svg>`;
}

function recalculateAndRenderResults() {
    // 1. Valuation Result
    latestPortfolio = calculatePortfolioValuation(state.valuation, state.ratesInfo.rates);
    const p = latestPortfolio;
    const sym = p.settleSymbol;
    const active = p.activeMachines;
    const isMulti = active.length >= 2;

    p.allMachines.forEach((machine, idx) => {
        const previewEl = document.querySelector(`[data-preview-idx="${idx}"]`);
        if (previewEl) {
            previewEl.textContent = `≈ ${sym}${machine.buySettle.toFixed(2)}`;
        }
    });

    els.receiptTradeDate.textContent = p.tradeDate;
    const valStr = p.totalValue.toFixed(2);
    const [intPart, decPart] = valStr.split('.');
    els.valSymbol.textContent = sym;
    els.valInt.textContent = intPart;
    els.valDec.textContent = `.${decPart}`;

    if (!isMulti) {
        const m = active[0] || p.allMachines[0];
        const isExp = Boolean(m?.isExpired);
        els.expiredBadge.classList.toggle('hidden', !isExp);
        els.ringBox.classList.remove('hidden');
        els.singleProgressBlock.classList.remove('hidden');

        if (m) {
            const origText = m.currency !== p.settleCurrency
                ? ` · 原币 ${(CURRENCY_SYMBOLS[m.currency] || '')}${m.remainingOrig.toFixed(2)}`
                : '';
            els.valSubLine.textContent = `占总价 ${m.progress.toFixed(1)}%${origText} · 日均 ${sym}${m.dailySettle.toFixed(2)}`;

            const circ = 163.3628;
            const vis = Math.min(100, Math.max(0, m.visualProgress));
            const offset = circ * (1 - vis / 100);
            els.ringArc.style.strokeDashoffset = String(offset);
            els.ringArc.style.strokeOpacity = vis <= 0.1 ? '0' : '1';
            els.ringArc.classList.remove('text-emerald-600', 'dark:text-emerald-500', 'text-amber-600', 'dark:text-amber-400', 'text-red-600', 'dark:text-rose-400');
            if (isExp) {
                els.ringArc.classList.add('text-red-600', 'dark:text-rose-400');
            } else if (m.progress <= 15) {
                els.ringArc.classList.add('text-amber-600', 'dark:text-amber-400');
            } else {
                els.ringArc.classList.add('text-emerald-600', 'dark:text-emerald-500');
            }
            els.ringPctText.textContent = isExp ? '0.0%' : `${vis.toFixed(1)}%`;
            els.ringSubText.textContent = isExp ? '到期' : '剩余';

            els.progressBar.style.width = `${vis}%`;
            els.daysLeftLabel.textContent = isExp
                ? '已到期'
                : (m.useExactTime && m.hoursRemaining > 0
                    ? `剩余 ${m.daysRemaining} 天 ${m.hoursRemaining} 小时`
                    : (m.useExactTime && m.minutesRemaining > 0
                        ? `剩余 ${m.minutesRemaining} 分钟`
                        : `剩余 ${m.daysRemaining} 天`));
            els.daysUsedLabel.textContent = `已用 ${m.usedDays} / ${m.baseDays} 天`;

            const origRowVal = m.hasDiffRenewal
                ? `首 ${(CURRENCY_SYMBOLS[m.currency] || '')}${m.buyOrig.toFixed(2)} · 续 ${(CURRENCY_SYMBOLS[m.currency] || '')}${m.renewOrig.toFixed(2)}/${m.cycleLabel}`
                : `${(CURRENCY_SYMBOLS[m.currency] || '')}${m.buyOrig.toFixed(2)} / ${m.cycleLabel} (≈ ${sym}${m.buySettle.toFixed(2)})`;
            const rows = [
                { k: m.hasDiffRenewal ? '价格规格' : '购买原价', v: origRowVal, warn: m.hasDiffRenewal && m.renewOrig > m.buyOrig },
                { k: '到期时间', v: m.useExactTime ? `${m.dueDate} ${m.dueTime}` : m.dueDate },
                { k: '日均成本', v: `${sym}${m.dailySettle.toFixed(2)} / 天` },
                { k: '剩余 / 总长', v: `${m.daysRemaining} / ${m.baseDays} 天` }
            ];
            if (p.creditSettle > 0) rows.push({ k: '附带余额', v: `${sym}${p.creditSettle.toFixed(2)}` });
            els.receiptBreakdown.innerHTML = rows.map((r) => `
                <div class="flex items-center justify-between gap-2">
                    <span class="text-stone-600 dark:text-zinc-400 shrink-0">${escapeXml(r.k)}</span>
                    <span class="font-mono tabular-nums font-semibold text-right truncate ${r.warn ? 'text-amber-600 dark:text-amber-400' : 'text-stone-900 dark:text-zinc-100'}">${escapeXml(r.v)}</span>
                </div>
            `).join('');
        }
    } else {
        els.expiredBadge.classList.add('hidden');
        els.ringBox.classList.add('hidden');
        els.singleProgressBlock.classList.add('hidden');
        els.valSubLine.textContent = `共 ${active.length} 台 · 原价 ${sym}${p.totalBuySettle.toFixed(2)} · 日均 ${sym}${p.totalDailySettle.toFixed(2)}`;

        const rowsHtml = p.allMachines.map((m, idx) => {
            const name = m.name || `服务器 ${idx + 1}`;
            if (!m.isComplete) {
                return `<div class="flex items-center justify-between text-[#8C857B] dark:text-zinc-500"><span>${escapeXml(name)}</span><span class="font-mono">待填</span></div>`;
            }
            return `<div class="flex items-center justify-between gap-2">
                <div class="min-w-0">
                    <div class="font-semibold text-stone-800 dark:text-zinc-200 truncate">${escapeXml(name)}</div>
                    <div class="text-[10px] font-mono text-[#8C857B] dark:text-zinc-500">${escapeXml(m.cycleLabel)} · ${m.isExpired ? '到期' : `${m.daysRemaining}天`}</div>
                </div>
                <span class="font-mono tabular-nums font-bold text-stone-900 dark:text-zinc-100 shrink-0">${sym}${m.remainingSettle.toFixed(2)}</span>
            </div>`;
        }).join('');
        const creditLine = p.creditSettle > 0
            ? `<div class="flex items-center justify-between pt-1 border-t border-dashed border-[#DDD6C8] dark:border-[#27272E]"><span class="text-stone-600 dark:text-zinc-400">附带余额</span><span class="font-mono font-bold">${sym}${p.creditSettle.toFixed(2)}</span></div>`
            : '';
        els.receiptBreakdown.innerHTML = rowsHtml + creditLine;
    }

    // Resale comparison & Stamp
    if (p.hasAsk) {
        els.resaleReceiptBlock.classList.remove('hidden');
        const sign = p.askDelta >= 0.01 ? '+' : p.askDelta <= -0.01 ? '-' : '';
        const deltaBadge = p.askDelta >= 0.01
            ? `溢价 +${sym}${p.askDelta.toFixed(2)}`
            : p.askDelta <= -0.01
                ? `折价 -${sym}${Math.abs(p.askDelta).toFixed(2)}`
                : '平价';
        const pctStr = p.askPremiumPct !== null
            ? ` ${p.askDelta >= 0.01 ? '+' : ''}${p.askPremiumPct.toFixed(1)}%`
            : '';
        const deltaColor = p.askDelta >= 0.01
            ? 'text-red-700 dark:text-rose-400'
            : p.askDelta <= -0.01
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-700 dark:text-amber-400';

        const rRows = [
            { k: '明盘售价', v: `${sym}${p.askPrice.toFixed(2)}`, cls: 'text-stone-900 dark:text-zinc-100 font-bold' },
            { k: '剩余价值', v: `${sym}${p.totalValue.toFixed(2)}`, cls: 'text-stone-600 dark:text-zinc-400' },
            { k: deltaBadge.slice(0, 2), v: `${sign}${sym}${Math.abs(p.askDelta).toFixed(2)}${pctStr}`, cls: `${deltaColor} font-bold` }
        ];
        if (p.pushSettle > 0 || p.escrowSettle > 0) {
            rRows.push({ k: '买家实付', v: `${sym}${p.buyerTotal.toFixed(2)}`, cls: 'text-stone-900 dark:text-zinc-100 font-semibold' });
            rRows.push({ k: '卖家实收', v: `${sym}${p.sellerNet.toFixed(2)}`, cls: p.sellerNet < 0 ? 'text-red-600 dark:text-rose-400 font-bold' : 'text-stone-900 dark:text-zinc-100 font-semibold' });
        }

        els.resaleRows.innerHTML = rRows.map((row) => `
            <div class="flex items-center justify-between gap-2">
                <span class="text-stone-600 dark:text-zinc-400">${escapeXml(row.k)}</span>
                <span class="font-mono tabular-nums ${row.cls}">${escapeXml(row.v)}</span>
            </div>
        `).join('');
        els.stampOverlay.innerHTML = buildInlineStampHtml(p);
        els.resaleSummaryBadge.textContent = `售价 ${sym}${p.askPrice.toFixed(2)} · ${deltaBadge}`;
        els.resaleSummaryBadge.className = `font-mono text-[11px] font-bold ${deltaColor}`;
    } else {
        els.resaleReceiptBlock.classList.add('hidden');
        els.stampOverlay.innerHTML = '';
        els.resaleSummaryBadge.textContent = '+ 售价 / 溢价';
        els.resaleSummaryBadge.className = 'font-mono text-[11px] font-medium text-[#8C857B] dark:text-zinc-500';
    }

    // 2. Split Result
    latestPool = calculatePoolShares(state.split, state.ratesInfo.rates, state.valuation.customRates);
    const sp = latestPool;
    const sSym = sp.settleSymbol;
    const splitSettlePreview = roundCents(
        convertCurrency(Number(state.split.price) || 0, state.split.currency, state.split.settleCurrency, state.ratesInfo.rates, state.valuation.customRates)
    );
    els.splitPricePreview.textContent = `≈ ${sSym}${splitSettlePreview.toFixed(2)}`;

    const heroAmount = sp.method === 'equal' && sp.members.length > 0
        ? sp.members[0].amountSettle
        : sp.totalSettle;
    const [sInt, sDec] = heroAmount.toFixed(2).split('.');
    els.splitResultTitle.textContent = sp.method === 'equal' ? '人均应付' : '分摊合计';
    els.splitResultCount.textContent = `${sp.members.length} 人`;
    els.splitValSymbol.textContent = sSym;
    els.splitValInt.textContent = sInt;
    els.splitValDec.textContent = `.${sDec}`;
    els.splitResultSub.textContent = sp.benchmark === 'remaining'
        ? `剩余价值 ${sSym}${sp.totalSettle.toFixed(2)}（${sp.remainingMeta?.daysRemaining || 0} 天）`
        : `周期总额 ${sSym}${sp.totalSettle.toFixed(2)} / ${sp.cycleLabel}`;

    els.splitMemberRows.innerHTML = sp.members.map((m) => `
        <div class="flex items-center justify-between gap-2">
            <span class="text-stone-700 dark:text-zinc-300 truncate">${escapeXml(m.name)} <span class="text-[11px] font-mono text-[#8C857B]">(${m.sharePct.toFixed(1)}%)</span></span>
            <span class="font-mono tabular-nums font-bold text-stone-900 dark:text-zinc-100 shrink-0">${sSym}${m.amountSettle.toFixed(2)}</span>
        </div>
    `).join('');

    // 3. Mobile Sticky Bar Sync
    updateStickyBarContent();

    // 4. Live Export Modal Refresh if Open
    if (!els.exportModal.classList.contains('hidden')) {
        refreshExportModalContent();
    }
}

function updateStickyBarContent() {
    if (state.activeTab === 'split' && latestPool) {
        const sp = latestPool;
        const amt = sp.method === 'equal' && sp.members.length > 0 ? sp.members[0].amountSettle : sp.totalSettle;
        els.stickyAmount.textContent = `${sp.settleSymbol}${amt.toFixed(2)}`;
        els.stickyDelta.classList.add('hidden');
        els.stickyMeta.textContent = `${sp.members.length} 人 · 总计 ${sp.settleSymbol}${sp.totalSettle.toFixed(2)} ▾`;
        els.stickyCopyBtn.textContent = '复制账单';
        return;
    }

    if (!latestPortfolio) return;
    const p = latestPortfolio;
    const sym = p.settleSymbol;
    els.stickyCopyBtn.textContent = '复制帖子';

    if (p.hasAsk) {
        els.stickyAmount.textContent = `${sym}${p.askPrice.toFixed(2)}`;
        els.stickyDelta.classList.remove('hidden', 'text-red-600', 'dark:text-rose-400', 'text-emerald-600', 'dark:text-emerald-400');
        const sign = p.askDelta >= 0.01 ? '+' : p.askDelta <= -0.01 ? '-' : '';
        els.stickyDelta.textContent = `${sign}${sym}${Math.abs(p.askDelta).toFixed(2)}`;
        els.stickyDelta.classList.add(
            p.askDelta >= 0.01 ? 'text-red-600' : 'text-emerald-600',
            p.askDelta >= 0.01 ? 'dark:text-rose-400' : 'dark:text-emerald-400'
        );
    } else {
        els.stickyAmount.textContent = `${sym}${p.totalValue.toFixed(2)}`;
        els.stickyDelta.classList.add('hidden');
    }

    if (p.activeMachines.length >= 2) {
        els.stickyMeta.textContent = `${p.activeMachines.length} 台 · 价值 ${sym}${p.totalValue.toFixed(2)} ▾`;
    } else {
        const m = p.activeMachines[0] || p.allMachines[0];
        els.stickyMeta.textContent = m
            ? `${m.isExpired ? '已到期' : `剩 ${m.daysRemaining} 天`} · ${m.progress.toFixed(1)}% ▾`
            : '0 天 ▾';
    }
}

let stickyObserver = null;
function setupStickyObserver() {
    if (stickyObserver) stickyObserver.disconnect();
    const target = state.activeTab === 'split' ? els.splitResultCard : els.resultCard;
    if (!target || typeof IntersectionObserver === 'undefined') return;

    stickyObserver = new IntersectionObserver(
        (entries) => {
            receiptOutOfView = !entries[0]?.isIntersecting;
            syncStickyBarVisibility();
        },
        { threshold: 0.12, rootMargin: '0px 0px -56px 0px' }
    );
    stickyObserver.observe(target);
}

function syncStickyBarVisibility() {
    const show = receiptOutOfView && !keyboardOpen && els.exportModal.classList.contains('hidden');
    els.stickyValuationBar.classList.toggle('visible', show);
}

// Currency & Custom Rate Popover
function openCurrencyPopover(anchorEl, target) {
    currencyPopoverTarget = target;
    const activeCode = getTargetCurrentCurrency(target);
    const titleMap = {
        nav: '汇率与常用币种',
        settle: '结算币种',
        splitSettle: '结算币种',
        credit: '余额币种',
        push: 'Push 费币种',
        splitCurrency: '总费用币种'
    };
    els.currencyPopoverTitle.textContent = target?.type === 'machine' ? '购买币种' : (titleMap[target?.type] || '选择币种');
    els.currencySearchInput.value = '';
    syncPopoverCustomRateRow(activeCode);
    renderCurrencyPopoverList();

    els.currencyPopoverRoot.classList.remove('hidden');

    if (window.innerWidth >= 640 && anchorEl) {
        const rect = anchorEl.getBoundingClientRect();
        const panelW = 288;
        const left = Math.min(window.innerWidth - panelW - 12, Math.max(12, rect.left));
        const spaceBelow = window.innerHeight - rect.bottom;
        els.currencyPanel.style.left = `${left}px`;
        els.currencyPanel.style.right = 'auto';
        if (spaceBelow >= 280) {
            els.currencyPanel.style.top = `${rect.bottom + 6}px`;
            els.currencyPanel.style.bottom = 'auto';
        } else {
            els.currencyPanel.style.top = 'auto';
            els.currencyPanel.style.bottom = `${window.innerHeight - rect.top + 6}px`;
        }
    } else {
        els.currencyPanel.style.left = '';
        els.currencyPanel.style.right = '';
        els.currencyPanel.style.top = '';
        els.currencyPanel.style.bottom = '';
    }

    setTimeout(() => els.currencySearchInput.focus(), 30);
}

function closeCurrencyPopover() {
    els.currencyPopoverRoot.classList.add('hidden');
    currencyPopoverTarget = null;
}

function getTargetCurrentCurrency(target) {
    if (!target) return 'USD';
    if (target.type === 'nav') return getPrimaryWatchCurrency();
    if (target.type === 'machine') return state.valuation.machines[target.idx]?.currency || 'USD';
    if (target.type === 'settle') return state.valuation.settleCurrency;
    if (target.type === 'credit') return state.valuation.fees.creditCurrency || state.valuation.settleCurrency;
    if (target.type === 'push') return state.valuation.fees.pushCurrency || state.valuation.settleCurrency;
    if (target.type === 'splitCurrency') return state.split.currency;
    if (target.type === 'splitSettle') return state.split.settleCurrency;
    return 'USD';
}

function applyCurrencySelection(code) {
    if (!currencyPopoverTarget || !CURRENCY_SYMBOLS[code]) return;
    const t = currencyPopoverTarget;
    if (t.type === 'machine') {
        const m = state.valuation.machines[t.idx];
        if (m) {
            m.currency = code;
            m.rate = state.valuation.customRates[code] || '';
        }
        renderMachinesList();
    } else if (t.type === 'settle') {
        state.valuation.settleCurrency = code;
        renderMachinesList();
        renderResaleControls();
    } else if (t.type === 'credit') {
        state.valuation.fees.creditCurrency = code;
        renderResaleControls();
    } else if (t.type === 'push') {
        state.valuation.fees.pushCurrency = code;
        renderResaleControls();
    } else if (t.type === 'splitCurrency') {
        state.split.currency = code;
        renderSplitForm();
    } else if (t.type === 'splitSettle') {
        state.split.settleCurrency = code;
        renderSplitForm();
    } else if (t.type === 'nav') {
        if (state.activeTab === 'split') {
            state.split.currency = code;
            renderSplitForm();
        } else if (state.valuation.machines[0]) {
            state.valuation.machines[0].currency = code;
            renderMachinesList();
        }
    }

    updateNavRatePill();
    recalculateAndRenderResults();
    persistState();
    closeCurrencyPopover();
}

function syncPopoverCustomRateRow(code) {
    const watchCode = code === 'CNY' ? 'USD' : code;
    els.customRateLabel.dataset.code = watchCode;
    els.customRateLabel.textContent = `1 ${watchCode} = ¥`;
    const customVal = state.valuation.customRates[watchCode] || '';
    const liveVal = getEffectiveRate(watchCode, state.ratesInfo.rates, {});
    els.popoverCustomRateInput.placeholder = liveVal.toFixed(4);
    els.popoverCustomRateInput.value = customVal;
}

function renderCurrencyPopoverList() {
    const q = els.currencySearchInput.value.trim().toLowerCase();
    const current = getTargetCurrentCurrency(currencyPopoverTarget);
    currencyActiveList = CURRENCY_LIST.filter((c) =>
        !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    );
    currencyHighlightIdx = currencyActiveList.findIndex((c) => c.code === current);

    els.currencyListBox.innerHTML = currencyActiveList.map((c, idx) => {
        const isSelected = c.code === current;
        const rate = getEffectiveRate(c.code, state.ratesInfo.rates, state.valuation.customRates);
        const isCustom = Boolean(state.valuation.customRates[c.code]);
        return `
            <button type="button" data-pick-code="${c.code}" data-cidx="${idx}"
                    class="w-full px-3 py-2 rounded-lg flex items-center justify-between text-xs transition-colors ${isSelected
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-bold'
                        : 'hover:bg-[#F3EFE6] dark:hover:bg-zinc-800/80 text-stone-800 dark:text-zinc-200'}">
                <span class="flex items-center gap-2">
                    <span class="w-7 text-left font-mono font-bold">${c.symbol}</span>
                    <span class="font-mono font-semibold">${c.code}</span>
                    <span class="text-[#8C857B] dark:text-zinc-400">${c.name}</span>
                </span>
                <span class="font-mono tabular-nums ${isCustom ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-[#8C857B] dark:text-zinc-400'}">
                    ${c.code === 'CNY' ? '1.0000' : `¥${rate.toFixed(4)}`}
                </span>
            </button>
        `;
    }).join('') || '<div class="py-6 text-center text-xs text-stone-400">无匹配币种</div>';
}

// Export Modal
function openExportModal() {
    renderCardThemeGrid();
    syncModalOptionChips();
    syncModalMobileView();
    refreshExportModalContent();
    els.exportModal.classList.remove('hidden');
    syncStickyBarVisibility();
}

function closeExportModal() {
    els.exportModal.classList.add('hidden');
    syncStickyBarVisibility();
}

function syncModalMobileView() {
    const isMobile = window.innerWidth < 640;
    const showCard = !isMobile || modalMobileView === 'card';
    const showPost = !isMobile || modalMobileView === 'post';

    els.modalPreviewPane.classList.toggle('hidden', !showCard);
    els.modalControlsPane.classList.toggle('hidden', !showCard && !showPost);
    els.cardOptionsGroup.classList.toggle('hidden', state.activeTab === 'split' || !showCard);
    els.cardThemeGrid.parentElement.classList.toggle('hidden', !showCard);
    els.postFormatSection.classList.toggle('hidden', !showPost);

    els.modalTabCardBtn.className = `h-7 px-2.5 rounded-md text-xs font-bold ${modalMobileView === 'card' ? 'bg-white text-stone-900 shadow-sm dark:bg-[#141417] dark:text-amber-400' : 'text-stone-600 dark:text-zinc-400'}`;
    els.modalTabPostBtn.className = `h-7 px-2.5 rounded-md text-xs font-bold ${modalMobileView === 'post' ? 'bg-white text-stone-900 shadow-sm dark:bg-[#141417] dark:text-amber-400' : 'text-stone-600 dark:text-zinc-400'}`;
}

function renderCardThemeGrid() {
    els.cardThemeGrid.innerHTML = CARD_THEME_OPTIONS.map((t) => {
        const active = state.cardTheme === t.id;
        return `
            <button type="button" data-card-theme="${t.id}"
                    class="h-9 px-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${active
                        ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-400 font-bold'
                        : 'border-[#DED8CC] dark:border-zinc-700 bg-white dark:bg-[#0B0B0E] text-stone-700 dark:text-zinc-300 hover:border-amber-500/60'}">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${t.dot}"></span>
                <span>${t.label}</span>
            </button>
        `;
    }).join('');
}

function syncModalOptionChips() {
    document.querySelectorAll('.opt-chip').forEach((btn) => {
        const key = btn.dataset.opt;
        const active = Boolean(state.cardOptions[key]);
        btn.className = `opt-chip h-8 px-2.5 rounded-md border text-xs font-semibold transition-colors ${active
            ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-400'
            : 'border-[#DED8CC] dark:border-zinc-700 text-stone-500 dark:text-zinc-400'}`;
    });

    document.querySelectorAll('.post-fmt-btn').forEach((btn) => {
        const active = btn.dataset.postFmt === state.postFormat;
        btn.className = `post-fmt-btn h-7 px-2.5 rounded-md text-[11px] font-bold transition-all ${active
            ? 'bg-white text-stone-900 shadow-sm dark:bg-[#141417] dark:text-amber-400'
            : 'text-stone-600 dark:text-zinc-400'}`;
    });

    const canCopyImg = Boolean(navigator.clipboard && typeof window.ClipboardItem !== 'undefined' && window.isSecureContext);
    els.modalCopyImgBtn.classList.toggle('hidden', !canCopyImg);
}

function getDynamicUrlsForExport() {
    const origin = window.location.origin;
    const base = `${origin}${window.location.pathname === '/' ? '' : window.location.pathname}`;
    const cardQuery = encodeStateToQuery(state, {
        tab: state.activeTab,
        dailyAutoUpdate: state.cardOptions.dailyAutoUpdate,
        cardTheme: state.cardTheme,
        showOriginalPrice: state.cardOptions.showOriginalPrice,
        showSpecs: state.cardOptions.showSpecs,
        showDetails: state.cardOptions.showDetails,
        showRates: state.cardOptions.showRates
    });
    const shareQuery = encodeStateToQuery(state, {
        tab: state.activeTab,
        dailyAutoUpdate: false,
        cardTheme: state.cardTheme
    });
    return {
        cardImageUrl: state.cardOptions.includeCard ? `${origin}/card.svg${cardQuery ? `?${cardQuery}` : ''}` : '',
        sharePageUrl: `${base}${shareQuery ? `?${shareQuery}` : ''}`
    };
}

function refreshExportModalContent() {
    if (state.activeTab === 'split' && latestPool) {
        latestSvgMarkup = renderPoolCardSvg(latestPool, { theme: state.cardTheme });
        els.svgPreviewHost.innerHTML = latestSvgMarkup;
        els.postOutputArea.value = buildPoolText(latestPool);
        return;
    }

    if (!latestPortfolio) return;
    latestSvgMarkup = renderCardSvg(latestPortfolio, {
        theme: state.cardTheme,
        dailyAutoUpdate: state.cardOptions.dailyAutoUpdate,
        showOriginalPrice: state.cardOptions.showOriginalPrice,
        showSpecs: state.cardOptions.showSpecs,
        showDetails: state.cardOptions.showDetails,
        showRates: state.cardOptions.showRates
    });
    els.svgPreviewHost.innerHTML = latestSvgMarkup;

    const { cardImageUrl, sharePageUrl } = getDynamicUrlsForExport();
    els.postOutputArea.value = buildTradePost(latestPortfolio, {
        format: state.postFormat,
        showOriginalPrice: state.cardOptions.showOriginalPrice,
        showSpecs: state.cardOptions.showSpecs,
        showDetails: state.cardOptions.showDetails,
        showRates: state.cardOptions.showRates,
        cardImageUrl,
        sharePageUrl
    });
}

async function writeTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // fallback
        }
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } finally {
        document.body.removeChild(ta);
    }
    return ok;
}

async function copyActivePostText() {
    if (state.activeTab === 'split' && latestPool) {
        const ok = await writeTextToClipboard(buildPoolText(latestPool));
        showToast(ok ? '已复制分摊账单' : '复制失败');
        return;
    }
    if (!latestPortfolio) return;
    const { cardImageUrl, sharePageUrl } = getDynamicUrlsForExport();
    const text = buildTradePost(latestPortfolio, {
        format: state.postFormat,
        showOriginalPrice: state.cardOptions.showOriginalPrice,
        showSpecs: state.cardOptions.showSpecs,
        showDetails: state.cardOptions.showDetails,
        showRates: state.cardOptions.showRates,
        cardImageUrl,
        sharePageUrl
    });
    const ok = await writeTextToClipboard(text);
    showToast(ok ? '已复制交易帖' : '复制失败');
}

async function copyShareUrl() {
    const q = encodeStateToQuery(state, {
        tab: state.activeTab,
        dailyAutoUpdate: false,
        cardTheme: state.cardTheme
    });
    const url = `${window.location.origin}${window.location.pathname}${q ? `?${q}` : ''}`;
    const ok = await writeTextToClipboard(url);
    showToast(ok ? '已复制分享链接' : '复制失败');
}

function resetCurrentTab() {
    if (state.activeTab === 'split') {
        state.split = makeDefaultSplitState();
        localStorage.removeItem(STORAGE_SPLIT_KEY);
        renderSplitForm();
    } else {
        state.valuation = makeDefaultValuationState();
        localStorage.removeItem(STORAGE_VAL_KEY);
        renderMachinesList();
        renderResaleControls();
    }
    if (window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
    }
    updateNavRatePill();
    recalculateAndRenderResults();
    showToast('已重置');
}

function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function bindGlobalEvents() {
    els.tabValuationBtn.addEventListener('click', () => switchTab('valuation'));
    els.tabSplitBtn.addEventListener('click', () => switchTab('split'));
    els.themeToggle.addEventListener('click', toggleTheme);
    els.shareLinkBtn.addEventListener('click', copyShareUrl);
    els.resetBtn.addEventListener('click', resetCurrentTab);
    els.navRatePill.addEventListener('click', () => openCurrencyPopover(els.navRatePill, { type: 'nav' }));

    // Machines Container Event Delegation
    els.machinesContainer.addEventListener('input', (e) => {
        const target = e.target;
        const idx = Number(target.dataset.idx);
        const m = state.valuation.machines[idx];

        if (target.dataset.hw) {
            if (!m) return;
            m.hw[target.dataset.hw] = target.value;
            recalculateAndRenderResults();
            debouncedPersist();
            return;
        }

        const field = target.dataset.field;
        if (!field) return;

        if (field === 'tradeDate') {
            state.valuation.tradeDate = target.value || getNowUTC8().date;
            document.querySelectorAll('[data-trade-display]').forEach((el) => {
                el.textContent = formatDateDisplay(state.valuation.tradeDate);
            });
            state.valuation.machines.forEach((item, i) => {
                if (item.daysInputMode && Number.isFinite(item._lockedDays)) {
                    item.dueDate = addDaysISO(state.valuation.tradeDate, item._lockedDays);
                    const disp = document.querySelector(`[data-due-display="${i}"]`);
                    if (disp) disp.textContent = formatDateDisplay(item.dueDate);
                }
            });
            recalculateAndRenderResults();
            debouncedPersist();
            return;
        }

        if (field === 'tradeTime') {
            state.valuation.tradeTime = target.value || '00:00';
            recalculateAndRenderResults();
            debouncedPersist();
            return;
        }

        if (!m) return;

        if (field === 'price') {
            if (Number(target.value) < 0) target.value = '0';
            m.price = target.value;
            const previewEl = document.querySelector(`[data-preview-idx="${idx}"]`);
            if (previewEl) {
                const sym = CURRENCY_SYMBOLS[state.valuation.settleCurrency] || '';
                const val = roundCents(convertCurrency(Number(m.price) || 0, m.currency, state.valuation.settleCurrency, state.ratesInfo.rates, state.valuation.customRates));
                previewEl.textContent = `≈ ${sym}${val.toFixed(2)}`;
            }
        } else if (field === 'renewPrice') {
            if (Number(target.value) < 0) target.value = '0';
            m.renewPrice = target.value;
        } else if (field === 'name') {
            m.name = target.value;
        } else if (field === 'dueDate') {
            m.dueDate = target.value;
            const disp = document.querySelector(`[data-due-display="${idx}"]`);
            if (disp) disp.textContent = formatDateDisplay(m.dueDate);
        } else if (field === 'dueTime') {
            m.dueTime = target.value || '00:00';
        } else if (field === 'remainingDaysInput') {
            const d = Math.max(0, Math.round(Number(target.value) || 0));
            m._lockedDays = d;
            m.dueDate = addDaysISO(state.valuation.tradeDate, d);
        } else if (field === 'customCycle') {
            const d = Math.max(1, Math.round(Number(target.value) || 365));
            m.cycle = d;
        } else if (field === 'itemAsk') {
            m.itemAsk = target.value;
        }

        recalculateAndRenderResults();
        debouncedPersist();
    });

    els.machinesContainer.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.dataset.customTagIdx !== undefined) {
            e.preventDefault();
            const idx = Number(e.target.dataset.customTagIdx);
            const m = state.valuation.machines[idx];
            const tag = sanitizeText(e.target.value, 14);
            if (m && tag && m.tags.length < 6 && !m.tags.includes(tag)) {
                m.tags.push(tag);
                renderMachinesList();
                recalculateAndRenderResults();
                persistState();
            }
        }
    });

    els.machinesContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        const idx = Number(btn.dataset.idx);
        const m = state.valuation.machines[idx];

        if (action === 'add-machine') {
            addNewMachine();
            return;
        }
        if (action === 'toggle-exact-time') {
            const next = !state.valuation.useExactTime;
            state.valuation.useExactTime = next;
            if (next) {
                const nowTime = getNowUTC8().time;
                state.valuation.tradeTime = nowTime;
                state.valuation.machines.forEach((item) => {
                    item.dueTime = nowTime;
                });
            }
            renderMachinesList();
            recalculateAndRenderResults();
            persistState();
            return;
        }
        if (!m) return;

        if (action === 'toggle-collapse') {
            m.collapsed = !m.collapsed;
            renderMachinesList();
        } else if (action === 'duplicate-machine') {
            if (state.valuation.machines.length >= 20) {
                showToast('最多添加 20 台');
                return;
            }
            const clone = makeMachine({
                ...m,
                id: `m_${Date.now()}`,
                hw: { ...m.hw },
                tags: [...(m.tags || [])],
                collapsed: false
            });
            state.valuation.machines.splice(idx + 1, 0, clone);
            renderMachinesList();
            renderResaleControls();
            recalculateAndRenderResults();
            persistState();
        } else if (action === 'remove-machine') {
            state.valuation.machines.splice(idx, 1);
            if (state.valuation.machines.length === 1) {
                state.valuation.machines[0].collapsed = false;
            }
            renderMachinesList();
            renderResaleControls();
            recalculateAndRenderResults();
            persistState();
        } else if (action === 'toggle-spec') {
            m.specOpen = !m.specOpen;
            renderMachinesList();
        } else if (action === 'toggle-tag') {
            const tag = btn.dataset.tag;
            if (!m.tags) m.tags = [];
            const pos = m.tags.indexOf(tag);
            if (pos >= 0) {
                m.tags.splice(pos, 1);
            } else if (m.tags.length < 6) {
                m.tags.push(tag);
            } else {
                showToast('最多选 6 个标签');
                return;
            }
            renderMachinesList();
            recalculateAndRenderResults();
            persistState();
        } else if (action === 'pick-machine-currency') {
            openCurrencyPopover(btn, { type: 'machine', idx });
        } else if (action === 'toggle-diff-renew') {
            m.hasDiffRenewal = !m.hasDiffRenewal;
            renderMachinesList();
            recalculateAndRenderResults();
            persistState();
        } else if (action === 'toggle-more-cycle') {
            m.moreCycleOpen = !m.moreCycleOpen;
            renderMachinesList();
        } else if (action === 'set-cycle') {
            m.cycle = Number(btn.dataset.days) || 365;
            renderMachinesList();
            recalculateAndRenderResults();
            persistState();
        } else if (action === 'toggle-days-mode') {
            m.daysInputMode = !m.daysInputMode;
            if (m.daysInputMode) {
                const dueUtc = parseDateUTC(m.dueDate);
                const tradeUtc = parseDateUTC(state.valuation.tradeDate);
                m._lockedDays = dueUtc !== null && tradeUtc !== null
                    ? Math.max(0, Math.round((dueUtc - tradeUtc) / 86_400_000))
                    : 0;
            }
            renderMachinesList();
        }
    });

    els.addMachineBottomBtn.addEventListener('click', addNewMachine);

    // Resale & Fees Controls
    els.resaleToggleBtn.addEventListener('click', () => {
        state.valuation.resaleOpen = !state.valuation.resaleOpen;
        renderResaleControls();
    });
    els.feesToggleBtn.addEventListener('click', () => {
        state.valuation.feesOpen = !state.valuation.feesOpen;
        renderResaleControls();
    });
    els.askModeGroup.addEventListener('click', (e) => {
        const modeBtn = e.target.closest('.ask-mode-btn');
        if (modeBtn) {
            state.valuation.pricing.scope = 'bundle';
            state.valuation.pricing.askMode = modeBtn.dataset.askMode;
            renderMachinesList();
            renderResaleControls();
            recalculateAndRenderResults();
            persistState();
        }
    });
    els.perMachineScopeBtn.addEventListener('click', () => {
        state.valuation.pricing.scope = 'per_machine';
        renderMachinesList();
        renderResaleControls();
        recalculateAndRenderResults();
        persistState();
    });
    els.floorIntBtn.addEventListener('click', () => {
        state.valuation.pricing.floorInteger = !state.valuation.pricing.floorInteger;
        renderResaleControls();
        recalculateAndRenderResults();
        persistState();
    });
    els.askValueInput.addEventListener('input', () => {
        state.valuation.pricing.askValue = els.askValueInput.value;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.settleCurrencyBtn.addEventListener('click', () => openCurrencyPopover(els.settleCurrencyBtn, { type: 'settle' }));
    els.creditCurrencyBtn.addEventListener('click', () => openCurrencyPopover(els.creditCurrencyBtn, { type: 'credit' }));
    els.pushCurrencyBtn.addEventListener('click', () => openCurrencyPopover(els.pushCurrencyBtn, { type: 'push' }));

    els.creditInput.addEventListener('input', () => {
        state.valuation.fees.credit = els.creditInput.value;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.pushFeeInput.addEventListener('input', () => {
        state.valuation.fees.pushFee = els.pushFeeInput.value;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.escrowPctInput.addEventListener('input', () => {
        state.valuation.fees.escrowPct = els.escrowPctInput.value;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.pushPayerBtn.addEventListener('click', () => {
        const cur = state.valuation.fees.pushPayer || 'buyer';
        state.valuation.fees.pushPayer = PAYER_ORDER[(PAYER_ORDER.indexOf(cur) + 1) % PAYER_ORDER.length];
        renderResaleControls();
        recalculateAndRenderResults();
        persistState();
    });
    els.escrowPayerBtn.addEventListener('click', () => {
        const cur = state.valuation.fees.escrowPayer || 'buyer';
        state.valuation.fees.escrowPayer = PAYER_ORDER[(PAYER_ORDER.indexOf(cur) + 1) % PAYER_ORDER.length];
        renderResaleControls();
        recalculateAndRenderResults();
        persistState();
    });

    // Receipt Buttons
    els.copyPostBtn.addEventListener('click', copyActivePostText);
    els.openCardModalBtn.addEventListener('click', openExportModal);

    // Split Form Controls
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
    els.splitSettleBtn.addEventListener('click', () => openCurrencyPopover(els.splitSettleBtn, { type: 'splitSettle' }));
    els.splitCurrencyBtn.addEventListener('click', () => openCurrencyPopover(els.splitCurrencyBtn, { type: 'splitCurrency' }));
    els.splitPriceInput.addEventListener('input', () => {
        state.split.price = els.splitPriceInput.value;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.splitCycleGrid.addEventListener('click', (e) => {
        const b = e.target.closest('[data-split-cycle]');
        if (!b) return;
        state.split.cycle = Number(b.dataset.splitCycle) || 30;
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    els.splitCustomCycleToggle.addEventListener('click', () => {
        state.split.customCycleOpen = !state.split.customCycleOpen;
        renderSplitForm();
    });
    els.splitCustomCycleInput.addEventListener('input', () => {
        const d = Math.max(1, Math.round(Number(els.splitCustomCycleInput.value) || 30));
        state.split.cycle = d;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.splitDueDate.addEventListener('input', () => {
        state.split.dueDate = els.splitDueDate.value;
        els.splitDueDisplay.textContent = formatDateDisplay(state.split.dueDate);
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.splitTradeDate.addEventListener('input', () => {
        state.split.tradeDate = els.splitTradeDate.value;
        els.splitTradeDisplay.textContent = formatDateDisplay(state.split.tradeDate);
        recalculateAndRenderResults();
        debouncedPersist();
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
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    els.splitPlusBtn.addEventListener('click', () => {
        state.split.memberCount = Math.min(50, (Number(state.split.memberCount) || 4) + 1);
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    els.splitCountInput.addEventListener('input', () => {
        state.split.memberCount = Math.min(50, Math.max(1, Math.round(Number(els.splitCountInput.value) || 1)));
        recalculateAndRenderResults();
        debouncedPersist();
    });
    document.querySelectorAll('.split-preset-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
            state.split.method = 'equal';
            state.split.memberCount = Number(btn.dataset.splitPreset) || 4;
            renderSplitForm();
            recalculateAndRenderResults();
            persistState();
        });
    });
    els.addSplitMemberBtn.addEventListener('click', () => {
        if (state.split.members.length >= 50) return;
        const n = state.split.members.length + 1;
        state.split.members.push({ id: `u_${Date.now()}`, name: `成员 ${n}`, weight: 1, days: state.split.cycle });
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    els.splitMembersList.addEventListener('input', (e) => {
        const idx = Number(e.target.dataset.midx);
        const field = e.target.dataset.memberField;
        const mem = state.split.members[idx];
        if (!mem || !field) return;
        mem[field] = e.target.value;
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.splitMembersList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove-member]');
        if (!btn) return;
        if (state.split.members.length <= 1) return;
        state.split.members.splice(Number(btn.dataset.removeMember), 1);
        renderSplitForm();
        recalculateAndRenderResults();
        persistState();
    });
    els.copyPoolBtn.addEventListener('click', copyActivePostText);
    els.openPoolCardBtn.addEventListener('click', openExportModal);

    // Sticky Bar
    els.stickyJumpBtn.addEventListener('click', () => {
        const target = state.activeTab === 'split' ? els.splitResultCard : els.resultCard;
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.remove('receipt-flash');
        void target.offsetWidth;
        target.classList.add('receipt-flash');
    });
    els.stickyCopyBtn.addEventListener('click', copyActivePostText);
    els.stickyCardBtn.addEventListener('click', openExportModal);

    // Currency Popover Events
    els.currencyBackdrop.addEventListener('click', closeCurrencyPopover);
    els.currencySearchInput.addEventListener('input', renderCurrencyPopoverList);
    els.currencySearchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeCurrencyPopover();
        } else if (e.key === 'ArrowDown' && currencyActiveList.length > 0) {
            e.preventDefault();
            currencyHighlightIdx = (currencyHighlightIdx + 1) % currencyActiveList.length;
            const btn = els.currencyListBox.querySelector(`[data-cidx="${currencyHighlightIdx}"]`);
            btn?.focus();
        } else if (e.key === 'Enter' && currencyActiveList.length > 0) {
            e.preventDefault();
            const pick = currencyActiveList[Math.max(0, currencyHighlightIdx)] || currencyActiveList[0];
            if (pick) applyCurrencySelection(pick.code);
        }
    });
    els.currencyListBox.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-pick-code]');
        if (btn) applyCurrencySelection(btn.dataset.pickCode);
    });
    els.refreshRatesBtn.addEventListener('click', () => refreshLiveRates(true));
    els.popoverCustomRateInput.addEventListener('input', () => {
        const code = els.customRateLabel.dataset.code || 'USD';
        const val = els.popoverCustomRateInput.value.trim();
        if (val && Number(val) > 0) {
            state.valuation.customRates[code] = val;
        } else {
            delete state.valuation.customRates[code];
        }
        updateNavRatePill();
        renderMachinesList();
        recalculateAndRenderResults();
        debouncedPersist();
    });
    els.restoreLiveRateBtn.addEventListener('click', () => {
        const code = els.customRateLabel.dataset.code || 'USD';
        delete state.valuation.customRates[code];
        els.popoverCustomRateInput.value = '';
        updateNavRatePill();
        renderMachinesList();
        recalculateAndRenderResults();
        persistState();
        showToast('已恢复实时汇率');
    });

    // Export Modal Events
    els.closeModalBtn.addEventListener('click', closeExportModal);
    els.exportModal.addEventListener('click', (e) => {
        if (e.target === els.exportModal) closeExportModal();
    });
    els.modalTabCardBtn.addEventListener('click', () => {
        modalMobileView = 'card';
        syncModalMobileView();
    });
    els.modalTabPostBtn.addEventListener('click', () => {
        modalMobileView = 'post';
        syncModalMobileView();
    });
    els.cardThemeGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-card-theme]');
        if (!btn) return;
        state.cardTheme = btn.dataset.cardTheme;
        renderCardThemeGrid();
        refreshExportModalContent();
        persistState();
    });
    els.cardOptionsGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('.opt-chip');
        if (!btn) return;
        const key = btn.dataset.opt;
        state.cardOptions[key] = !state.cardOptions[key];
        syncModalOptionChips();
        refreshExportModalContent();
    });
    els.postFormatSection.addEventListener('click', (e) => {
        const btn = e.target.closest('.post-fmt-btn');
        if (!btn) return;
        state.postFormat = btn.dataset.postFmt;
        syncModalOptionChips();
        refreshExportModalContent();
    });
    els.modalCopyPostBtn.addEventListener('click', async () => {
        const ok = await writeTextToClipboard(els.postOutputArea.value);
        showToast(ok ? '已复制帖子' : '复制失败');
    });
    els.modalDownloadSvgBtn.addEventListener('click', () => {
        if (!latestSvgMarkup) return;
        const stamp = (state.valuation.tradeDate || getNowUTC8().date).replace(/-/g, '');
        triggerBlobDownload(new Blob([latestSvgMarkup], { type: 'image/svg+xml;charset=utf-8' }), `vps-${stamp}.svg`);
        showToast('已下载 SVG');
    });
    els.modalDownloadPngBtn.addEventListener('click', async () => {
        if (!latestSvgMarkup) return;
        try {
            const blob = await svgToPngBlob(latestSvgMarkup, 3);
            const stamp = (state.valuation.tradeDate || getNowUTC8().date).replace(/-/g, '');
            triggerBlobDownload(blob, `vps-${stamp}.png`);
            showToast('已下载 PNG');
        } catch {
            showToast('PNG 生成失败');
        }
    });
    els.modalCopyImgBtn.addEventListener('click', async () => {
        if (!latestSvgMarkup) return;
        try {
            await copySvgAsPng(latestSvgMarkup, 3);
            showToast('图片已复制');
        } catch {
            showToast('复制失败，请下载 PNG');
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (!els.currencyPopoverRoot.classList.contains('hidden')) closeCurrencyPopover();
            else if (!els.exportModal.classList.contains('hidden')) closeExportModal();
        }
    });

    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => {
            keyboardOpen = window.visualViewport.height < window.innerHeight * 0.76;
            syncStickyBarVisibility();
        });
    }
    window.addEventListener('resize', () => {
        if (!els.exportModal.classList.contains('hidden')) syncModalMobileView();
    });
}

function addNewMachine() {
    if (state.valuation.machines.length >= 20) {
        showToast('最多添加 20 台');
        return;
    }
    const baseDue = addDaysISO(state.valuation.tradeDate || getNowUTC8().date, 365);
    state.valuation.machines.push(makeMachine({ dueDate: baseDue }));
    renderMachinesList();
    renderResaleControls();
    recalculateAndRenderResults();
    persistState();
}
