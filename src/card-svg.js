import { CURRENCY_SYMBOLS, formatMoney } from './calculator.js';
import { getCycleTheme } from './cycles.js';

export const CARD_THEME_OPTIONS = [
    { id: 'dark', label: '深色', dot: '#fbbf24' },
    { id: 'light', label: '浅色', dot: '#f59e0b' }
];

const DARK_ALIASES = new Set(['dark', 'night', 'obsidian', 'terminal']);
const LIGHT_ALIASES = new Set(['light', 'day', 'receipt', 'amber', 'glacier', 'poster']);

export function resolveCardTheme(themeName) {
    const raw = String(themeName || '').trim().toLowerCase();
    if (LIGHT_ALIASES.has(raw)) return { id: 'light', dark: false };
    if (DARK_ALIASES.has(raw)) return { id: 'dark', dark: true };
    return { id: 'dark', dark: true };
}

/**
 * Strictly escape XML special characters and strip illegal control characters.
 */
export function escapeXml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Estimate rendered pixel width of a string using Unicode width weights + 8% safety margin.
 */
export function estimateTextWidth(text, fontSize = 12) {
    let units = 0;
    for (const ch of String(text || '')) {
        const code = ch.codePointAt(0) || 0;
        if (code >= 0x2E80) {
            units += 1.0;
        } else if (code >= 48 && code <= 57) {
            units += 0.6;
        } else if (code >= 65 && code <= 90) {
            units += 0.68;
        } else if ('iljtfrI1.,:| '.includes(ch)) {
            units += 0.36;
        } else if ('mwMW@%'.includes(ch)) {
            units += 0.85;
        } else {
            units += 0.56;
        }
    }
    return units * fontSize * 1.08;
}

/**
 * Truncate string cleanly to stay within maxPx.
 */
export function truncateByPx(text, maxPx, fontSize = 12) {
    const s = String(text || '');
    if (estimateTextWidth(s, fontSize) <= maxPx) return s;
    let out = '';
    for (const ch of s) {
        if (estimateTextWidth(`${out}${ch}…`, fontSize) > maxPx) break;
        out += ch;
    }
    return out ? `${out}…` : '…';
}

function fitFontSize(text, maxSize, maxWidth) {
    const est = estimateTextWidth(text, maxSize);
    if (est <= maxWidth || est <= 0) return maxSize;
    return Math.max(10, Math.floor((maxSize * maxWidth) / est));
}

function getPalette(dark) {
    return {
        dark,
        ink: dark ? '#e4e4e7' : '#1e293b',
        muted: dark ? '#9999a5' : '#64748b',
        soft: dark ? '#80808d' : '#8998ad',
        panel: dark ? '#22222a' : '#f6f8fa',
        cardFill: dark ? '#242429' : '#fcfcfe',
        fieldFill: dark ? '#1d1d22' : '#ffffff',
        fieldOpacity: dark ? '1' : '0.68',
        fieldStroke: dark ? '#3f3f46' : '#94a3b8',
        fieldStrokeOpacity: dark ? '1' : '0.38',
        line: dark ? '#3a3a42' : '#dfe4ec',
        amber: dark ? '#fbbf24' : '#f59e0b',
        green: dark ? '#34d399' : '#059669',
        red: dark ? '#f87171' : '#dc2626',
        violet: dark ? '#c4b5fd' : '#6d28d9',
        paperTop: dark ? '#16161a' : '#fafafb',
        paperBottom: dark ? '#0b0b0e' : '#f0f0f4',
        titleInk: dark ? '#a1a1aa' : '#475569',
        creditInk: dark ? '#71717a' : '#94a3b8'
    };
}

function buildIcons(p) {
    return {
        renewal: [p.dark ? '#60a5fa' : '#2563eb', '<path d="M6 1h7q7 0 5.8 6T11 14H8l-1 6H3zm14 6q-1 8-9 8H9l-1.4 8h4l.8-5H14q7 0 7.3-7.5Q21.5 8 20 7"/>'],
        cycle: [p.dark ? '#22d3ee' : '#0891b2', `<circle cx="12" cy="12" r="12"/><path d="M12 6v6l3 3" fill="none" stroke="${p.panel}" stroke-width="3" stroke-linecap="round"/>`],
        rate: ['none', '<path d="M3 17l6-6 4 4 8-8m-7 0h7v7" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'],
        due: [p.dark ? '#60a5fa' : '#3b82f6', '<path fill-rule="evenodd" d="M2 2h4V0h3v2h6V0h3v2h4q2 0 2 2v18q0 2-2 2H2q-2 0-2-2V4q0-2 2-2M3 5v3h18V5h-3v1h-3V5H9v1H6V5z"/>'],
        trade: [p.dark ? '#a78bfa' : '#7c3aed', '<path fill-rule="evenodd" d="M0 2Q0 0 2 0H12L24 12 12 24 0 12ZM4.5 7.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0"/>'],
        value: [p.green, '<path d="M3 3h18a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm10 10v-1h3v-2h-2.586l2.122-2.121-1.415-1.415L12 8.586 9.879 6.464 8.464 7.88 10.586 10H8v2h3v1H8v2h3v2h2v-2h3v-2h-3z"/>'],
        days: ['none', '<path fill="#f59e0b" d="M7 3h10q0 4-5 7-5-3-5-7"/><path fill="#3b82f6" d="M7 21h10q0-4-5-7-5 3-5 7"/><path stroke="#78716c" stroke-width="1.3" d="M6 3h12M6 21h12"/>'],
        premium: ['none', '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>'],
        sale: ['none', '<path d="M6 7h12M8 12h8M10 17h4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'],
        bundle: [p.dark ? '#fbbf24' : '#d97706', '<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/>'],
        users: [p.dark ? '#a78bfa' : '#7c3aed', '<circle cx="9" cy="8" r="4"/><path d="M2 20c0-3.5 3.2-6 7-6s7 2.5 7 6"/><circle cx="17.5" cy="9.5" r="2.8" opacity="0.8"/><path d="M17.5 14c2.4.4 4.5 2.1 4.5 5" opacity="0.8"/>']
    };
}

