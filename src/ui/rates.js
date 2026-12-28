import { getEffectiveRate } from '../core/money.js';
import { makeMachine, state } from '../state/defaults.js';
import { debouncedPersist } from '../state/storage.js';
import { els } from './elements.js';
import { showToast } from './clipboard.js';
import { refreshResults } from './results.js';
import { fetchBestRates } from '../rates-store.js';

const STORAGE_RATES_KEY = 'vps_rates_v3';

export async function initRates() {
    try {
        const cachedRaw = localStorage.getItem(STORAGE_RATES_KEY);
        if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw);
            if (parsed?.expiresAt > Date.now() && parsed?.rates) {
                state.ratesInfo = parsed;
                syncRateInputFromState();
                refreshResults();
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
        refreshResults();
    }
}

export function syncRateInputFromState() {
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

export function bindRateEvents() {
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
        refreshResults();
        debouncedPersist();
    });

    els.refreshRateBtn.addEventListener('click', () => refreshLiveRates(true));
}
