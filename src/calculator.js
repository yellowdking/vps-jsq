// Stable public API for browser and Node consumers.
export {
    CURRENCY_SYMBOLS,
    DEFAULT_FALLBACK_RATES,
    CURRENCY_LIST,
    CYCLE_OPTIONS,
    VALID_CYCLES,
    VENDOR_PRESETS,
    ROUTE_TAG_PRESETS,
    MS_PER_MINUTE,
    MS_PER_DAY,
    UTC8_OFFSET_MS,
    MAX_MACHINES,
    MAX_POOL_MEMBERS
} from './core/constants.js';
export { roundCents, formatMoney, getEffectiveRate, convertCurrency } from './core/money.js';
export {
    getNowUTC8,
    parseDateUTC,
    parseTimeHHMM,
    formatDateISO,
    addDaysISO,
    formatDateDisplay,
    getCycleLabel
} from './core/date.js';
export { sanitizeText, normalizeHardware, buildSpecBadges } from './core/specs.js';
export { calculateRemainingValue, calculateMachineValuation } from './core/valuation.js';
export { splitFeeCents, calculatePortfolioValuation } from './core/portfolio.js';
export { calculatePoolShares } from './core/pool.js';
export { buildMarkdownSummary, buildTradePost, buildPoolText } from './share/text.js';
export {
    parseShareParams,
    buildShareQuery,
    encodeStateToQuery,
    decodeStateFromQuery
} from './share/codec.js';
