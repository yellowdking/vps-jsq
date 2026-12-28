// Offline reference rates (CNY per 1 unit of currency)
export const DEFAULT_FALLBACK_RATES = {
    CNY: 1,
    USD: 7.25,
    USDT: 7.25,
    EUR: 7.85,
    GBP: 9.15,
    JPY: 0.048,
    KRW: 0.0052,
    HKD: 0.93,
    TWD: 0.225,
    CAD: 5.20,
    SGD: 5.40,
    AUD: 4.70
};

export const CURRENCY_LIST = [
    { code: 'USD', name: '美元', symbol: '$' },
    { code: 'USDT', name: '泰达币', symbol: '₮' },
    { code: 'CNY', name: '人民币', symbol: '¥' },
    { code: 'EUR', name: '欧元', symbol: '€' },
    { code: 'GBP', name: '英镑', symbol: '£' },
    { code: 'HKD', name: '港元', symbol: 'HK$' },
    { code: 'JPY', name: '日元', symbol: '¥' },
    { code: 'SGD', name: '新加坡元', symbol: 'S$' },
    { code: 'AUD', name: '澳元', symbol: 'A$' },
    { code: 'CAD', name: '加元', symbol: 'C$' },
    { code: 'TWD', name: '新台币', symbol: 'NT$' },
    { code: 'KRW', name: '韩元', symbol: '₩' }
];

export const CURRENCY_SYMBOLS = Object.fromEntries(CURRENCY_LIST.map(({ code, symbol }) => [code, symbol]));

export const CYCLE_OPTIONS = [
    { days: 30, label: '月付', light: '#2563eb', dark: '#7db5ff' },
    { days: 90, label: '季付', light: '#0f8175', dark: '#45d9c3' },
    { days: 180, label: '半年', light: '#7c3aed', dark: '#b69bff' },
    { days: 365, label: '年付', light: '#f59e0b', dark: '#fbbf24' },
    { days: 730, label: '两年', light: '#be326b', dark: '#fb8eb7' },
    { days: 1095, label: '三年', light: '#4d7c0f', dark: '#a3d85d' },
    { days: 1460, label: '四年', light: '#0284c7', dark: '#38bdf8' },
    { days: 1825, label: '五年', light: '#9333ea', dark: '#c084fc' }
];

export const ROUTE_TAG_PRESETS = [
    'CN2 GIA',
    'CMIN2',
    '9929',
    '4837',
    'BGP',
    'IEPL',
    '原生IP',
    '家宽',
    '解锁',
    '传家宝'
];

export const MS_PER_MINUTE = 60_000;
export const MS_PER_DAY = 86_400_000;
export const UTC8_OFFSET_MS = 8 * 3_600_000;
export const MAX_MACHINES = 20;
export const MAX_POOL_MEMBERS = 50;
