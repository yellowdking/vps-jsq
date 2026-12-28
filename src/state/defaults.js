import { DEFAULT_FALLBACK_RATES } from '../core/constants.js';
import { getNowUTC8, addDaysISO } from '../core/date.js';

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

export function makeMachine(overrides = {}) {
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
        prepaidRenewals: '',
        rate: '',
        itemAsk: '',
        hw: { cpu: '', mem: '', disk: '', traffic: '', bw: '' },
        tags: [],
        daysInputMode: false,
        collapsed: false,
        ...overrides
    };
}

export function makeDefaultValuationState() {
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

export function makeDefaultSplitState() {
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

export const state = {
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

// Derived data is deliberately excluded from localStorage and shared URLs.
export const results = { portfolio: null, pool: null };
