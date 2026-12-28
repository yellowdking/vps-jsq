import { getNowUTC8 } from '../core/date.js';
import { decodeStateFromQuery } from '../share/codec.js';
import { makeMachine, makeDefaultValuationState, makeDefaultSplitState, state } from './defaults.js';

const STORAGE_VAL_KEY = 'vps_val_v3';
const STORAGE_SPLIT_KEY = 'vps_split_v3';

export function loadState() {
    const decoded = decodeStateFromQuery(window.location.search, getNowUTC8());
    if (decoded) {
        if (decoded.activeTab === 'split' && decoded.split) {
            state.activeTab = 'split';
            const { customRates, ...split } = decoded.split;
            state.split = { ...makeDefaultSplitState(), ...split };
            state.valuation.customRates = customRates;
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

export function persistState() {
    try {
        localStorage.setItem(STORAGE_VAL_KEY, JSON.stringify(state.valuation));
        localStorage.setItem(STORAGE_SPLIT_KEY, JSON.stringify(state.split));
    } catch {}
}

function debounce(fn, wait = 250) {
    let t = null;
    return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), wait);
    };
}

export const debouncedPersist = debounce(persistState, 300);
