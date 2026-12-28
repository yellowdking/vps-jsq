import { CURRENCY_SYMBOLS, VALID_CYCLES, MAX_MACHINES, MAX_POOL_MEMBERS } from '../core/constants.js';
import { getNowUTC8, parseDateUTC, parseTimeHHMM, addDaysISO } from '../core/date.js';
import { calculateMachineValuation } from '../core/valuation.js';
import { sanitizeText, normalizeHardware } from '../core/specs.js';

/**
 * Parse and validate optional calculator parameters from a URL query string (v2.0.0 compatible).
 */
export function parseShareParams(search) {
    if (!search || typeof search !== 'string') return null;
    const params = new URLSearchParams(search);
    const result = {};
    let hasAny = false;

    const price = params.get('price');
    if (price !== null && price !== '' && Number.isFinite(Number(price)) && Number(price) >= 0) {
        result.price = String(Number(price));
        hasAny = true;
    }

    const currency = params.get('currency')?.toUpperCase();
    if (currency && Object.prototype.hasOwnProperty.call(CURRENCY_SYMBOLS, currency)) {
        result.currency = currency;
        hasAny = true;
    }

    const cycle = Number(params.get('cycle'));
    if (VALID_CYCLES.includes(cycle)) {
        result.cycle = String(cycle);
        hasAny = true;
    }

    const dueRaw = params.get('due');
    if (dueRaw) {
        const [dPart] = dueRaw.split('_');
        if (parseDateUTC(dPart) !== null) {
            result.dueDate = dPart;
            hasAny = true;
        }
    }

    const tradeRaw = params.get('trade');
    if (tradeRaw) {
        const [tPart] = tradeRaw.split('_');
        if (parseDateUTC(tPart) !== null) {
            result.tradeDate = tPart;
            hasAny = true;
        }
    }

    const rate = params.get('rate');
    if (rate !== null && rate !== '' && Number.isFinite(Number(rate)) && Number(rate) > 0) {
        result.customRate = String(Number(rate));
        hasAny = true;
    }

    return hasAny ? result : null;
}

/**
 * Build a shareable query string from current calculator inputs (v2.0.0 compatible).
 */
export function buildShareQuery({ price, currency, cycle, dueDate, tradeDate, customRate }) {
    const params = new URLSearchParams();
    if (price !== '' && price !== undefined && Number(price) >= 0) params.set('price', String(price));
    if (currency && Object.prototype.hasOwnProperty.call(CURRENCY_SYMBOLS, currency)) params.set('currency', currency);
    if (VALID_CYCLES.includes(Number(cycle))) params.set('cycle', String(cycle));
    if (dueDate && parseDateUTC(dueDate) !== null) params.set('due', dueDate);
    if (tradeDate && parseDateUTC(tradeDate) !== null) params.set('trade', tradeDate);
    if (customRate !== '' && customRate !== undefined && Number(customRate) > 0 && currency !== 'CNY') {
        params.set('rate', String(customRate));
    }
    return params.toString();
}

function parseDateTimeToken(token) {
    if (!token || typeof token !== 'string') return { date: '', time: '', hasTime: false };
    const parts = token.split('_');
    const date = parseDateUTC(parts[0]) !== null ? parts[0] : '';
    if (!date) return { date: '', time: '', hasTime: false };
    if (parts[1] && /^\d{4}$/.test(parts[1])) {
        const hhmm = `${parts[1].slice(0, 2)}:${parts[1].slice(2, 4)}`;
        if (parseTimeHHMM(hhmm) !== null) {
            return { date, time: hhmm, hasTime: true };
        }
    }
    return { date, time: '00:00', hasTime: false };
}

function formatDateTimeToken(date, time, useExactTime) {
    if (!date || parseDateUTC(date) === null) return '';
    if (!useExactTime) return date;
    const hhmm = parseTimeHHMM(time) !== null ? time.replace(':', '') : '0000';
    return `${date}_${hhmm}`;
}

function parseSpecParam(specRaw) {
    if (!specRaw || typeof specRaw !== 'string') return { hw: normalizeHardware({}), tags: [] };
    const segments = specRaw.split('~').map((s) => s.trim()).filter(Boolean);
    if (segments.length === 0) return { hw: normalizeHardware({}), tags: [] };

    let hw = normalizeHardware({});
    let tagStartIdx = 0;
    if (segments[0].includes('_')) {
        const [cpu = '', mem = '', disk = '', traffic = '', bw = ''] = segments[0].split('_');
        hw = normalizeHardware({ cpu, mem, disk, traffic, bw });
        tagStartIdx = 1;
    }
    const tags = segments
        .slice(tagStartIdx)
        .map((t) => sanitizeText(t, 14))
        .filter(Boolean)
        .slice(0, 6);
    return { hw, tags };
}

