import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAppServer } from '../server.js';

function createMockRatesStore() {
    return {
        getSnapshot: () => ({
            rates: { CNY: 1, USD: 7.0, USDT: 7.0, EUR: 7.8 },
            source: 'mock-test',
            isFallback: false,
            updatedAt: 1700000000000
        }),
        startBackground: () => {},
        stop: () => {}
    };
}

test('server routes handle /healthz, /api/rates, /card.svg security/cache/304/414 and static assets', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vps-jsq-srv-'));
    fs.writeFileSync(path.join(tmpDir, 'index.html'), '<!doctype html><html><title>VPS 剩余价值计算器</title></html>');
    const { server } = createAppServer({ distDir: tmpDir, ratesStore: createMockRatesStore() });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    try {
        const health = await fetch(`${base}/healthz`);
        assert.equal(health.status, 200);
        assert.equal(await health.text(), 'ok\n');

        const ratesRes = await fetch(`${base}/api/rates`);
        assert.equal(ratesRes.status, 200);
        const ratesJson = await ratesRes.json();
        assert.equal(ratesJson.rates.USDT, 7.0);

        const svgRes = await fetch(`${base}/card.svg?price=36.99&currency=USD&cycle=365&due=2027-08-17`);
        assert.equal(svgRes.status, 200);
        assert.match(svgRes.headers.get('content-type') || '', /image\/svg\+xml/);
        assert.match(svgRes.headers.get('content-security-policy') || '', /sandbox/);
        assert.equal(svgRes.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(svgRes.headers.get('cross-origin-resource-policy'), 'cross-origin');
        const etag = svgRes.headers.get('etag');
        assert.ok(etag);
        const svgBody = await svgRes.text();
        assert.match(svgBody, /^<svg /);
        assert.match(svgBody, /width="704" height="380"/);

        const compactSvgRes = await fetch(`${base}/card.svg?r=55&c=USD&t=365&s=2026-12-25&e=2027-12-25&fx=7.0&theme=night`);
        assert.equal(compactSvgRes.status, 200);
        const compactSvgBody = await compactSvgRes.text();
        assert.match(compactSvgBody, /385\.00/);

        const svg304 = await fetch(`${base}/card.svg?price=36.99&currency=USD&cycle=365&due=2027-08-17`, {
            headers: { 'If-None-Match': etag }
        });
        assert.equal(svg304.status, 304);

        const longRes = await fetch(`${base}/card.svg?name=${'a'.repeat(2100)}`);
        assert.equal(longRes.status, 414);

        const indexRes = await fetch(`${base}/`);
        assert.equal(indexRes.status, 200);
        assert.equal(indexRes.headers.get('x-content-type-options'), 'nosniff');
        assert.match(await indexRes.text(), /VPS 剩余价值/);
    } finally {
        await new Promise((resolve) => server.close(resolve));
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test('card cache respects fee payer changes, including conditional requests on the same server', async (t) => {
    const { server } = createAppServer({ ratesStore: createMockRatesStore() });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const url = `http://127.0.0.1:${server.address().port}/card.svg?currency=CNY&price=100&cycle=365&trade=2026-12-28&due=2027-12-28&ask=120&pf=10~CNY~`;
    const buyer = await fetch(url + 'b');
    assert.match(await buyer.text(), /买家实付 ¥130\.00 · 卖家实收 ¥120\.00/);
    const seller = await fetch(url + 's', { headers: { 'If-None-Match': buyer.headers.get('etag') } });
    assert.equal(seller.status, 200);
    assert.notEqual(seller.headers.get('etag'), buyer.headers.get('etag'));
    assert.match(await seller.text(), /买家实付 ¥120\.00 · 卖家实收 ¥110\.00/);
    const unchanged = await fetch(url + 's', { headers: { 'If-None-Match': seller.headers.get('etag') } });
    assert.equal(unchanged.status, 304);
});

test('pool cards render custom rates and zero-value bills, including expired daily cards', () => {
    const { buildSvgResponsePayload } = createAppServer();
    const rates = createMockRatesStore().getSnapshot();
    const now = Date.parse('2026-12-28T00:00:00Z');
    const pool = '?tab=pool&currency=USD&rate=7.2&n=4&price=100';
    const original = buildSvgResponsePayload(pool, rates, now);
    assert.match(original.svg, /¥180\.00/);
    for (const query of [pool + '&pmode=rem&due=2026-12-27', pool + '&u=0~A&u=0~B', '?tab=pool&price=0']) {
        const empty = buildSvgResponsePayload(query, rates, now);
        assert.match(empty.svg, /¥0\.00/);
        assert.notEqual(empty.etag, original.etag);
    }
});
