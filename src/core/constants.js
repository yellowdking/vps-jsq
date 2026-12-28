export const CURRENCY_SYMBOLS = {
    USD: '$',
    USDT: '₮',
    CNY: '¥',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
    KRW: '₩',
    HKD: 'HK$',
    TWD: 'NT$',
    CAD: 'C$',
    SGD: 'S$',
    AUD: 'A$'
};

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

export const CYCLE_OPTIONS = [
    { days: 30, label: '月付' },
    { days: 90, label: '季付' },
    { days: 180, label: '半年' },
    { days: 365, label: '年付' },
    { days: 730, label: '两年' },
    { days: 1095, label: '三年' },
    { days: 1460, label: '四年' },
    { days: 1825, label: '五年' }
];

export const VALID_CYCLES = CYCLE_OPTIONS.map((c) => c.days);

export const VENDOR_PRESETS = [
    '搬瓦工 CN2 GIA',
    'DMIT',
    'RackNerd',
    '斯巴达 Spartan',
    '绿云 GreenCloud',
    'Claw',
    'Misaka',
    'Sharon',
    'VMISS',
    'Netcup',
    'Hetzner',
    'OVH'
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