function encodeSpecSegments(hw = {}, tags = []) {
    const norm = normalizeHardware(hw);
    const hwFields = [norm.cpu, norm.mem, norm.disk, norm.traffic, norm.bw];
    while (hwFields.length > 0 && !hwFields[hwFields.length - 1]) {
        hwFields.pop();
    }
    const segs = [];
    if (hwFields.length > 0) {
        segs.push(hwFields.length === 1 ? `${hwFields[0]}_` : hwFields.join('_'));
    }
    if (Array.isArray(tags)) {
        tags.slice(0, 6).forEach((t) => {
            const clean = sanitizeText(String(t || ''), 14);
            if (clean) segs.push(clean);
        });
    }
    return segs.join('~');
}

function trimTrailingEmpty(arr) {
    const copy = [...arr];
    while (copy.length > 0 && !copy[copy.length - 1]) {
        copy.pop();
    }
    return copy;
}

function readRate(raw) {
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? String(value) : '';
}

function restoreRate(rates, code, raw) {
    const value = readRate(raw);
    if (value && code !== 'CNY') rates[code] = value;
}

/**
 * Encode full application state (single/multi valuation or split mode) into BBCode/Markdown-safe query string.
 */
export function encodeStateToQuery(state = {}, options = {}) {
    const params = new URLSearchParams();
    const activeTab = options.tab || state.activeTab || 'valuation';
    const dailyAutoUpdate = Boolean(options.dailyAutoUpdate);
    const customRates = state.valuation?.customRates || {};
    // Only persist the currencies actually used. Daily cards keep following live rates.
    const rateFor = (code, override) => {
        if (code === 'CNY') return '';
        return readRate(override) || readRate(customRates[code])
            || (dailyAutoUpdate ? '' : readRate(state.ratesInfo?.rates?.[code]));
    };

    if (activeTab === 'split' || activeTab === 'pool') {
        const s = state.split || {};
        params.set('tab', 'pool');
        if (s.benchmark === 'remaining') params.set('pmode', 'rem');
        if (s.price !== '' && s.price !== undefined && Number(s.price) >= 0) params.set('price', String(s.price));
        if (s.currency && CURRENCY_SYMBOLS[s.currency]) params.set('currency', s.currency);
        if (s.settleCurrency && CURRENCY_SYMBOLS[s.settleCurrency] && s.settleCurrency !== 'CNY') {
            params.set('settle', s.settleCurrency);
        }
        const source = s.currency || 'USD';
        const target = s.settleCurrency || 'CNY';
        const rate = rateFor(source, s.customRates?.[source]);
        const srate = rateFor(target, s.customRates?.[target]);
        if (rate) params.set('rate', rate);
        if (srate && target !== source) params.set('srate', srate);
        if (options.cardTheme) params.set('theme', options.cardTheme);
        if (Number(s.cycle) > 0) params.set('cycle', String(Math.round(Number(s.cycle))));
        if (s.benchmark === 'remaining' && s.dueDate && parseDateUTC(s.dueDate) !== null) params.set('due', s.dueDate);
        if (!dailyAutoUpdate && s.tradeDate && parseDateUTC(s.tradeDate) !== null) params.set('trade', s.tradeDate);
        if (s.method === 'weighted' && Array.isArray(s.members) && s.members.length > 0) {
            s.members.slice(0, MAX_POOL_MEMBERS).forEach((m) => {
                const w = Number(m.weight) || 0;
                const name = sanitizeText(String(m.name || ''), 20);
                const d = m.days !== undefined && m.days !== '' && Number(m.days) !== Number(s.cycle)
                    ? String(Math.max(0, Number(m.days)))
                    : '';
                const parts = trimTrailingEmpty([String(w), name, d]);
                params.append('u', parts.join('~'));
            });
        } else if (Number(s.memberCount) > 0) {
            params.set('n', String(Math.min(MAX_POOL_MEMBERS, Math.max(1, Math.round(Number(s.memberCount))))));
        }
        return params.toString().replace(/%7E/gi, '~');
    }

    const v = state.valuation || {};
    const machines = Array.isArray(v.machines) ? v.machines.slice(0, MAX_MACHINES) : [];
    const activeMachines = machines.filter((m) => m.price !== '' && m.price !== null && m.price !== undefined);
    const listToEncode = activeMachines.length > 0 ? activeMachines : machines.slice(0, 1);

    const paidCycles = listToEncode.map((m) => {
        if (!m.hasDiffRenewal || m.renewPrice === '') return 0;
        return calculateMachineValuation(m, v).renewalCycles || Number(m.prepaidRenewals) || 0;
    });
    if (paidCycles.some(Boolean)) params.set('rc', paidCycles.join('.'));
    const useExactTime = Boolean(v.useExactTime);
    if (!dailyAutoUpdate && v.tradeDate && parseDateUTC(v.tradeDate) !== null) {
        params.set('trade', formatDateTimeToken(v.tradeDate, v.tradeTime || '00:00', useExactTime));
    }

    if (listToEncode.length <= 1) {
        const m = listToEncode[0] || {};
        if (m.price !== '' && m.price !== undefined && Number(m.price) >= 0) params.set('price', String(m.price));
        const cur = CURRENCY_SYMBOLS[m.currency] ? m.currency : 'USD';
        params.set('currency', cur);
        if (Number(m.cycle) > 0) params.set('cycle', String(Math.round(Number(m.cycle))));
        if (m.dueDate && parseDateUTC(m.dueDate) !== null) {
            params.set('due', formatDateTimeToken(m.dueDate, m.dueTime || '00:00', useExactTime));
        }
        const mRate = rateFor(cur, m.rate);
        if (mRate && Number(mRate) > 0 && cur !== 'CNY') params.set('rate', String(mRate));
        if (m.hasDiffRenewal && m.renewPrice !== '' && m.renewPrice !== undefined && Number(m.renewPrice) >= 0) {
            params.set('renew', String(m.renewPrice));
        }
        const name = sanitizeText(String(m.name || ''), 32);
        if (name) params.set('name', name);
        const specStr = encodeSpecSegments(m.hw, m.tags);
        if (specStr) params.set('spec', specStr);
    } else {
        listToEncode.forEach((m) => {
            const cur = CURRENCY_SYMBOLS[m.currency] ? m.currency : 'USD';
            const mRate = rateFor(cur, m.rate);
            const renewStr = m.hasDiffRenewal && m.renewPrice !== '' ? String(m.renewPrice) : '';
            const itemAskStr = v.pricing?.scope === 'per_machine' && m.itemAsk !== '' ? String(m.itemAsk) : '';
            const nameStr = sanitizeText(String(m.name || ''), 32);
            const hwFields = [
                normalizeHardware(m.hw).cpu,
                normalizeHardware(m.hw).mem,
                normalizeHardware(m.hw).disk,
                normalizeHardware(m.hw).traffic,
                normalizeHardware(m.hw).bw
            ];
            while (hwFields.length > 0 && !hwFields[hwFields.length - 1]) hwFields.pop();
            const hwStr = hwFields.length === 1 ? `${hwFields[0]}_` : hwFields.join('_');
            const tags = Array.isArray(m.tags) ? m.tags.map((t) => sanitizeText(t, 14)).filter(Boolean).slice(0, 6) : [];
            const row = trimTrailingEmpty([
                m.price !== '' && m.price !== undefined ? String(m.price) : '0',
                cur,
                String(Math.round(Number(m.cycle) || 365)),
                formatDateTimeToken(m.dueDate, m.dueTime || '00:00', useExactTime),
                renewStr,
                mRate,
                itemAskStr,
                nameStr,
                hwStr,
                ...tags
            ]);
            params.append('m', row.join('~'));
        });
    }

    const settle = CURRENCY_SYMBOLS[v.settleCurrency] ? v.settleCurrency : 'CNY';
    if (settle !== 'CNY') {
        params.set('settle', settle);
        const srate = rateFor(settle);
        if (srate) params.set('srate', srate);
    }

    const pricing = v.pricing || {};
    if (pricing.scope === 'per_machine' && listToEncode.length >= 2) {
        params.set('pm', 'm');
    } else if (pricing.askValue !== '' && pricing.askValue !== undefined && Number.isFinite(Number(pricing.askValue))) {
        if (pricing.askMode === 'premium_amount') {
            params.set('pm', 'a');
            params.set('pv', String(pricing.askValue));
        } else if (pricing.askMode === 'premium_pct') {
            params.set('pm', 'p');
            params.set('pv', String(pricing.askValue));
        } else {
            params.set('ask', String(pricing.askValue));
        }
    }
    if (pricing.floorInteger) params.set('fl', '1');

    const fees = v.fees || {};
    if (Number(fees.credit) > 0) {
        const cur = fees.creditCurrency || settle;
        params.set('cr', trimTrailingEmpty([fees.credit, cur, rateFor(cur)]).join('~'));
    }
    if (Number(fees.pushFee) > 0) {
        const payerCode = fees.pushPayer === 'seller' ? 's' : fees.pushPayer === 'split' ? 'h' : 'b';
        const cur = fees.pushCurrency || settle;
        params.set('pf', trimTrailingEmpty([fees.pushFee, cur, payerCode, rateFor(cur)]).join('~'));
    }
    if (Number(fees.escrowPct) > 0) {
        const payerCode = fees.escrowPayer === 'seller' ? 's' : fees.escrowPayer === 'split' ? 'h' : 'b';
        params.set('ef', `${fees.escrowPct}~${payerCode}`);
    }

    if (options.cardTheme && options.cardTheme !== 'obsidian') {
        params.set('theme', options.cardTheme);
    }
    if (options.showOriginalPrice === false) params.set('ho', '1');
    if (options.showSpecs === false) params.set('hs', '1');
    if (options.showDetails === false) params.set('hd', '1');
    if (options.showRates === false) params.set('hr', '1');

    return params.toString().replace(/%7E/gi, '~');
}