function renderLabel(icons, p, key, text, x, y, size = 14) {
    const [fill, paths] = icons[key];
    return `<g transform="translate(${x} ${y})" fill="${p.muted}" font-size="13" font-weight="700"><g transform="translate(7 -5) scale(${(size / 24).toFixed(4)})" fill="${fill}" color="${p.soft}"><g class="${key}-icon"><g transform="translate(-12 -12)">${paths}</g></g></g><text x="19">${escapeXml(text)}</text></g>`;
}

function renderFieldBox(p, x, y, width, height) {
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="11" fill="${p.fieldFill}" fill-opacity="${p.fieldOpacity}" stroke="${p.fieldStroke}" stroke-opacity="${p.fieldStrokeOpacity}"/>`;
}

function renderHeaderPills(p, badges, startX, maxRightX) {
    if (!Array.isArray(badges) || badges.length === 0) return '';
    let curX = startX;
    const out = [];
    for (const raw of badges.slice(0, 3)) {
        const label = truncateByPx(String(raw), 90, 11);
        const w = Math.ceil(estimateTextWidth(label, 11)) + 14;
        if (curX + w > maxRightX) break;
        out.push(
            `<rect x="${curX}" y="24" width="${w}" height="20" rx="6" fill="${p.dark ? '#ffffff' : '#0f172a'}" fill-opacity="${p.dark ? '0.07' : '0.05'}" stroke="${p.dark ? '#ffffff' : '#64748b'}" stroke-opacity="${p.dark ? '0.12' : '0.2'}"/>`,
            `<text x="${curX + w / 2}" y="38" text-anchor="middle" font-size="11" font-weight="600" fill="${p.muted}">${escapeXml(label)}</text>`
        );
        curX += w + 6;
    }
    return out.join('');
}

function renderRightStatus(p, dailyAutoUpdate, rightText = '') {
    if (dailyAutoUpdate) {
        return `<g transform="translate(676 38)">
            <circle cx="-54" cy="-3.5" r="3" fill="${p.green}"/>
            <text text-anchor="end" font-size="11" font-weight="600" fill="${p.creditInk}">每日更新</text>
        </g>`;
    }
    const label = rightText || 'VPS-JSQ';
    return `<text x="676" y="39" text-anchor="end" font-size="11" font-weight="500" fill="${p.creditInk}">${escapeXml(label)}</text>`;
}

function renderBaseDefs({ p, cardH, H = cardH + 84, barWidth = 100, animated = true, steps = 0 }) {
    const animCss = animated ? `
        @media (prefers-reduced-motion: no-preference) {
            .shine,.days-icon,.bar-light { animation: shine 10s ease-in-out infinite; }
            .days-icon { animation-name: turn; }
            .bar-light { animation-name: travel; }
            .fill { animation: grow 10s linear infinite; }
            .count { animation: count 10s steps(${steps || 1}) infinite; }
        }
        @keyframes grow { from { transform: scaleX(0) } 12.5%, to { transform: scaleX(1) } }
        @keyframes count { from { transform: translateY(${steps * 20}px) } 12.5%, to { transform: translateY(0) } }
        @keyframes shine {
            0% { transform: translateX(-80px); opacity: 0; }
            3%, 10% { opacity: .55; }
            13%, 100% { transform: translateX(400px); opacity: 0; }
        }
        @keyframes turn {
            0%, 6% { transform: rotate(0); }
            8% { transform: rotate(-14deg); }
            14% { transform: rotate(372deg); }
            16%, 100% { transform: rotate(360deg); }
        }
        @keyframes travel {
            0%, 13% { transform: translateX(-50px); opacity: 0; }
            15%, 18% { opacity: .9; }
            20%, 100% { transform: translateX(${barWidth}px); opacity: 0; }
        }` : '';

    return `<style>
        text { font-variant-numeric: tabular-nums lining-nums; font-kerning: normal; }
        ${animCss}
    </style>
    <defs>
        <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" fill="none" stroke="${p.ink}" stroke-opacity=".075"/>
        </pattern>
        <linearGradient id="paper" x2="0" y2="1"><stop stop-color="${p.paperTop}"/><stop offset="1" stop-color="${p.paperBottom}"/></linearGradient>
        <radialGradient id="ambientWarm" cx="76%" cy="20%" r="52%"><stop stop-color="#f59e0b" stop-opacity="${p.dark ? '.13' : '.12'}"/><stop offset="1" stop-color="#f59e0b" stop-opacity="0"/></radialGradient>
        <radialGradient id="ambientCool" cx="20%" cy="84%" r="48%"><stop stop-color="#6366f1" stop-opacity="${p.dark ? '.12' : '.08'}"/><stop offset="1" stop-color="#6366f1" stop-opacity="0"/></radialGradient>
        <linearGradient id="progress"><stop stop-color="#d97706"/><stop offset="1" stop-color="#fbbf24"/></linearGradient>
        <linearGradient id="gold" x2="0" y2="1"><stop offset=".1" stop-color="#fff9ed"/><stop offset=".9" stop-color="#fbbf24"/></linearGradient>
        <linearGradient id="glint"><stop stop-color="white" stop-opacity="0"/><stop offset=".5" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
        <linearGradient id="topline"><stop stop-color="#f59e0b" stop-opacity="0"/><stop offset=".5" stop-color="${p.amber}" stop-opacity="${p.dark ? '.46' : '.62'}"/><stop offset="1" stop-color="#f59e0b" stop-opacity="0"/></linearGradient>
        <filter id="glow" x="-30%" y="-80%" width="160%" height="260%"><feDropShadow dx="0" dy="0" stdDeviation="10" flood-color="#f59e0b" flood-opacity=".35"/></filter>
        <filter id="shadow" x="-10%" y="-20%" width="120%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="11" flood-color="${p.dark ? '#000000' : '#0f172a'}" flood-opacity="${p.dark ? '.44' : '.12'}"/></filter>
        <clipPath id="outer"><rect width="704" height="${H}" rx="20"/></clipPath>
        <clipPath id="card"><rect x="20" y="64" width="664" height="${cardH}" rx="24"/></clipPath>
        <clipPath id="digits"><use href="#amount"/></clipPath>
        <clipPath id="filled"><rect width="${Math.max(1, barWidth)}" height="6" rx="3"/></clipPath>
    </defs>`;
}

/**
 * Render single-machine or multi-machine valuation card SVG (704x380 widescreen frosted glass).
 */
export function renderCardSvg(portfolio, options = {}) {
    const { dark } = resolveCardTheme(options.theme);
    const p = getPalette(dark);
    const icons = buildIcons(p);
    const animated = options.animated !== false;
    const showSpecs = options.showSpecs !== false;
    const dailyAutoUpdate = Boolean(options.dailyAutoUpdate);

    const active = portfolio.activeMachines || [];
    if (active.length >= 2) {
        return renderMultiMachineSvg(portfolio, { p, icons, animated, showSpecs, dailyAutoUpdate });
    }

    const m = active[0] || {
        name: '',
        currency: 'USD',
        cycleDays: 365,
        cycleLabel: '年付',
        dueDate: portfolio.tradeDate,
        buyOrig: 0,
        renewOrig: 0,
        hasDiffRenewal: false,
        buySettle: 0,
        remainingOrig: 0,
        remainingSettle: 0,
        dailySettle: 0,
        daysRemaining: 0,
        hoursRemaining: 0,
        baseDays: 365,
        progress: 0,
        visualProgress: 0,
        exactExchangeRate: 1,
        isExpired: true,
        badges: []
    };

    const W = 704;
    const H = 380;
    const cardH = 296;
    const settleSym = portfolio.settleSymbol || '¥';
    const origSym = CURRENCY_SYMBOLS[m.currency] || m.currency;
    const cycleTheme = getCycleTheme(m.cycleDays || m.baseDays || 365);
    const cycleColor = dark ? cycleTheme.dark : cycleTheme.light;

    const days = Math.max(0, Math.round(m.daysRemaining || 0));
    const percent = days > 0 ? Math.max(1, Math.round(m.progress || 0)) : 0;
    const clampedPercent = Math.min(100, percent);
    const barX = 556 + Math.min(String(days).length, 4) * 10;
    const trackWidth = Math.max(56, 696 - barX);
    const barWidth = (trackWidth * clampedPercent) / 100;

    const amount = Number(portfolio.totalValue || 0).toFixed(2);
    const amountSize = fitFontSize(`${settleSym} ${amount}`, 68, 304);

    const hasQuote = Boolean(portfolio.hasAsk) && (Math.abs(portfolio.askDelta || 0) >= 0.005 || Math.abs((portfolio.askPrice || 0) - (portfolio.totalValue || 0)) >= 0.005);
    const premiumNum = Number(portfolio.askDelta || 0);
    const saleNum = Number(portfolio.askPrice || portfolio.totalValue || 0);
    const hasFeeNote = hasQuote && (portfolio.pushSettle > 0 || portfolio.escrowSettle > 0);

    const priceDisplay = m.hasDiffRenewal
        ? `${origSym} ${m.buyOrig}→${m.renewOrig}`
        : `${origSym} ${m.buyOrig}`;
    const converted = `≈ ${Number(m.buySettle || 0).toFixed(2)}${portfolio.settleCurrency === 'CNY' ? '元' : ` ${portfolio.settleCurrency}`}`;
    const priceSize = fitFontSize(`${priceDisplay} ${converted}`, 20, 206);

    const rateVal = Number(m.exactExchangeRate || 1).toFixed(4);
    const dailySuffix = ` · 日均 ${settleSym}${Number(m.dailySettle || 0).toFixed(2)}`;
    const equivalent = m.currency !== portfolio.settleCurrency
        ? `≈ ${Number(m.remainingOrig || 0).toFixed(2)} ${m.currency}${portfolio.creditSettle > 0 ? ` · 余额 ${settleSym}${portfolio.creditSettle.toFixed(2)}` : dailySuffix}`
        : `日均 ${settleSym}${Number(m.dailySettle || 0).toFixed(2)} / 天${portfolio.creditSettle > 0 ? ` · 余额 ${settleSym}${portfolio.creditSettle.toFixed(2)}` : ''}`;

    const steps = animated ? Math.min(percent, 40) : 0;
    const frames = Array.from({ length: steps }, (_, i) =>
        `<text y="${(i - steps) * 20}">${Math.round((percent * i) / steps)}%</text>`
    ).join('');

    const titleText = m.name ? truncateByPx(`🐔 ${m.name}`, 360, 24) : '🐔 VPS 剩余价值';
    const titleFontSize = m.name ? 23 : 27;
    const titleWidth = Math.ceil(estimateTextWidth(titleText, titleFontSize));
    const headerPills = showSpecs && m.badges?.length
        ? renderHeaderPills(p, m.badges, 28 + titleWidth + 12, 598)
        : '';

    const pctLabel = portfolio.askPremiumPct !== null && Math.abs(premiumNum) >= 0.005
        ? `${premiumNum > 0 ? '+' : ''}${portfolio.askPremiumPct.toFixed(1)}%`
        : '';

    const quoteBox = (x, key, title, numberText, color, badge = '') => `
        ${renderLabel(icons, p, key, title, x, 286, 15)}
        ${badge ? `<text x="${x + 146}" y="286" text-anchor="end" font-size="11" font-weight="700" fill="${color}">${escapeXml(badge)}</text>` : ''}
        <rect x="${x}" y="296" width="148" height="36" rx="11" fill="#ffffff" fill-opacity="${dark ? '.05' : '.62'}" stroke="${color}" stroke-opacity=".32"/>
        <text x="${x + 12}" y="320" font-weight="700" font-size="${fitFontSize(numberText, 17, 110)}" fill="${color}"><tspan fill="${p.soft}" font-size="12">${escapeXml(settleSym)} </tspan><tspan dx="2">${escapeXml(numberText)}</tspan></text>`;

    const dueFormatted = String(m.dueDate || portfolio.tradeDate || '').replaceAll('-', '/');
    const tradeFormatted = String(portfolio.tradeDate || '').replaceAll('-', '/');
    const premiumColor = premiumNum > 0.005 ? p.green : premiumNum < -0.005 ? p.red : p.muted;
    const premiumStr = `${premiumNum > 0.005 ? '+' : ''}${premiumNum.toFixed(2)}`;

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans, sans-serif" font-size="16" font-weight="500" fill="${p.ink}">
    <title>${escapeXml(`${m.name || 'VPS 剩余价值'} ${settleSym}${amount}，剩余 ${days} 天`)}</title>
    ${renderBaseDefs({ p, cardH, H, barWidth, animated, steps })}
    <g clip-path="url(#outer)">
    <rect width="${W}" height="${H}" fill="url(#paper)"/>
    <rect width="${W}" height="${H}" fill="url(#ambientWarm)"/>
    <rect width="${W}" height="${H}" fill="url(#ambientCool)"/>
    <rect width="${W}" height="${H}" fill="url(#grid)"/>
    </g>
    <text x="28" y="44" font-size="${titleFontSize}" font-weight="700" fill="${p.titleInk}">${escapeXml(titleText)}</text>
    ${headerPills}
    ${renderRightStatus(p, dailyAutoUpdate, 'VPS-JSQ')}
    <rect x="20" y="64" width="664" height="${cardH}" rx="24" fill="${p.cardFill}" filter="url(#shadow)"/>
    <g clip-path="url(#card)">
        <rect x="20" y="64" width="284" height="${cardH}" fill="${p.panel}"/>
        <path d="M304 64V360M48 174H276" stroke="${p.line}"/>
    </g>
    <rect x="20" y="64" width="664" height="${cardH}" rx="24" fill="none" stroke="#ffffff" stroke-opacity="${dark ? '.11' : '.92'}"/>
    <rect x="48" y="64" width="608" height="1" fill="url(#topline)"/>

    ${renderLabel(icons, p, 'renewal', m.hasDiffRenewal ? '首购 → 续费' : '续费', 48, 105)}
    ${renderFieldBox(p, 48, 116, 228, 40)}
    <text x="60" y="${136 + Math.round(priceSize * 0.35)}" font-size="${priceSize}" font-weight="600"><tspan fill="${p.soft}" font-size="${Math.min(16, priceSize)}" font-weight="500">${escapeXml(origSym)} </tspan>${escapeXml(m.hasDiffRenewal ? `${m.buyOrig}→${m.renewOrig}` : String(m.buyOrig))}<tspan dx="6" fill="${p.muted}" font-size="${fitFontSize(converted, 12.5, 92)}" font-weight="500">${escapeXml(converted)}</tspan></text>

    ${renderLabel(icons, p, 'cycle', '付款周期', 48, 205, 13)}
    ${renderLabel(icons, p, 'rate', m.currency === portfolio.settleCurrency ? `结算 · ${portfolio.settleCurrency}` : `汇率 · ${m.currency}`, 172, 205, 16)}
    <rect x="54" y="217" width="66" height="25" rx="9" fill="${cycleColor}" fill-opacity=".12" stroke="${cycleColor}" stroke-opacity=".55"/>
    <text x="87" y="235" text-anchor="middle" font-size="13.5" font-weight="700" fill="${cycleColor}">${escapeXml(m.cycleLabel || cycleTheme.name)}</text>
    <text x="179" y="235" text-anchor="middle" font-weight="400" fill="${p.soft}">${escapeXml(settleSym)}</text>
    <text x="191" y="235" font-size="${fitFontSize(rateVal, 16, 84)}" font-weight="700" fill="${p.amber}">${escapeXml(rateVal)}</text>
    <path d="M172 242.5H276" stroke="${dark ? '#52525b' : '#94a3b8'}"/>

    ${renderLabel(icons, p, 'due', '到期日期', 48, 288, 13)}
    ${renderLabel(icons, p, 'trade', '交易日期', 172, 288, 13)}
    ${renderFieldBox(p, 48, 298, 104, 36)}
    ${renderFieldBox(p, 172, 298, 104, 36)}
    <text x="100" y="321" text-anchor="middle" font-size="14">${escapeXml(dueFormatted)}</text>
    <text x="224" y="321" text-anchor="middle" font-size="14">${escapeXml(tradeFormatted)}</text>

    <g transform="translate(-96 ${hasQuote ? 0 : 39})">
        ${renderLabel(icons, p, 'value', portfolio.settleCurrency === 'CNY' ? '剩余价值' : `剩余价值 (${portfolio.settleCurrency})`, portfolio.settleCurrency === 'CNY' ? 677 : 640, 105, 16)}
        <g filter="${dark ? 'url(#glow)' : 'none'}">
            <text id="amount" x="748" y="175" text-anchor="end" font-weight="700" font-size="${amountSize}" fill="${dark ? 'url(#gold)' : p.amber}"><tspan fill="${p.muted}" font-size="${Math.min(29, amountSize)}" font-weight="300">${escapeXml(settleSym)} </tspan>${escapeXml(amount)}</text>
        </g>
        ${animated ? `<g clip-path="url(#digits)"><g transform="translate(432 110) skewX(-18)"><rect class="shine" width="80" height="74" fill="url(#glint)" opacity="0"/></g></g>` : ''}
        <text x="748" y="202" text-anchor="end" font-weight="700" font-size="${fitFontSize(equivalent, 13, 316)}" fill="${p.muted}">${escapeXml(equivalent)}</text>
        <path d="M432 221H748" stroke="${p.line}"/>
        ${renderLabel(icons, p, 'days', '剩余天数', 432, 251, 16)}
        <text x="512" y="251" font-size="${fitFontSize(String(days), 15, 41)}" font-weight="600" fill="${p.soft}">${escapeXml(String(days))}<tspan dx="4" font-size="10" font-weight="700">DAYS</tspan></text>
        <g transform="translate(${barX} 243)">
            <rect width="${trackWidth}" height="6" rx="3" fill="${p.line}"/>
            <g class="fill" clip-path="url(#filled)">
                <rect width="${barWidth}" height="6" rx="3" fill="url(#progress)"/>
                ${animated ? '<rect class="bar-light" width="50" height="6" fill="url(#glint)" opacity="0"/>' : ''}
            </g>
        </g>
        <svg x="698" y="236" width="52" height="20" viewBox="-50 -15 52 20" overflow="hidden" font-size="${fitFontSize(`${percent}%`, 13, 42)}" text-anchor="end" font-weight="700" fill="${p.amber}">
            <g class="count">${frames}<text>${percent}%</text></g>
        </svg>
        ${hasQuote ? quoteBox(432, 'premium', premiumNum < -0.005 ? '折价' : '溢价', premiumStr, premiumColor, pctLabel) + quoteBox(600, 'sale', '总价', saleNum.toFixed(2), p.violet) : ''}
        ${hasFeeNote ? `<text x="748" y="349" text-anchor="end" font-size="11" font-weight="600" fill="${p.muted}">${escapeXml(`买家实付 ${settleSym}${portfolio.buyerTotal.toFixed(2)} · 卖家实收 ${settleSym}${portfolio.sellerNet.toFixed(2)}`)}</text>` : ''}
    </g>
</svg>`;
}

