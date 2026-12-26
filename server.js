import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import {
    getNowUTC8,
    addDaysISO,
    calculatePortfolioValuation,
    calculatePoolShares,
    decodeStateFromQuery
} from './src/calculator.js';
import { renderCardSvg, renderPoolCardSvg } from './src/card-svg.js';
import { createRatesStore } from './src/rates-store.js';

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8'
};

const MAX_URL_LENGTH = 2048;
const MAX_LRU_ENTRIES = 128;

function loadStaticAssets(distDir) {
    const map = new Map();
    if (!fs.existsSync(distDir)) return map;

    const allFiles = new Set();
    function walk(dir) {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.isFile()) allFiles.add(full);
        }
    }
    walk(distDir);

    for (const full of allFiles) {
        if (full.endsWith('.br') || full.endsWith('.gz')) continue;
        const rel = `/${path.relative(distDir, full).replace(/\\/g, '/')}`;
        const ext = path.extname(full).toLowerCase();
        const raw = fs.readFileSync(full);
        const br = allFiles.has(`${full}.br`) ? fs.readFileSync(`${full}.br`) : null;
        const gz = allFiles.has(`${full}.gz`) ? fs.readFileSync(`${full}.gz`) : null;
        const etag = `"${crypto.createHash('sha1').update(raw).digest('base64url')}"`;

        map.set(rel, {
            mime: MIME_TYPES[ext] || 'application/octet-stream',
            etag,
            immutable: rel.startsWith('/assets/'),
            raw,
            br,
            gz
        });
    }
    return map;
}

function normalizeCompactCardParams(rawParams) {
    // Support verkyer-style short query params (?r=55&c=USD&t=365&s=2026-12-25&e=2027-12-25&fx=6.6887&theme=night)
    if (!rawParams.has('r') || !rawParams.has('c') || !rawParams.has('e') || rawParams.has('price')) {
        return null;
    }
    const mapped = new URLSearchParams();
    mapped.set('price', rawParams.get('r') || '0');
    mapped.set('currency', (rawParams.get('c') || 'USD').toUpperCase());
    if (rawParams.get('t')) mapped.set('cycle', rawParams.get('t'));
    if (rawParams.get('e')) mapped.set('due', rawParams.get('e'));
    if (rawParams.get('s')) mapped.set('trade', rawParams.get('s'));
    if (rawParams.get('fx')) mapped.set('rate', rawParams.get('fx'));
    if (rawParams.has('a')) {
        mapped.set('ask', rawParams.get('a'));
    } else if (rawParams.has('p')) {
        mapped.set('pm', 'a');
        mapped.set('pv', rawParams.get('p'));
    }
    mapped.set('theme', rawParams.get('theme') === 'night' || rawParams.get('theme') === 'dark' ? 'dark' : 'light');
    return `?${mapped.toString()}`;
}