/**
 * Decode URL query string into normalized state object.
 */
export function decodeStateFromQuery(search, fallbackNow = getNowUTC8()) {
    if (!search || typeof search !== 'string') return null;
    const raw = search.startsWith('?') ? search.slice(1) : search;
    if (!raw) return null;

    const params = new URLSearchParams(raw);
    const tabParam = params.get('tab');
    const modeParam = params.get('mode');
    const isPool = tabParam === 'pool' || modeParam === 'split';

    if (isPool) {
        const benchmark = params.get('pmode') === 'rem' ? 'remaining' : 'renew';
        const price = params.get('price');
        const currency = params.get('currency')?.toUpperCase();
        const settle = params.get('settle')?.toUpperCase();
        const cycle = Number(params.get('cycle'));
        const dueTok = parseDateTimeToken(params.get('due'));
        const tradeTok = parseDateTimeToken(params.get('trade'));
        const uParams = params.getAll('u').slice(0, MAX_POOL_MEMBERS);
        const nParam = Number(params.get('n'));

        const members = uParams.map((row, idx) => {
            const [w = '1', name = '', days = ''] = row.split('~');
            const numW = Number(w);
            return {
                id: `u${idx + 1}`,
                name: sanitizeText(name, 20) || `成员 ${idx + 1}`,
                weight: Number.isFinite(numW) && numW >= 0 ? numW : 1,
                days: days !== '' && Number.isFinite(Number(days)) && Number(days) >= 0 ? Number(days) : ''
            };
        });

        const source = currency && CURRENCY_SYMBOLS[currency] ? currency : 'USD';
        const target = settle && CURRENCY_SYMBOLS[settle] ? settle : 'CNY';
        const customRates = {};
        restoreRate(customRates, source, params.get('rate'));
        restoreRate(customRates, target, params.get('srate'));
        return {
            activeTab: 'split',
            dailyAutoUpdate: !tradeTok.date,
            split: {
                customRates,
                benchmark,
                method: members.length > 0 ? 'weighted' : 'equal',
                price: price !== null && price !== '' && Number.isFinite(Number(price)) && Number(price) >= 0 ? String(Number(price)) : '',
                currency: source,
                settleCurrency: target,
                cycle: Number.isFinite(cycle) && cycle > 0 ? Math.round(cycle) : 365,
                dueDate: dueTok.date || addDaysISO(fallbackNow.date, 365),
                tradeDate: tradeTok.date || fallbackNow.date,
                memberCount: Number.isFinite(nParam) && nParam >= 1 ? Math.min(MAX_POOL_MEMBERS, Math.round(nParam)) : 4,
                members: members.length > 0 ? members : [
                    { id: 'u1', name: '车主', weight: 1, days: '' },
                    { id: 'u2', name: '成员 2', weight: 1, days: '' }
                ]
            }
        };
    }

    const customRates = {};
    const tradeTok = parseDateTimeToken(params.get('trade'));
    let useExactTime = tradeTok.hasTime;
    const tradeDate = tradeTok.date || fallbackNow.date;
    const tradeTime = tradeTok.hasTime ? tradeTok.time : fallbackNow.time;

    const mParams = params.getAll('m').slice(0, MAX_MACHINES);
    const machines = [];

    if (mParams.length > 0) {
        mParams.forEach((rawRow, idx) => {
            const parts = rawRow.split('~');
            const [
                priceStr = '',
                curRaw = 'USD',
                cycleRaw = '365',
                dueRaw = '',
                renewStr = '',
                rateStr = '',
                itemAskStr = '',
                nameStr = '',
                hwStr = '',
                ...tagRest
            ] = parts;
            const cur = CURRENCY_SYMBOLS[curRaw.toUpperCase()] ? curRaw.toUpperCase() : 'USD';
            const cycleNum = Number(cycleRaw);
            const dueTok = parseDateTimeToken(dueRaw);
            if (dueTok.hasTime) useExactTime = true;
            const parsedRate = Number(rateStr);
            if (Number.isFinite(parsedRate) && parsedRate > 0 && cur !== 'CNY') {
                customRates[cur] = String(parsedRate);
            }
            const [cpu = '', mem = '', disk = '', traffic = '', bw = ''] = (hwStr || '').split('_');
            const validPrice = priceStr !== '' && Number.isFinite(Number(priceStr)) && Number(priceStr) >= 0 ? String(Number(priceStr)) : '';
            const validRenew = renewStr !== '' && Number.isFinite(Number(renewStr)) && Number(renewStr) >= 0 ? String(Number(renewStr)) : '';

            machines.push({
                id: `m${idx + 1}`,
                name: sanitizeText(nameStr, 32),
                price: validPrice,
                currency: cur,
                cycle: Number.isFinite(cycleNum) && cycleNum > 0 ? Math.round(cycleNum) : 365,
                dueDate: dueTok.date || addDaysISO(tradeDate, 365),
                dueTime: dueTok.hasTime ? dueTok.time : '00:00',
                hasDiffRenewal: validRenew !== '',
                renewPrice: validRenew,
                rate: Number.isFinite(parsedRate) && parsedRate > 0 ? String(parsedRate) : '',
                itemAsk: itemAskStr !== '' && Number.isFinite(Number(itemAskStr)) && Number(itemAskStr) >= 0 ? String(Number(itemAskStr)) : '',
                hw: normalizeHardware({ cpu, mem, disk, traffic, bw }),
                tags: tagRest.map((t) => sanitizeText(t, 14)).filter(Boolean).slice(0, 6)
            });
        });
    } else {
        const price = params.get('price');
        const curRaw = params.get('currency')?.toUpperCase();
        const cycle = Number(params.get('cycle'));
        const dueTok = parseDateTimeToken(params.get('due'));
        if (dueTok.hasTime) useExactTime = true;
        const rate = params.get('rate');
        const renew = params.get('renew');
        const name = params.get('name');
        const spec = parseSpecParam(params.get('spec'));

        const hasSingleSignal = Boolean(
            (price !== null && price !== '' && Number.isFinite(Number(price)) && Number(price) >= 0) ||
            (curRaw && CURRENCY_SYMBOLS[curRaw]) ||
            (Number.isFinite(cycle) && cycle > 0) ||
            dueTok.date ||
            tradeTok.date ||
            (rate !== null && Number(rate) > 0) ||
            name ||
            params.get('spec')
        );

        if (!hasSingleSignal && !params.get('ask') && !params.get('pm')) {
            return null;
        }

        const cur = curRaw && CURRENCY_SYMBOLS[curRaw] ? curRaw : 'USD';
        const validRate = rate !== null && rate !== '' && Number.isFinite(Number(rate)) && Number(rate) > 0
            ? String(Number(rate))
            : '';
        if (validRate && cur !== 'CNY') customRates[cur] = validRate;

        const validRenew = renew !== null && renew !== '' && Number.isFinite(Number(renew)) && Number(renew) >= 0
            ? String(Number(renew))
            : '';

        machines.push({
            id: 'm1',
            name: sanitizeText(name || '', 32),
            price: price !== null && price !== '' && Number.isFinite(Number(price)) && Number(price) >= 0 ? String(Number(price)) : '',
            currency: cur,
            cycle: Number.isFinite(cycle) && cycle > 0 ? Math.round(cycle) : 365,
            dueDate: dueTok.date || addDaysISO(tradeDate, 365),
            dueTime: dueTok.hasTime ? dueTok.time : '00:00',
            hasDiffRenewal: validRenew !== '',
            renewPrice: validRenew,
            rate: validRate,
            itemAsk: '',
            hw: spec.hw,
            tags: spec.tags
        });
    }

    const renewalCounts = (params.get('rc') || '').split('.');
    machines.forEach((machine, index) => {
        const count = Number(renewalCounts[index]);
        machine.prepaidRenewals = machine.hasDiffRenewal && Number.isSafeInteger(count) && count > 0 ? String(count) : '';
    });

    const settleRaw = params.get('settle')?.toUpperCase();
    const settleCurrency = settleRaw && CURRENCY_SYMBOLS[settleRaw] ? settleRaw : 'CNY';
    const srate = Number(params.get('srate'));
    if (Number.isFinite(srate) && srate > 0 && settleCurrency !== 'CNY') {
        customRates[settleCurrency] = String(srate);
    }

    const pm = params.get('pm');
    const pv = params.get('pv');
    const ask = params.get('ask');
    let pricing = { scope: 'bundle', askMode: 'price', askValue: '', floorInteger: params.get('fl') === '1' };

    if (pm === 'm' && machines.length >= 2) {
        pricing.scope = 'per_machine';
    } else if (pm === 'a' && pv !== null && Number.isFinite(Number(pv))) {
        pricing.askMode = 'premium_amount';
        pricing.askValue = String(Number(pv));
    } else if (pm === 'p' && pv !== null && Number.isFinite(Number(pv))) {
        pricing.askMode = 'premium_pct';
        pricing.askValue = String(Number(pv));
    } else if (ask !== null && ask !== '' && Number.isFinite(Number(ask)) && Number(ask) >= 0) {
        pricing.askMode = 'price';
        pricing.askValue = String(Number(ask));
    }

    const fees = {
        credit: '',
        creditCurrency: settleCurrency,
        pushFee: '',
        pushCurrency: settleCurrency,
        pushPayer: 'buyer',
        escrowPct: '',
        escrowPayer: 'buyer'
    };

    const cr = params.get('cr');
    if (cr) {
        const [amt = '', cur = settleCurrency, rate] = cr.split('~');
        if (Number.isFinite(Number(amt)) && Number(amt) > 0) {
            fees.credit = String(Number(amt));
            fees.creditCurrency = CURRENCY_SYMBOLS[cur.toUpperCase()] ? cur.toUpperCase() : settleCurrency;
            restoreRate(customRates, fees.creditCurrency, rate);
        }
    }

    const pf = params.get('pf');
    if (pf) {
        const [amt = '', cur = settleCurrency, payer = 'b', rate] = pf.split('~');
        if (Number.isFinite(Number(amt)) && Number(amt) > 0) {
            fees.pushFee = String(Number(amt));
            fees.pushCurrency = CURRENCY_SYMBOLS[cur.toUpperCase()] ? cur.toUpperCase() : settleCurrency;
            restoreRate(customRates, fees.pushCurrency, rate);
            fees.pushPayer = payer === 's' ? 'seller' : payer === 'h' ? 'split' : 'buyer';
        }
    }

    const ef = params.get('ef');
    if (ef) {
        const [pct = '', payer = 'b'] = ef.split('~');
        if (Number.isFinite(Number(pct)) && Number(pct) > 0) {
            fees.escrowPct = String(Number(pct));
            fees.escrowPayer = payer === 's' ? 'seller' : payer === 'h' ? 'split' : 'buyer';
        }
    }

    const themeParam = params.get('theme');
    const cardTheme = themeParam || 'obsidian';

    return {
        activeTab: 'valuation',
        cardTheme,
        dailyAutoUpdate: !tradeTok.date,
        showOriginalPrice: params.get('ho') !== '1',
        showSpecs: params.get('hs') !== '1',
        showDetails: params.get('hd') !== '1',
        showRates: params.get('hr') !== '1',
        valuation: {
            machines,
            tradeDate,
            tradeTime,
            useExactTime,
            settleCurrency,
            customRates,
            pricing,
            fees
        }
    };
}