function renderMultiMachineSvg(portfolio, { p, icons, animated, showSpecs, dailyAutoUpdate }) {
    const W = 704;
    const active = portfolio.activeMachines || [];
    const visibleCount = active.length <= 5 ? active.length : 4;
    const hasOverflow = active.length > 5;
    const rowCount = visibleCount + (hasOverflow ? 1 : 0);
    const cardH = Math.max(296, 86 + rowCount * 48 + (portfolio.creditSettle > 0 ? 24 : 0));
    const H = cardH + 84;

    const settleSym = portfolio.settleSymbol || '¥';
    const amount = Number(portfolio.totalValue || 0).toFixed(2);
    const amountSize = fitFontSize(`${settleSym} ${amount}`, 62, 290);
    const hasQuote = Boolean(portfolio.hasAsk) && Math.abs(portfolio.askDelta || 0) >= 0.005;
    const premiumNum = Number(portfolio.askDelta || 0);
    const saleNum = Number(portfolio.askPrice || portfolio.totalValue || 0);
    const premiumColor = premiumNum > 0.005 ? p.green : premiumNum < -0.005 ? p.red : p.muted;

    const rows = [];
    let ry = 122;
    active.slice(0, visibleCount).forEach((m, idx) => {
        const name = truncateByPx(m.name || `服务器 #${idx + 1}`, 160, 13);
        const specTxt = showSpecs && m.badges?.length ? ` · ${m.badges[0]}` : '';
        const sub = truncateByPx(`${m.cycleLabel} · ${m.isExpired ? '已到期' : `${m.daysRemaining}天`}${specTxt}`, 175, 11);
        const barW = 72;
        const fillW = Math.round((barW * Math.min(100, Math.max(0, m.visualProgress || 0))) / 100);
        rows.push(
            `<rect x="40" y="${ry - 16}" width="268" height="38" rx="8" fill="${p.fieldFill}" fill-opacity="${p.fieldOpacity}" stroke="${p.fieldStroke}" stroke-opacity="${p.dark ? '0.65' : '0.3'}"/>`,
            `<text x="52" y="${ry}" font-size="13" font-weight="700" fill="${p.ink}">${escapeXml(name)}</text>`,
            `<text x="296" y="${ry}" text-anchor="end" font-size="13" font-weight="700" fill="${p.amber}">${escapeXml(`${settleSym}${m.remainingSettle.toFixed(2)}`)}</text>`,
            `<text x="52" y="${ry + 15}" font-size="10.5" fill="${p.muted}">${escapeXml(sub)}</text>`,
            `<rect x="${296 - barW}" y="${ry + 9}" width="${barW}" height="4" rx="2" fill="${p.line}"/>`,
            fillW > 0 ? `<rect x="${296 - barW}" y="${ry + 9}" width="${fillW}" height="4" rx="2" fill="url(#progress)"/>` : ''
        );
        ry += 46;
    });

    if (hasOverflow) {
        const rest = active.slice(visibleCount);
        const restSum = rest.reduce((sum, item) => sum + item.remainingSettle, 0);
        rows.push(
            `<text x="52" y="${ry + 2}" font-size="12" font-weight="600" fill="${p.muted}">${escapeXml(`+ 其余 ${rest.length} 台服务器`)}</text>`,
            `<text x="296" y="${ry + 2}" text-anchor="end" font-size="13" font-weight="700" fill="${p.amber}">${escapeXml(`${settleSym}${restSum.toFixed(2)}`)}</text>`
        );
        ry += 34;
    }

    if (portfolio.creditSettle > 0) {
        rows.push(
            `<text x="52" y="${ry + 2}" font-size="11.5" fill="${p.muted}">附带余额</text>`,
            `<text x="296" y="${ry + 2}" text-anchor="end" font-size="12" font-weight="700" fill="${p.ink}">${escapeXml(`${settleSym}${portfolio.creditSettle.toFixed(2)}`)}</text>`
        );
    }

    const quoteBox = (x, key, title, valStr, color) => `
        ${renderLabel(icons, p, key, title, x, 270, 15)}
        <rect x="${x}" y="280" width="142" height="36" rx="7" fill="#ffffff" fill-opacity="${p.dark ? '.05' : '.62'}" stroke="${color}" stroke-opacity=".3"/>
        <text x="${x + 10}" y="304" font-weight="700" font-size="${fitFontSize(valStr, 16, 108)}" fill="${color}"><tspan fill="${p.soft}" font-size="12">${escapeXml(settleSym)} </tspan><tspan dx="2">${escapeXml(valStr)}</tspan></text>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans, sans-serif" font-size="16" font-weight="500" fill="${p.ink}">
    <title>${escapeXml(`VPS 打包估值 (${active.length} 台) ${settleSym}${amount}`)}</title>
    ${renderBaseDefs({ p, cardH, H, barWidth: 100, animated, steps: 0 })}
    <g clip-path="url(#outer)">
    <rect width="${W}" height="${H}" fill="url(#paper)"/>
    <rect width="${W}" height="${H}" fill="url(#ambientWarm)"/>
    <rect width="${W}" height="${H}" fill="url(#ambientCool)"/>
    <rect width="${W}" height="${H}" fill="url(#grid)"/>
    </g>
    <text x="28" y="44" font-size="25" font-weight="700" fill="${p.titleInk}">${escapeXml(`🐔 VPS 打包估值 · ${active.length} 台`)}</text>
    ${renderRightStatus(p, dailyAutoUpdate, portfolio.tradeDate)}
    <rect x="20" y="64" width="664" height="${cardH}" rx="24" fill="${p.cardFill}" filter="url(#shadow)"/>
    <g clip-path="url(#card)">
        <rect x="20" y="64" width="308" height="${cardH}" fill="${p.panel}"/>
        <path d="M328 64V${64 + cardH}" stroke="${p.line}"/>
    </g>
    <rect x="20" y="64" width="664" height="${cardH}" rx="24" fill="none" stroke="#ffffff" stroke-opacity="${p.dark ? '.11' : '.92'}"/>
    <rect x="48" y="64" width="608" height="1" fill="url(#topline)"/>

    ${renderLabel(icons, p, 'bundle', `资产清单 (${active.length})`, 40, 96, 14)}
    ${rows.join('')}

    <g transform="translate(0 ${Math.round((cardH - 296) / 2) + (hasQuote ? 0 : 28)})">
        ${renderLabel(icons, p, 'value', '打包剩余价值', 562, 114, 16)}
        <g filter="${p.dark ? 'url(#glow)' : 'none'}">
            <text id="amount" x="656" y="180" text-anchor="end" font-weight="700" font-size="${amountSize}" fill="${p.dark ? 'url(#gold)' : p.amber}"><tspan fill="${p.muted}" font-size="${Math.min(28, amountSize)}" font-weight="300">${escapeXml(settleSym)} </tspan>${escapeXml(amount)}</text>
        </g>
        ${animated ? `<g clip-path="url(#digits)"><g transform="translate(356 116) skewX(-18)"><rect class="shine" width="80" height="72" fill="url(#glint)" opacity="0"/></g></g>` : ''}
        <text x="656" y="206" text-anchor="end" font-size="12.5" font-weight="600" fill="${p.muted}">${escapeXml(`原价合计 ${settleSym}${portfolio.totalBuySettle.toFixed(2)} · 日均 ${settleSym}${portfolio.totalDailySettle.toFixed(2)}`)}</text>
        <path d="M356 226H656" stroke="${p.line}"/>
        <text x="356" y="248" font-size="12" fill="${p.muted}">交易日期</text>
        <text x="656" y="248" text-anchor="end" font-size="12.5" font-weight="600" fill="${p.ink}">${escapeXml(String(portfolio.tradeDate || '').replaceAll('-', '/'))}</text>
        ${hasQuote ? quoteBox(356, 'premium', premiumNum < -0.005 ? '折价' : '溢价', `${premiumNum > 0.005 ? '+' : ''}${premiumNum.toFixed(2)}`, premiumColor) + quoteBox(514, 'sale', '总价', saleNum.toFixed(2), p.violet) : ''}
    </g>
</svg>`;
}