function buildSvgResponsePayload(search, ratesSnapshot, nowMs = Date.now()) {
    const nowUTC8 = getNowUTC8(nowMs);
    const rawParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const compactNormalized = normalizeCompactCardParams(rawParams);
    const effectiveSearch = compactNormalized || search;
    const effectiveParams = compactNormalized
        ? new URLSearchParams(compactNormalized.slice(1))
        : rawParams;
    const animated = rawParams.get('static') !== '1';

    const decoded = decodeStateFromQuery(effectiveSearch, nowUTC8);

    const hasExplicitTrade = effectiveParams.has('trade') && Boolean(decoded?.valuation?.tradeDate || decoded?.split?.tradeDate);
    const hasExplicitRate = effectiveParams.has('rate') || effectiveParams.has('srate');

    let svg = '';
    let etagSeed = '';
    let cacheControl = '';

    if (decoded && decoded.activeTab === 'split') {
        const poolRes = calculatePoolShares(decoded.split, ratesSnapshot.rates, {});
        const theme = effectiveParams.get('theme') || 'dark';
        svg = renderPoolCardSvg(poolRes, { theme, animated });
        etagSeed = JSON.stringify({
            kind: 'pool',
            poolRes,
            theme,
            animated
        });
        const ttl = Math.min(1800, nowUTC8.secToMidnight);
        cacheControl = `public, max-age=${ttl}, s-maxage=${ttl}, stale-while-revalidate=60`;
    } else {
        const fallbackValuation = {
            machines: [
                {
                    id: 'm1',
                    name: '',
                    price: '0',
                    currency: 'USD',
                    cycle: 365,
                    dueDate: addDaysISO(nowUTC8.date, 365),
                    dueTime: '00:00',
                    hasDiffRenewal: false,
                    renewPrice: '',
                    rate: '',
                    itemAsk: '',
                    hw: {},
                    tags: []
                }
            ],
            tradeDate: nowUTC8.date,
            tradeTime: nowUTC8.time,
            useExactTime: false,
            settleCurrency: 'CNY',
            customRates: {},
            pricing: { scope: 'bundle', askMode: 'price', askValue: '', floorInteger: false },
            fees: {}
        };

        const stateForCalc = decoded?.valuation || fallbackValuation;
        const portfolio = calculatePortfolioValuation(stateForCalc, ratesSnapshot.rates);
        const dailyAutoUpdate = decoded ? decoded.dailyAutoUpdate : true;
        const theme = effectiveParams.get('theme') || decoded?.cardTheme || 'dark';
        const showSpecs = decoded ? decoded.showSpecs : true;

        svg = renderCardSvg(portfolio, {
            theme,
            dailyAutoUpdate,
            showSpecs,
            animated
        });

        etagSeed = JSON.stringify({
            kind: 'val-v4',
            tradeDate: portfolio.tradeDate,
            totalValue: portfolio.totalValue,
            askPrice: portfolio.askPrice,
            hasAsk: portfolio.hasAsk,
            machines: portfolio.activeMachines.map((m) => ({
                n: m.name,
                c: m.currency,
                d: m.dueDate,
                r: m.remainingSettle,
                rt: m.exactExchangeRate.toFixed(4),
                b: m.badges
            })),
            theme,
            dailyAutoUpdate,
            showSpecs,
            animated
        });

        const allCny = portfolio.activeMachines.every((m) => m.currency === 'CNY') && portfolio.settleCurrency === 'CNY';
        if (hasExplicitTrade && (hasExplicitRate || allCny)) {
            cacheControl = 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400';
        } else if (!hasExplicitTrade && (hasExplicitRate || allCny)) {
            const ttl = Math.min(3600, nowUTC8.secToMidnight);
            cacheControl = `public, max-age=${ttl}, s-maxage=${ttl}, must-revalidate`;
        } else {
            const ttl = Math.min(1800, nowUTC8.secToMidnight);
            cacheControl = `public, max-age=${ttl}, s-maxage=${ttl}, stale-while-revalidate=60`;
        }
    }

    const etag = `"${crypto.createHash('sha1').update(etagSeed).digest('base64url')}"`;
    return { svg, etag, cacheControl };
}

