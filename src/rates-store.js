import { CURRENCY_SYMBOLS, DEFAULT_FALLBACK_RATES } from './calculator.js';

const CODES = Object.keys(CURRENCY_SYMBOLS);

function normalizeRatesMap(rawMap, extraUsdt) {
    const out = { CNY: 1 };
    for (const code of CODES) {
        if (code === 'CNY') continue;
        const val = Number(rawMap[code]);
        const fb = DEFAULT_FALLBACK_RATES[code] || 1;
        // Sanity guardrail: reject corrupted upstream outliers outside [0.2x, 5x] fallback
        if (Number.isFinite(val) && val > fb * 0.2 && val < fb * 5) {
            out[code] = Number(val.toFixed(6));
        }
    }
    if (!out.USDT && Number.isFinite(extraUsdt) && extraUsdt > 0) {
        const fb = DEFAULT_FALLBACK_RATES.USDT;
        if (extraUsdt > fb * 0.2 && extraUsdt < fb * 5) {
            out.USDT = Number(extraUsdt.toFixed(6));
        }
    }
    if (!out.USDT && out.USD) {
        out.USDT = out.USD;
    }
    return Object.keys(out).length >= 5 ? out : null;
}

export const RATE_SOURCES = [
    {
        name: 'jsDelivr-CurrencyAPI',
        url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/cny.json',
        parse: (data) => {
            const cny = data?.cny;
            if (!cny) return null;
            const map = {};
            for (const code of CODES) {
                if (code === 'CNY') continue;
                const v = Number(cny[code.toLowerCase()]);
                if (v > 0) map[code] = 1 / v;
            }
            return normalizeRatesMap(map);
        }
    },
    {
        name: 'Cloudflare-CurrencyAPI',
        url: 'https://latest.currency-api.pages.dev/v1/currencies/cny.json',
        parse: (data) => {
            const cny = data?.cny;
            if (!cny) return null;
            const map = {};
            for (const code of CODES) {
                if (code === 'CNY') continue;
                const v = Number(cny[code.toLowerCase()]);
                if (v > 0) map[code] = 1 / v;
            }
            return normalizeRatesMap(map);
        }
    },
    {
        name: 'Coinbase-V2',
        url: 'https://api.coinbase.com/v2/exchange-rates?currency=CNY',
        parse: (data) => {
            const rates = data?.data?.rates;
            if (!rates) return null;
            const map = {};
            for (const code of CODES) {
                if (code === 'CNY') continue;
                const v = Number(rates[code]);
                if (v > 0) map[code] = 1 / v;
            }
            return normalizeRatesMap(map);
        }
    },
    {
        name: 'ExchangeRate-API',
        url: 'https://open.er-api.com/v6/latest/CNY',
        parse: (data) => {
            if (data?.result !== 'success' || !data.rates) return null;
            const map = {};
            for (const code of CODES) {
                if (code === 'CNY') continue;
                const v = Number(data.rates[code]);
                if (v > 0) map[code] = 1 / v;
            }
            return normalizeRatesMap(map, map.USD);
        }
    }
];

async function fetchJsonWithTimeout(url, timeoutMs = 4000, fetchImpl = fetch) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetchImpl(url, {
            signal: controller.signal,
            headers: { Accept: 'application/json' }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Fetch live rates from multi-source fallback chain (client or server).
 */
export async function fetchBestRates({ timeoutMs = 4000, fetchImpl = fetch } = {}) {
    for (const source of RATE_SOURCES) {
        try {
            const data = await fetchJsonWithTimeout(source.url, timeoutMs, fetchImpl);
            const parsed = source.parse(data);
            if (parsed) {
                return {
                    rates: { ...DEFAULT_FALLBACK_RATES, ...parsed },
                    source: source.name,
                    isFallback: false,
                    updatedAt: Date.now()
                };
            }
        } catch {
            // Try next fallback source
        }
    }
    return null;
}

/**
 * Server-side non-blocking SWR in-memory rates store with singleflight and circuit breaker.
 */
export function createRatesStore({
    refreshIntervalMs = 2 * 3600_000,
    cooldownMs = 5 * 60_000,
    fetchImpl = fetch
} = {}) {
    let snapshot = {
        rates: { ...DEFAULT_FALLBACK_RATES },
        source: 'offline-fallback',
        isFallback: true,
        updatedAt: 0
    };
    let inflight = null;
    let lastFailedAt = 0;
    let timer = null;

    async function refresh(force = false) {
        if (inflight) return inflight;
        if (!force && lastFailedAt > 0 && Date.now() - lastFailedAt < cooldownMs) {
            return snapshot;
        }
        inflight = (async () => {
            try {
                const next = await fetchBestRates({ timeoutMs: 4000, fetchImpl });
                if (next) {
                    snapshot = next;
                    lastFailedAt = 0;
                } else {
                    lastFailedAt = Date.now();
                }
            } catch {
                lastFailedAt = Date.now();
            } finally {
                inflight = null;
            }
            return snapshot;
        })();
        return inflight;
    }

    function getSnapshot() {
        return snapshot;
    }

    function startBackground() {
        if (timer) return;
        refresh(true).catch(() => {});
        timer = setInterval(() => {
            refresh(false).catch(() => {});
        }, refreshIntervalMs);
        if (typeof timer.unref === 'function') {
            timer.unref();
        }
    }

    function stop() {
        if (timer) {
            clearInterval(timer);
            timer = null;
        }
    }

    return {
        getSnapshot,
        refresh,
        startBackground,
        stop
    };
}
