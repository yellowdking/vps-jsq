import { CURRENCY_SYMBOLS } from '../core/constants.js';
import { roundCents, convertCurrency } from '../core/money.js';
import { calculatePortfolioBase, applyPortfolioPricing } from '../core/portfolio.js';
import { calculatePoolShares } from '../core/pool.js';
import { escapeXml } from '../cards/common.js';
import { state, results } from '../state/defaults.js';
import { els } from './elements.js';
import { syncInlineQuoteFields } from './quote.js';
import { updateModalPreview } from './modal.js';

export function refreshValuation() {
    const v = state.valuation;
    const rates = state.ratesInfo.rates;
    const base = calculatePortfolioBase(v, rates);
    syncInlineQuoteFields(base.totalValue);
    results.portfolio = applyPortfolioPricing(base, v, rates);
    renderValuation(v, results.portfolio);
    if (state.modal.open && state.activeTab === 'valuation') updateModalPreview();
}

function renderValuation(v, p) {
    const sym = CURRENCY_SYMBOLS[v.settleCurrency] || v.settleCurrency;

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
}

export function refreshPool() {
    const { split: s, valuation: v } = state;
    results.pool = calculatePoolShares(s, state.ratesInfo.rates, v.customRates);
    const sSym = results.pool.settleSymbol;
    const rawConverted = roundCents(convertCurrency(Number(s.price) || 0, s.currency, s.settleCurrency, state.ratesInfo.rates, v.customRates));
    els.splitPricePreview.textContent = s.settleCurrency === 'CNY' ? `≈${rawConverted.toFixed(2)}元` : `≈${sSym}${rawConverted.toFixed(2)}`;

    const perPerson = results.pool.members.length > 0 ? results.pool.members[0].amountSettle : 0;
    els.splitResultTitle.textContent = s.method === 'equal' ? '人均应付' : '分摊总额';
    els.splitValSymbol.textContent = sSym;
    els.splitFinalValue.textContent = (s.method === 'equal' ? perPerson : results.pool.totalSettle).toFixed(2);
    els.splitResultSub.textContent = `总额 ${sSym}${results.pool.totalSettle.toFixed(2)} · ${results.pool.members.length} 人`;
    els.splitMemberRows.innerHTML = results.pool.members.slice(0, 8).map((mem) => `
        <div class="flex items-center justify-between text-slate-600 dark:text-zinc-400 tabular-nums">
            <span class="truncate pr-2">${escapeXml(mem.name)} (${mem.sharePct.toFixed(1)}%)</span>
            <span class="font-bold text-slate-800 dark:text-zinc-200">${escapeXml(sSym)}${mem.amountSettle.toFixed(2)}</span>
        </div>`).join('');
    if (state.modal.open && state.activeTab === 'split') updateModalPreview();
}

export function refreshResults() {
    refreshValuation();
    refreshPool();
}