export function createAppServer({
    distDir = path.resolve(process.cwd(), 'dist'),
    ratesStore = createRatesStore()
} = {}) {
    const staticMap = loadStaticAssets(distDir);
    const svgLru = new Map();

    function getCachedSvgBuffers(etag, svgString) {
        if (svgLru.has(etag)) {
            const hit = svgLru.get(etag);
            svgLru.delete(etag);
            svgLru.set(etag, hit);
            return hit;
        }
        const rawBuf = Buffer.from(svgString, 'utf8');
        const gzBuf = zlib.gzipSync(rawBuf, { level: 6 });
        const entry = { rawBuf, gzBuf };
        if (svgLru.size >= MAX_LRU_ENTRIES) {
            const oldestKey = svgLru.keys().next().value;
            svgLru.delete(oldestKey);
        }
        svgLru.set(etag, entry);
        return entry;
    }

    const server = http.createServer({ maxHeaderSize: 8192 }, (req, res) => {
        const method = req.method || 'GET';
        if (method !== 'GET' && method !== 'HEAD') {
            res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Method Not Allowed');
            return;
        }

        const rawUrl = req.url || '/';
        if (rawUrl.length > MAX_URL_LENGTH) {
            res.writeHead(414, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('URI Too Long');
            return;
        }

        let parsedUrl;
        try {
            parsedUrl = new URL(rawUrl, 'http://localhost');
        } catch {
            res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Bad Request');
            return;
        }

        const { pathname, search } = parsedUrl;

        if (pathname === '/healthz') {
            res.writeHead(200, {
                'Content-Type': 'text/plain; charset=utf-8',
                'Cache-Control': 'no-store'
            });
            res.end(method === 'HEAD' ? undefined : 'ok\n');
            return;
        }

        if (pathname === '/api/rates') {
            const snap = ratesStore.getSnapshot();
            const body = JSON.stringify({
                rates: snap.rates,
                source: snap.source,
                isFallback: snap.isFallback,
                updatedAt: snap.updatedAt
            });
            res.writeHead(200, {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'public, max-age=300',
                'X-Content-Type-Options': 'nosniff'
            });
            res.end(method === 'HEAD' ? undefined : body);
            return;
        }

        if (pathname === '/card.svg') {
            const snap = ratesStore.getSnapshot();
            const { svg, etag, cacheControl } = buildSvgResponsePayload(search, snap);
            const commonHeaders = {
                'Content-Type': 'image/svg+xml; charset=utf-8',
                'Cache-Control': cacheControl,
                ETag: etag,
                'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
                'X-Content-Type-Options': 'nosniff',
                'Cross-Origin-Resource-Policy': 'cross-origin',
                'Access-Control-Allow-Origin': '*',
                Vary: 'Accept-Encoding'
            };

            if (req.headers['if-none-match'] === etag) {
                res.writeHead(304, commonHeaders);
                res.end();
                return;
            }

            const { rawBuf, gzBuf } = getCachedSvgBuffers(etag, svg);
            const acceptEnc = String(req.headers['accept-encoding'] || '');
            if (acceptEnc.includes('gzip')) {
                res.writeHead(200, { ...commonHeaders, 'Content-Encoding': 'gzip' });
                res.end(method === 'HEAD' ? undefined : gzBuf);
            } else {
                res.writeHead(200, commonHeaders);
                res.end(method === 'HEAD' ? undefined : rawBuf);
            }
            return;
        }

        let targetPath = pathname === '/' ? '/index.html' : pathname;
        let asset = staticMap.get(targetPath);

        if (!asset && !path.extname(targetPath)) {
            targetPath = '/index.html';
            asset = staticMap.get('/index.html');
        }

        if (!asset) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not Found');
            return;
        }

        const headers = {
            'Content-Type': asset.mime,
            ETag: asset.etag,
            'X-Content-Type-Options': 'nosniff',
            Vary: 'Accept-Encoding',
            'Cache-Control': asset.immutable
                ? 'public, max-age=31536000, immutable'
                : 'no-cache'
        };

        if (targetPath === '/index.html') {
            headers['X-Frame-Options'] = 'SAMEORIGIN';
            headers['Referrer-Policy'] = 'strict-origin-when-cross-origin';
        }

        if (req.headers['if-none-match'] === asset.etag) {
            res.writeHead(304, headers);
            res.end();
            return;
        }

        const acceptEnc = String(req.headers['accept-encoding'] || '');
        let body = asset.raw;
        if (asset.br && acceptEnc.includes('br')) {
            headers['Content-Encoding'] = 'br';
            body = asset.br;
        } else if (asset.gz && acceptEnc.includes('gzip')) {
            headers['Content-Encoding'] = 'gzip';
            body = asset.gz;
        }

        res.writeHead(200, headers);
        res.end(method === 'HEAD' ? undefined : body);
    });

    server.keepAliveTimeout = 65_000;
    server.headersTimeout = 66_000;
    server.requestTimeout = 10_000;

    return { server, ratesStore, buildSvgResponsePayload };
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
    const port = Number(process.env.PORT) || 3000;
    const { server, ratesStore } = createAppServer();
    ratesStore.startBackground();

    server.listen(port, '0.0.0.0', () => {
        console.log(`vps-jsq listening on http://0.0.0.0:${port}`);
    });

    const shutdown = () => {
        ratesStore.stop();
        server.close(() => process.exit(0));
        if (typeof server.closeIdleConnections === 'function') {
            server.closeIdleConnections();
        }
        setTimeout(() => process.exit(0), 3000).unref();
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
}