/**
 * Render pool splitting card SVG in the same 704px frosted-glass design language.
 */
export function renderPoolCardSvg(poolResult, options = {}) {
    const { dark } = resolveCardTheme(options.theme);
    const p = getPalette(dark);
    const icons = buildIcons(p);
    const animated = options.animated !== false;

    const W = 704;
    const members = poolResult.members || [];
    const visible = members.slice(0, 6);
    const hasMore = members.length > 6;
    const rowsCount = visible.length + (hasMore ? 1 : 0);
    const cardH = Math.max(296, 86 + rowsCount * 38);
    const H = cardH + 84;

    const sym = poolResult.settleSymbol || '¥';
    const totalStr = Number(poolResult.totalSettle || 0).toFixed(2);
    const avgStr = members.length > 0 ? Number(members[0].amountSettle || 0).toFixed(2) : '0.00';
    const heroStr = poolResult.method === 'equal' ? avgStr : totalStr;
    const heroLabel = poolResult.method === 'equal' ? '人均应付' : '分摊总额';
    const amountSize = fitFontSize(`${sym} ${heroStr}`, 62, 290);

    const rows = [];
    let ry = 122;
    visible.forEach((m) => {
        const label = truncateByPx(`${m.name} (${m.sharePct.toFixed(1)}%)`, 180, 12.5);
        rows.push(
            `<rect x="40" y="${ry - 15}" width="268" height="30" rx="7" fill="${p.fieldFill}" fill-opacity="${p.fieldOpacity}" stroke="${p.fieldStroke}" stroke-opacity="${p.dark ? '0.6' : '0.3'}"/>`,
            `<text x="52" y="${ry + 4}" font-size="12.5" font-weight="600" fill="${p.ink}">${escapeXml(label)}</text>`,
            `<text x="296" y="${ry + 4}" text-anchor="end" font-size="13" font-weight="700" fill="${p.amber}">${escapeXml(`${sym}${m.amountSettle.toFixed(2)}`)}</text>`
        );
        ry += 38;
    });
    if (hasMore) {
        const rest = members.slice(6);
        const restSum = rest.reduce((s, m) => s + m.amountSettle, 0);
        rows.push(
            `<text x="52" y="${ry + 4}" font-size="12" fill="${p.muted}">${escapeXml(`+ 其余 ${rest.length} 位成员`)}</text>`,
            `<text x="296" y="${ry + 4}" text-anchor="end" font-size="13" font-weight="700" fill="${p.amber}">${escapeXml(`${sym}${restSum.toFixed(2)}`)}</text>`
        );
    }

    const title = poolResult.benchmark === 'remaining' ? '🐔 拼车分摊 · 剩余价值' : `🐔 拼车分摊 · ${poolResult.cycleLabel}`;

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans, sans-serif" font-size="16" font-weight="500" fill="${p.ink}">
    <title>${escapeXml(`${title} ${sym}${totalStr}`)}</title>
    ${renderBaseDefs({ p, cardH, H, barWidth: 100, animated, steps: 0 })}
    <g clip-path="url(#outer)">
    <rect width="${W}" height="${H}" fill="url(#paper)"/>
    <rect width="${W}" height="${H}" fill="url(#ambientWarm)"/>
    <rect width="${W}" height="${H}" fill="url(#ambientCool)"/>
    <rect width="${W}" height="${H}" fill="url(#grid)"/>
    </g>
    <text x="28" y="44" font-size="25" font-weight="700" fill="${p.titleInk}">${escapeXml(title)}</text>
    ${renderRightStatus(p, false, `${members.length} 人 · ${poolResult.tradeDate}`)}
    <rect x="20" y="64" width="664" height="${cardH}" rx="24" fill="${p.cardFill}" filter="url(#shadow)"/>
    <g clip-path="url(#card)">
        <rect x="20" y="64" width="308" height="${cardH}" fill="${p.panel}"/>
        <path d="M328 64V${64 + cardH}" stroke="${p.line}"/>
    </g>
    <rect x="20" y="64" width="664" height="${cardH}" rx="24" fill="none" stroke="#ffffff" stroke-opacity="${p.dark ? '.11' : '.92'}"/>
    <rect x="48" y="64" width="608" height="1" fill="url(#topline)"/>

    ${renderLabel(icons, p, 'users', `成员明细 (${members.length})`, 40, 96, 14)}
    ${rows.join('')}

    <g transform="translate(0 ${Math.round((cardH - 296) / 2) + 26})">
        ${renderLabel(icons, p, 'value', heroLabel, 584, 114, 16)}
        <g filter="${p.dark ? 'url(#glow)' : 'none'}">
            <text id="amount" x="656" y="180" text-anchor="end" font-weight="700" font-size="${amountSize}" fill="${p.dark ? 'url(#gold)' : p.amber}"><tspan fill="${p.muted}" font-size="${Math.min(28, amountSize)}" font-weight="300">${escapeXml(sym)} </tspan>${escapeXml(heroStr)}</text>
        </g>
        ${animated ? `<g clip-path="url(#digits)"><g transform="translate(356 116) skewX(-18)"><rect class="shine" width="80" height="72" fill="url(#glint)" opacity="0"/></g></g>` : ''}
        <text x="656" y="206" text-anchor="end" font-size="12.5" font-weight="600" fill="${p.muted}">${escapeXml(`总额 ${sym}${totalStr} · 原币 ${formatMoney(poolResult.totalOrig, poolResult.currency)}`)}</text>
        <path d="M356 226H656" stroke="${p.line}"/>
        <text x="356" y="250" font-size="12" fill="${p.muted}">结算币种</text>
        <text x="656" y="250" text-anchor="end" font-size="12.5" font-weight="600" fill="${p.ink}">${escapeXml(`${poolResult.currency} → ${poolResult.settleCurrency}`)}</text>
    </g>
</svg>`;
}
