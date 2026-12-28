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

export function fitFontSize(text, maxSize, maxWidth) {
    const est = estimateTextWidth(text, maxSize);
    if (est <= maxWidth || est <= 0) return maxSize;
    return Math.max(10, Math.floor((maxSize * maxWidth) / est));
}

export function getPalette(dark) {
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

export function buildIcons(p) {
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

export function renderLabel(icons, p, key, text, x, y, size = 14) {
    const [fill, paths] = icons[key];
    return `<g transform="translate(${x} ${y})" fill="${p.muted}" font-size="13" font-weight="700"><g transform="translate(7 -5) scale(${(size / 24).toFixed(4)})" fill="${fill}" color="${p.soft}"><g class="${key}-icon"><g transform="translate(-12 -12)">${paths}</g></g></g><text x="19">${escapeXml(text)}</text></g>`;
}

export function renderFieldBox(p, x, y, width, height) {
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="11" fill="${p.fieldFill}" fill-opacity="${p.fieldOpacity}" stroke="${p.fieldStroke}" stroke-opacity="${p.fieldStrokeOpacity}"/>`;
}

export function renderHeaderPills(p, badges, startX, maxRightX) {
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

export function renderRightStatus(p, dailyAutoUpdate, rightText = '') {
    if (dailyAutoUpdate) {
        return `<g transform="translate(676 38)">
            <circle cx="-54" cy="-3.5" r="3" fill="${p.green}"/>
            <text text-anchor="end" font-size="11" font-weight="600" fill="${p.creditInk}">每日更新</text>
        </g>`;
    }
    const label = rightText || 'VPS-JSQ';
    return `<text x="676" y="39" text-anchor="end" font-size="11" font-weight="500" fill="${p.creditInk}">${escapeXml(label)}</text>`;
}

export function renderBaseDefs({ p, cardH, H = cardH + 84, barWidth = 100, animated = true, steps = 0 }) {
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
