import { formatMoney } from './calculator.js';

export const CARD_THEME_ALIASES = {
    dark: 'obsidian',
    light: 'receipt'
};

export const CARD_THEME_OPTIONS = [
    { id: 'obsidian', label: '暗金', dot: '#F59E0B' },
    { id: 'receipt', label: '白票', dot: '#059669' },
    { id: 'terminal', label: '终端', dot: '#4ADE80' },
    { id: 'amber', label: '琥珀', dot: '#D97706' },
    { id: 'glacier', label: '冰川', dot: '#0284C7' },
    { id: 'poster', label: '海报', dot: '#FACC15' }
];

export const CARD_THEMES = {
    obsidian: {
        id: 'obsidian',
        canvasBg: '#060608',
        dotPattern: 'rgba(255,255,255,0.09)',
        cardBgTop: '#16161B',
        cardBgBottom: '#0D0D10',
        cardRadius: 16,
        borderColor: '#27272F',
        borderWidth: 1,
        topAccent: '#F59E0B',
        textPrimary: '#F4F4F5',
        textSecondary: '#A1A1AA',
        textMuted: '#71717A',
        dividerColor: '#27272E',
        amountColor: '#FBBF24',
        amountSubColor: '#F59E0B',
        trackColor: '#23232B',
        progressStart: '#D97706',
        progressEnd: '#FBBF24',
        ringActive: '#10B981',
        ringWarn: '#F59E0B',
        pillBg: '#1F1F26',
        pillBorder: '#32323D',
        pillText: '#E4E4E7',
        stampPremium: '#FB7185',
        stampDiscount: '#34D399',
        stampPar: '#FBBF24'
    },
    receipt: {
        id: 'receipt',
        canvasBg: '#EAE6DF',
        dotPattern: null,
        cardBgTop: '#FFFDF9',
        cardBgBottom: '#FFFDF9',
        cardRadius: 0,
        sawtooth: true,
        borderColor: '#E2DDD3',
        borderWidth: 1,
        topAccent: '#1C1917',
        textPrimary: '#1C1917',
        textSecondary: '#57534E',
        textMuted: '#8C857B',
        dividerColor: '#DDD6C8',
        amountColor: '#059669',
        amountSubColor: '#047857',
        trackColor: '#E7E2D8',
        progressStart: '#059669',
        progressEnd: '#10B981',
        ringActive: '#059669',
        ringWarn: '#D97706',
        pillBg: '#F3EFE6',
        pillBorder: '#E2DDD3',
        pillText: '#44403C',
        stampPremium: '#D93829',
        stampDiscount: '#047857',
        stampPar: '#334155'
    },
    terminal: {
        id: 'terminal',
        canvasBg: '#04080C',
        gridColor: 'rgba(34,211,238,0.05)',
        cardBgTop: '#0A1017',
        cardBgBottom: '#0A1017',
        cardRadius: 12,
        terminalBar: '#0F1722',
        borderColor: '#1E2D3D',
        borderWidth: 1.2,
        topAccent: '#22D3EE',
        textPrimary: '#E2E8F0',
        textSecondary: '#94A3B8',
        textMuted: '#64748B',
        dividerColor: '#1E2D3D',
        amountColor: '#4ADE80',
        amountSubColor: '#22D3EE',
        trackColor: '#162231',
        progressStart: '#4ADE80',
        progressEnd: '#22D3EE',
        ringActive: '#4ADE80',
        ringWarn: '#FBBF24',
        pillBg: '#0F1D24',
        pillBorder: '#155E75',
        pillText: '#67E8F9',
        stampPremium: '#FB7185',
        stampDiscount: '#4ADE80',
        stampPar: '#22D3EE'
    },
    amber: {
        id: 'amber',
        canvasBg: '#F5EBE0',
        canvasBgBottom: '#EADBC8',
        cardBgTop: '#FFFDFB',
        cardBgBottom: '#FFFDFB',
        cardRadius: 18,
        borderColor: '#E6D3BD',
        borderWidth: 1,
        topAccent: '#D97706',
        textPrimary: '#291D12',
        textSecondary: '#785C44',
        textMuted: '#9C826B',
        dividerColor: '#EADBC8',
        amountColor: '#C2410C',
        amountSubColor: '#D97706',
        trackColor: '#F2E6D8',
        progressStart: '#D97706',
        progressEnd: '#F59E0B',
        ringActive: '#D97706',
        ringWarn: '#DC2626',
        pillBg: '#FDF4E7',
        pillBorder: '#F3D9B1',
        pillText: '#92400E',
        stampPremium: '#DC2626',
        stampDiscount: '#059669',
        stampPar: '#B45309'
    },
    glacier: {
        id: 'glacier',
        canvasBg: '#DFE9F3',
        canvasBgBottom: '#EFF5FB',
        cardBgTop: '#FFFFFF',
        cardBgBottom: '#F4F9FF',
        cardRadius: 18,
        borderColor: '#C6DBF0',
        borderWidth: 1.2,
        topAccent: '#0284C7',
        textPrimary: '#0F172A',
        textSecondary: '#475569',
        textMuted: '#64748B',
        dividerColor: '#DCE8F5',
        amountColor: '#0369A1',
        amountSubColor: '#0284C7',
        trackColor: '#E2ECF5',
        progressStart: '#0284C7',
        progressEnd: '#38BDF8',
        ringActive: '#0284C7',
        ringWarn: '#D97706',
        pillBg: '#E0F2FE',
        pillBorder: '#BAE6FD',
        pillText: '#0369A1',
        stampPremium: '#E11D48',
        stampDiscount: '#0D9488',
        stampPar: '#0284C7'
    },
    poster: {
        id: 'poster',
        canvasBg: '#E5E5E0',
        cardBgTop: '#FFFFFF',
        cardBgBottom: '#FFFFFF',
        cardRadius: 0,
        hardShadow: '#111111',
        posterTopBar: '#111111',
        highlightBg: '#FACC15',
        borderColor: '#111111',
        borderWidth: 2.5,
        topAccent: '#111111',
        textPrimary: '#111111',
        textSecondary: '#404040',
        textMuted: '#737373',
        dividerColor: '#D4D4D4',
        amountColor: '#111111',
        amountSubColor: '#111111',
        trackColor: '#E5E5E5',
        progressStart: '#10B981',
        progressEnd: '#10B981',
        ringActive: '#10B981',
        ringWarn: '#EF4444',
        pillBg: '#111111',
        pillBorder: '#111111',
        pillText: '#FFFFFF',
        firstPillBg: '#FACC15',
        firstPillText: '#111111',
        stampPremium: '#EF4444',
        stampDiscount: '#059669',
        stampPar: '#111111'
    }
};

export function resolveCardTheme(themeName) {
    const key = CARD_THEME_ALIASES[themeName] || themeName || 'obsidian';
    return CARD_THEMES[key] || CARD_THEMES.obsidian;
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
 * Estimate rendered pixel width of a string using Unicode width weights + 8% margin.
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

function layoutBadgeRows(badges, startX, maxRowWidth, fontSize = 11) {
    if (!Array.isArray(badges) || badges.length === 0) return [];
    const rows = [];
    let curRow = [];
    let curX = startX;

    for (const rawBadge of badges) {
        const text = truncateByPx(String(rawBadge), 140, fontSize);
        const pillW = Math.ceil(estimateTextWidth(text, fontSize)) + 16;
        if (curRow.length > 0 && curX + pillW > startX + maxRowWidth) {
            rows.push(curRow);
            curRow = [];
            curX = startX;
            if (rows.length >= 2) break;
        }
        curRow.push({ text, x: curX, w: pillW });
        curX += pillW + 6;
    }
    if (curRow.length > 0 && rows.length < 2) {
        rows.push(curRow);
    }
    return rows;
}

function buildSawtoothPath(x, y, w, h, teeth = 24) {
    const step = w / teeth;
    const depth = 6;
    let d = `M ${x} ${y + depth}`;
    for (let i = 0; i < teeth; i += 1) {
        const mx = x + i * step + step / 2;
        const nx = x + (i + 1) * step;
        d += ` L ${mx.toFixed(1)} ${y} L ${nx.toFixed(1)} ${(y + depth).toFixed(1)}`;
    }
    d += ` L ${x + w} ${(y + h - depth).toFixed(1)}`;
    for (let i = teeth; i > 0; i -= 1) {
        const mx = x + i * step - step / 2;
        const nx = x + (i - 1) * step;
        d += ` L ${mx.toFixed(1)} ${y + h} L ${nx.toFixed(1)} ${(y + h - depth).toFixed(1)}`;
    }
    d += ' Z';
    return d;
}

function renderProgressRingSvg(cx, cy, pct, color, trackColor, textColor, isExpired) {
    const r = 26;
    const circ = 2 * Math.PI * r;
    const clamped = Math.min(100, Math.max(0, pct));
    const offset = circ * (1 - clamped / 100);
    const strokeOpacity = clamped <= 0.1 ? '0' : '1';
    const pctStr = isExpired ? '0.0%' : `${clamped.toFixed(1)}%`;
    const subStr = isExpired ? '到期' : '剩余';

    return [
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${trackColor}" stroke-width="5"/>`,
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${circ.toFixed(3)} ${circ.toFixed(3)}" stroke-dashoffset="${offset.toFixed(3)}" stroke-opacity="${strokeOpacity}" transform="rotate(-90 ${cx} ${cy})"/>`,
        `<text x="${cx}" y="${cy - 1}" text-anchor="middle" class="mono" font-size="11" font-weight="700" fill="${textColor}">${escapeXml(pctStr)}</text>`,
        `<text x="${cx}" y="${cy + 12}" text-anchor="middle" class="sans" font-size="9" fill="${textColor}" opacity="0.75">${escapeXml(subStr)}</text>`
    ].join('');
}

function renderStampSvg(cx, cy, tradeDate, askDelta, askPremiumPct, totalValue, settleSymbol, theme) {
    let label = '平价';
    let color = theme.stampPar;
    if (askDelta >= 0.01) {
        label = '溢价';
        color = theme.stampPremium;
    } else if (askDelta <= -0.01) {
        label = '折价';
        color = theme.stampDiscount;
    }

    const sign = askDelta >= 0.01 ? '+' : askDelta <= -0.01 ? '-' : '';
    const deltaStr = `${sign}${settleSymbol}${Math.abs(askDelta).toFixed(2)}`;
    const pctStr = totalValue > 0 && askPremiumPct !== null
        ? `${askDelta >= 0.01 ? '+' : ''}${askPremiumPct.toFixed(1)}%`
        : '--';

    return `
    <g transform="translate(${cx - 42}, ${cy - 42}) rotate(-12 42 42)" color="${color}" opacity="0.88">
        <circle cx="42" cy="42" r="38" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="48 1.6 24 1.2 62 2"/>
        <circle cx="42" cy="42" r="33" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2.5 2"/>
        <line x1="10" y1="30" x2="74" y2="30" stroke="currentColor" stroke-width="0.9" stroke-opacity="0.65"/>
        <line x1="10" y1="55" x2="74" y2="55" stroke="currentColor" stroke-width="0.9" stroke-opacity="0.65"/>
        <text x="42" y="23" text-anchor="middle" class="mono" font-size="6.8" font-weight="600" fill="currentColor">${escapeXml(tradeDate)}</text>
        <text x="42" y="45" text-anchor="middle" class="sans" font-size="14.5" font-weight="800" letter-spacing="2" fill="currentColor">${escapeXml(label)}</text>
        <text x="42" y="53" text-anchor="middle" class="mono" font-size="8.2" font-weight="700" fill="currentColor">${escapeXml(deltaStr)}</text>
        <text x="42" y="67" text-anchor="middle" class="mono" font-size="7.8" font-weight="700" fill="currentColor">${escapeXml(pctStr)}</text>
    </g>`;
}

function renderCardShell({ W, H, theme, uid }) {
    const cardX = 24;
    const cardY = 24;
    const cardW = W - 48;
    const cardH = H - 48;

    const defs = [
        `<style>
            .sans { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei UI", "HarmonyOS Sans SC", "Noto Sans CJK SC", sans-serif; }
            .mono { font-family: ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Mono", Consolas, "PingFang SC", monospace; font-variant-numeric: tabular-nums; }
        </style>`,
        `<linearGradient id="cbg_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${theme.cardBgTop}"/><stop offset="100%" stop-color="${theme.cardBgBottom}"/></linearGradient>`,
        `<linearGradient id="pbar_${uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${theme.progressStart}"/><stop offset="100%" stop-color="${theme.progressEnd}"/></linearGradient>`
    ];

    if (theme.canvasBgBottom) {
        defs.push(`<linearGradient id="bg_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${theme.canvasBg}"/><stop offset="100%" stop-color="${theme.canvasBgBottom}"/></linearGradient>`);
    }
    if (theme.dotPattern) {
        defs.push(`<pattern id="dots_${uid}" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="${theme.dotPattern}"/></pattern>`);
    }
    if (theme.gridColor) {
        defs.push(`<pattern id="grid_${uid}" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="${theme.gridColor}" stroke-width="1"/></pattern>`);
    }

    const bgParts = [];
    bgParts.push(`<rect width="${W}" height="${H}" fill="${theme.canvasBgBottom ? `url(#bg_${uid})` : theme.canvasBg}"/>`);
    if (theme.dotPattern) bgParts.push(`<rect width="${W}" height="${H}" fill="url(#dots_${uid})"/>`);
    if (theme.gridColor) bgParts.push(`<rect width="${W}" height="${H}" fill="url(#grid_${uid})"/>`);

    if (theme.hardShadow) {
        bgParts.push(`<rect x="${cardX + 6}" y="${cardY + 6}" width="${cardW}" height="${cardH}" fill="${theme.hardShadow}"/>`);
    }

    if (theme.sawtooth) {
        const path = buildSawtoothPath(cardX, cardY, cardW, cardH);
        bgParts.push(`<path d="${path}" fill="url(#cbg_${uid})" stroke="${theme.borderColor}" stroke-width="${theme.borderWidth}"/>`);
        bgParts.push(`<line x1="${cardX + 16}" y1="${cardY + 14}" x2="${cardX + cardW - 16}" y2="${cardY + 14}" stroke="${theme.topAccent}" stroke-width="2"/>`);
    } else {
        bgParts.push(`<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="${theme.cardRadius}" fill="url(#cbg_${uid})" stroke="${theme.borderColor}" stroke-width="${theme.borderWidth}"/>`);
        if (theme.id === 'obsidian') {
            bgParts.push(`<line x1="${cardX + 20}" y1="${cardY + 0.5}" x2="${cardX + cardW - 20}" y2="${cardY + 0.5}" stroke="${theme.topAccent}" stroke-width="1.5" opacity="0.85"/>`);
        }
        if (theme.terminalBar) {
            bgParts.push(`<path d="M ${cardX} ${cardY + 12} Q ${cardX} ${cardY} ${cardX + 12} ${cardY} L ${cardX + cardW - 12} ${cardY} Q ${cardX + cardW} ${cardY} ${cardX + cardW} ${cardY + 12} L ${cardX + cardW} ${cardY + 32} L ${cardX} ${cardY + 32} Z" fill="${theme.terminalBar}"/>`);
            bgParts.push(`<circle cx="${cardX + 18}" cy="${cardY + 16}" r="4.2" fill="#EF4444"/><circle cx="${cardX + 33}" cy="${cardY + 16}" r="4.2" fill="#F59E0B"/><circle cx="${cardX + 48}" cy="${cardY + 16}" r="4.2" fill="#10B981"/>`);
            bgParts.push(`<text x="${cardX + cardW - 16}" y="${cardY + 20}" text-anchor="end" class="mono" font-size="10.5" fill="${theme.textMuted}">vps-jsq</text>`);
        }
        if (theme.posterTopBar) {
            bgParts.push(`<rect x="${cardX}" y="${cardY}" width="${cardW}" height="32" fill="${theme.posterTopBar}"/>`);
        }
    }

    return { defs: defs.join(''), bg: bgParts.join(''), cardX, cardY, cardW, cardH };
}

/**
 * Render isomorphic VPS valuation card SVG (supports single & multi-machine portfolios).
 */
export function renderCardSvg(portfolio, options = {}) {
    const theme = resolveCardTheme(options.theme);
    const showOriginalPrice = options.showOriginalPrice !== false;
    const showSpecs = options.showSpecs !== false;
    const showDetails = options.showDetails !== false;
    const showRates = options.showRates !== false;
    const dailyAutoUpdate = Boolean(options.dailyAutoUpdate);
    const uid = `${theme.id}`;

    const W = 480;
    const X_L = 52;
    const X_R = 428;
    const INNER_W = X_R - X_L; // 376

    const active = portfolio.activeMachines || [];
    const isMulti = active.length >= 2;
    const sym = portfolio.settleSymbol || '¥';

    // Single machine vs multi-machine layout height calculations
    const primary = active[0] || {
        name: 'VPS 估值',
        currency: 'USD',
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
        usedDays: 0,
        baseDays: 365,
        progress: 0,
        visualProgress: 0,
        isExpired: true,
        badges: []
    };

    const hTop = theme.id === 'terminal' ? 40 : theme.id === 'poster' ? 38 : theme.id === 'receipt' ? 24 : 28;
    const hHeader = 22;
    const hHero = isMulti ? 102 : 144;

    let bodyBlocks = [];
    let bodyHeight = 0;

    if (!isMulti) {
        const badgeRows = showSpecs ? layoutBadgeRows(primary.badges, X_L, INNER_W, 11) : [];
        const hDetails = showDetails ? 104 : 0;
        const hBadges = badgeRows.length > 0 ? 12 + badgeRows.length * 22 + (badgeRows.length - 1) * 6 : 0;
        bodyHeight = hDetails + hBadges;
        bodyBlocks = { badgeRows, hDetails, hBadges };
    } else {
        const visibleCount = active.length <= 5 ? active.length : 4;
        const hasOverflowRow = active.length > 5;
        const rowsCount = visibleCount + (hasOverflowRow ? 1 : 0);
        const creditRow = portfolio.creditSettle > 0 ? 1 : 0;
        bodyHeight = (showDetails ? (rowsCount * 44 + creditRow * 28 + 10) : (creditRow * 28 + 8));
        bodyBlocks = { visibleCount, hasOverflowRow, creditRow };
    }

    const hasFeeSummaryRow = portfolio.hasAsk && (portfolio.pushSettle > 0 || portfolio.escrowSettle > 0);
    const hSettle = portfolio.hasAsk ? (hasFeeSummaryRow ? 132 : 108) : 0;
    const hFooter = showRates ? (theme.sawtooth ? 50 : 42) : (theme.sawtooth ? 22 : 18);
    const H = 48 + hTop + hHeader + hHero + bodyHeight + hSettle + hFooter;

    const shell = renderCardShell({ W, H, theme, uid });
    const parts = [];

    let curY = shell.cardY + hTop;

    // Header title row
    if (theme.id === 'poster') {
        const posterTitle = isMulti ? `VPS 打包估值 (${active.length}台)` : (primary.name || 'VPS 剩余价值');
        parts.push(`<text x="${X_L - 8}" y="${shell.cardY + 21}" class="sans" font-size="12" font-weight="800" fill="#FFFFFF">${escapeXml(truncateByPx(posterTitle, 250, 12))}</text>`);
        parts.push(`<text x="${X_R + 8}" y="${shell.cardY + 21}" text-anchor="end" class="mono" font-size="11" font-weight="700" fill="#FACC15">${escapeXml(portfolio.tradeDate)}</text>`);
    } else if (theme.id !== 'terminal') {
        const titleText = isMulti ? `VPS 打包 (${active.length} 台)` : (primary.name || 'VPS 剩余价值');
        parts.push(`<text x="${X_L}" y="${curY + 4}" class="sans" font-size="13" font-weight="700" fill="${theme.textPrimary}">${escapeXml(truncateByPx(titleText, 240, 13))}</text>`);
        parts.push(`<circle cx="${X_R - 78}" cy="${curY}" r="3" fill="${theme.topAccent}"/>`);
        parts.push(`<text x="${X_R}" y="${curY + 4}" text-anchor="end" class="mono" font-size="11" font-weight="600" fill="${theme.textMuted}">${escapeXml(portfolio.tradeDate)}</text>`);
    } else {
        const titleText = isMulti ? `bundle[${active.length}]` : (primary.name || 'vps-valuation');
        parts.push(`<text x="${X_L}" y="${curY + 6}" class="mono" font-size="12.5" font-weight="700" fill="${theme.amountSubColor}">$ ${escapeXml(truncateByPx(titleText, 250, 12.5))}</text>`);
        parts.push(`<text x="${X_R}" y="${curY + 6}" text-anchor="end" class="mono" font-size="11" fill="${theme.textMuted}">${escapeXml(portfolio.tradeDate)}</text>`);
    }

    curY += hHeader;

    // Hero Valuation Block
    const totalStr = portfolio.totalValue.toFixed(2);
    const [intPart, decPart] = totalStr.split('.');
    const symW = Math.ceil(estimateTextWidth(sym, 20));
    const intW = Math.ceil(estimateTextWidth(intPart, 38));

    if (theme.highlightBg) {
        parts.push(`<rect x="${X_L - 4}" y="${curY + 2}" width="${symW + intW + 52}" height="42" fill="${theme.highlightBg}"/>`);
    }

    parts.push(`<text x="${X_L}" y="${curY + 36}" class="mono" font-size="20" font-weight="700" fill="${theme.amountSubColor}">${escapeXml(sym)}</text>`);
    parts.push(`<text x="${X_L + symW + 2}" y="${curY + 38}" class="mono" font-size="38" font-weight="800" fill="${theme.amountColor}">${escapeXml(intPart)}</text>`);
    parts.push(`<text x="${X_L + symW + intW + 4}" y="${curY + 38}" class="mono" font-size="22" font-weight="700" fill="${theme.amountSubColor}">.${escapeXml(decPart)}</text>`);

    if (!isMulti) {
        const ringColor = primary.isExpired
            ? theme.stampPremium
            : primary.progress <= 15
                ? theme.ringWarn
                : theme.ringActive;
        parts.push(renderProgressRingSvg(X_R - 34, curY + 26, primary.visualProgress, ringColor, theme.trackColor, theme.textPrimary, primary.isExpired));

        const origSub = showOriginalPrice && primary.currency !== portfolio.settleCurrency
            ? ` · 原币 ${formatMoney(primary.remainingOrig, primary.currency)}`
            : '';
        const heroSub = `占总价 ${primary.progress.toFixed(1)}%${origSub} · 日均 ${sym}${primary.dailySettle.toFixed(2)}`;
        parts.push(`<text x="${X_L}" y="${curY + 62}" class="mono" font-size="11" fill="${theme.textSecondary}">${escapeXml(truncateByPx(heroSub, 290, 11))}</text>`);

        // Left remaining / Right used dual-color bar
        const barY = curY + 82;
        const barW = INNER_W;
        const remW = Math.max(0, Math.round((barW * primary.visualProgress) / 100));
        parts.push(`<rect x="${X_L}" y="${barY}" width="${barW}" height="7" rx="3.5" fill="${theme.trackColor}"/>`);
        if (remW > 0) {
            parts.push(`<rect x="${X_L}" y="${barY}" width="${remW}" height="7" rx="3.5" fill="url(#pbar_${uid})"/>`);
        }

        const remLabel = primary.isExpired
            ? '已到期'
            : (primary.useExactTime && primary.hoursRemaining > 0
                ? `剩余 ${primary.daysRemaining} 天 ${primary.hoursRemaining} 小时`
                : `剩余 ${primary.daysRemaining} 天`);
        const usedLabel = `已用 ${primary.usedDays} / ${primary.baseDays} 天`;
        parts.push(`<text x="${X_L}" y="${barY + 22}" class="mono" font-size="10.5" font-weight="700" fill="${primary.isExpired ? theme.stampPremium : theme.ringActive}">${escapeXml(remLabel)}</text>`);
        parts.push(`<text x="${X_R}" y="${barY + 22}" text-anchor="end" class="mono" font-size="10.5" fill="${theme.textMuted}">${escapeXml(usedLabel)}</text>`);
    } else {
        const creditTag = portfolio.creditSettle > 0 ? ` · 余额 ${sym}${portfolio.creditSettle.toFixed(2)}` : '';
        const multiSub = `共 ${active.length} 台 · 原价合计 ${sym}${portfolio.totalBuySettle.toFixed(2)} · 日均 ${sym}${portfolio.totalDailySettle.toFixed(2)}${creditTag}`;
        parts.push(`<text x="${X_L}" y="${curY + 64}" class="mono" font-size="11" fill="${theme.textSecondary}">${escapeXml(truncateByPx(multiSub, INNER_W, 11))}</text>`);
    }

    curY += hHero;

    // Divider before body
    if (bodyHeight > 0) {
        parts.push(`<line x1="${X_L}" y1="${curY}" x2="${X_R}" y2="${curY}" stroke="${theme.dividerColor}" stroke-width="1" stroke-dasharray="4 3"/>`);
    }

    if (!isMulti) {
        if (showDetails) {
            const detailY = curY + 22;
            const origText = showOriginalPrice
                ? (primary.hasDiffRenewal
                    ? `首购 ${formatMoney(primary.buyOrig, primary.currency)} · 续费 ${formatMoney(primary.renewOrig, primary.currency)}/${primary.cycleLabel}`
                    : `${formatMoney(primary.buyOrig, primary.currency)} / ${primary.cycleLabel} (≈ ${sym}${primary.buySettle.toFixed(2)})`)
                : `${primary.cycleLabel} (≈ ${sym}${primary.buySettle.toFixed(2)})`;
            const dueText = primary.useExactTime ? `${primary.dueDate} ${primary.dueTime}` : primary.dueDate;
            const rows = [
                { k: primary.hasDiffRenewal ? '价格规格' : '周期原价', v: origText, warn: primary.hasDiffRenewal && primary.renewOrig > primary.buyOrig },
                { k: '到期时间', v: dueText },
                { k: '日均成本', v: `${sym}${primary.dailySettle.toFixed(2)} / 天` },
                { k: '时长进度', v: `${primary.daysRemaining} / ${primary.baseDays} 天 (${primary.progress.toFixed(1)}%)` }
            ];
            rows.forEach((r, idx) => {
                const ry = detailY + idx * 23;
                parts.push(`<text x="${X_L}" y="${ry}" class="sans" font-size="11.5" fill="${theme.textSecondary}">${escapeXml(r.k)}</text>`);
                parts.push(`<text x="${X_R}" y="${ry}" text-anchor="end" class="mono" font-size="11.5" font-weight="600" fill="${r.warn ? theme.ringWarn : theme.textPrimary}">${escapeXml(truncateByPx(r.v, 280, 11.5))}</text>`);
            });
            curY += 104;
        }

        if (bodyBlocks.badgeRows.length > 0) {
            let py = curY + 6;
            let pillIdx = 0;
            bodyBlocks.badgeRows.forEach((row) => {
                row.forEach((pill) => {
                    const bg = pillIdx === 0 && theme.firstPillBg ? theme.firstPillBg : theme.pillBg;
                    const fg = pillIdx === 0 && theme.firstPillText ? theme.firstPillText : theme.pillText;
                    const rx = theme.cardRadius === 0 && theme.id === 'poster' ? 0 : 6;
                    parts.push(`<rect x="${pill.x}" y="${py}" width="${pill.w}" height="22" rx="${rx}" fill="${bg}" stroke="${theme.pillBorder}" stroke-width="1"/>`);
                    parts.push(`<text x="${pill.x + 8}" y="${py + 15}" class="mono" font-size="10.5" font-weight="600" fill="${fg}">${escapeXml(pill.text)}</text>`);
                    pillIdx += 1;
                });
                py += 28;
            });
            curY += bodyBlocks.hBadges;
        }
    } else {
        if (showDetails) {
            let rowY = curY + 18;
            const list = active.slice(0, bodyBlocks.visibleCount);
            list.forEach((m, idx) => {
                const label = m.name || `#${idx + 1}`;
                const badgeSlice = showSpecs && m.badges.length > 0 ? ` · ${m.badges.slice(0, 2).join('/')}` : '';
                const sub = `${m.cycleLabel} · ${m.dueDate} (${m.isExpired ? '到期' : `${m.daysRemaining}天`})${badgeSlice}`;
                parts.push(`<text x="${X_L}" y="${rowY}" class="sans" font-size="12" font-weight="700" fill="${theme.textPrimary}">${escapeXml(truncateByPx(label, 230, 12))}</text>`);
                parts.push(`<text x="${X_R}" y="${rowY}" text-anchor="end" class="mono" font-size="12.5" font-weight="700" fill="${theme.amountColor}">${escapeXml(`${sym}${m.remainingSettle.toFixed(2)}`)}</text>`);
                parts.push(`<text x="${X_L}" y="${rowY + 15}" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(truncateByPx(sub, 270, 10))}</text>`);
                const barW = 76;
                const fillW = Math.round((barW * m.visualProgress) / 100);
                parts.push(`<rect x="${X_R - barW}" y="${rowY + 9}" width="${barW}" height="4" rx="2" fill="${theme.trackColor}"/>`);
                if (fillW > 0) {
                    parts.push(`<rect x="${X_R - barW}" y="${rowY + 9}" width="${fillW}" height="4" rx="2" fill="url(#pbar_${uid})"/>`);
                }
                rowY += 44;
            });

            if (bodyBlocks.hasOverflowRow) {
                const rest = active.slice(bodyBlocks.visibleCount);
                const restSum = rest.reduce((s, item) => s + item.remainingSettle, 0);
                parts.push(`<text x="${X_L}" y="${rowY + 4}" class="sans" font-size="11.5" fill="${theme.textSecondary}">${escapeXml(`+ 其余 ${rest.length} 台服务器`)}</text>`);
                parts.push(`<text x="${X_R}" y="${rowY + 4}" text-anchor="end" class="mono" font-size="12" font-weight="700" fill="${theme.amountColor}">${escapeXml(`${sym}${restSum.toFixed(2)}`)}</text>`);
                rowY += 44;
            }
            if (bodyBlocks.creditRow) {
                parts.push(`<text x="${X_L}" y="${rowY + 2}" class="sans" font-size="11.5" fill="${theme.textSecondary}">附带余额</text>`);
                parts.push(`<text x="${X_R}" y="${rowY + 2}" text-anchor="end" class="mono" font-size="11.5" font-weight="700" fill="${theme.textPrimary}">${escapeXml(`${sym}${portfolio.creditSettle.toFixed(2)}`)}</text>`);
            }
        }
        curY += bodyHeight;
    }

    // Settlement + Stamp section
    if (portfolio.hasAsk) {
        const settleTop = curY;
        parts.push(`<line x1="${X_L}" y1="${settleTop}" x2="${X_R}" y2="${settleTop}" stroke="${theme.dividerColor}" stroke-width="1" stroke-dasharray="4 3"/>`);
        if (!theme.sawtooth && !theme.hardShadow) {
            parts.push(`<circle cx="${shell.cardX}" cy="${settleTop}" r="7" fill="${theme.canvasBg}"/>`);
            parts.push(`<circle cx="${shell.cardX + shell.cardW}" cy="${settleTop}" r="7" fill="${theme.canvasBg}"/>`);
        }

        const deltaSign = portfolio.askDelta >= 0.01 ? '+' : portfolio.askDelta <= -0.01 ? '-' : '';
        const deltaColor = portfolio.askDelta >= 0.01
            ? theme.stampPremium
            : portfolio.askDelta <= -0.01
                ? theme.stampDiscount
                : theme.stampPar;
        const pctPart = portfolio.askPremiumPct !== null
            ? ` (${portfolio.askDelta >= 0.01 ? '+' : ''}${portfolio.askPremiumPct.toFixed(1)}%)`
            : '';

        const settleRows = [
            { k: '明盘售价', v: `${sym}${portfolio.askPrice.toFixed(2)}`, c: theme.textPrimary, bold: true },
            { k: '剩余价值', v: `${sym}${portfolio.totalValue.toFixed(2)}`, c: theme.textSecondary, bold: false },
            { k: portfolio.askDelta >= 0.01 ? '溢价' : portfolio.askDelta <= -0.01 ? '折价' : '平价', v: `${deltaSign}${sym}${Math.abs(portfolio.askDelta).toFixed(2)}${pctPart}`, c: deltaColor, bold: true }
        ];
        if (portfolio.hasAnyFees && (portfolio.pushSettle > 0 || portfolio.escrowSettle > 0)) {
            settleRows.push({
                k: '实付/实收',
                v: `买 ${sym}${portfolio.buyerTotal.toFixed(2)} · 卖 ${sym}${portfolio.sellerNet.toFixed(2)}`,
                c: theme.textPrimary,
                bold: false
            });
        }

        settleRows.forEach((sr, idx) => {
            const ry = settleTop + 26 + idx * 24;
            parts.push(`<text x="${X_L}" y="${ry}" class="sans" font-size="11.5" fill="${theme.textSecondary}">${escapeXml(sr.k)}</text>`);
            parts.push(`<text x="${X_R}" y="${ry}" text-anchor="end" class="mono" font-size="12" font-weight="${sr.bold ? '700' : '600'}" fill="${sr.c}">${escapeXml(sr.v)}</text>`);
        });

        // Tilted circular stamp strictly placed inside center blank corridor (cx=196)
        parts.push(renderStampSvg(196, settleTop + 52, portfolio.tradeDate, portfolio.askDelta, portfolio.askPremiumPct, portfolio.totalValue, sym, theme));
        curY += hSettle;
    }

    // Footer rate & date footnote (purely factual, zero marketing fluff)
    if (showRates) {
        const footY = curY + 23;
        parts.push(`<line x1="${X_L}" y1="${curY}" x2="${X_R}" y2="${curY}" stroke="${theme.dividerColor}" stroke-width="1" stroke-opacity="0.5"/>`);
        const foreign = [...new Set(active.map((m) => m.currency).filter((c) => c !== portfolio.settleCurrency))];
        const rateTxt = foreign.length > 0
            ? foreign.slice(0, 2).map((c) => {
                const m = active.find((x) => x.currency === c);
                return `${c}/${portfolio.settleCurrency} ${m ? m.exactExchangeRate.toFixed(4) : ''}`;
            }).join(' · ')
            : `${portfolio.settleCurrency} 结算`;
        const leftNote = dailyAutoUpdate ? `${rateTxt} · 每日更新` : rateTxt;
        parts.push(`<text x="${X_L}" y="${footY}" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(truncateByPx(leftNote, 260, 10))}</text>`);
        parts.push(`<text x="${X_R}" y="${footY}" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(portfolio.tradeDate)}</text>`);
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${shell.defs}</defs>${shell.bg}${parts.join('')}</svg>`;
}

/**
 * Render pool splitting card SVG sharing the same 6 visual themes.
 */
export function renderPoolCardSvg(poolResult, options = {}) {
    const theme = resolveCardTheme(options.theme);
    const uid = `pool_${theme.id}`;
    const W = 480;
    const X_L = 52;
    const X_R = 428;
    const sym = poolResult.settleSymbol || '¥';

    const members = poolResult.members || [];
    const visible = members.slice(0, 8);
    const hasMore = members.length > 8;
    const hTop = theme.id === 'terminal' ? 40 : theme.id === 'poster' ? 38 : theme.id === 'receipt' ? 24 : 28;
    const hHeader = 22;
    const hHero = 96;
    const hRows = (visible.length + (hasMore ? 1 : 0)) * 28 + 18;
    const hFooter = theme.sawtooth ? 50 : 42;
    const H = 48 + hTop + hHeader + hHero + hRows + hFooter;

    const shell = renderCardShell({ W, H, theme, uid });
    const parts = [];
    let curY = shell.cardY + hTop;

    const title = poolResult.benchmark === 'remaining' ? '拼车分摊 · 剩余价值' : `拼车分摊 · ${poolResult.cycleLabel}`;
    if (theme.id === 'poster') {
        parts.push(`<text x="${X_L - 8}" y="${shell.cardY + 21}" class="sans" font-size="12" font-weight="800" fill="#FFFFFF">${escapeXml(title)}</text>`);
        parts.push(`<text x="${X_R + 8}" y="${shell.cardY + 21}" text-anchor="end" class="mono" font-size="11" font-weight="700" fill="#FACC15">${escapeXml(`${members.length} 人`)}</text>`);
    } else if (theme.id !== 'terminal') {
        parts.push(`<text x="${X_L}" y="${curY + 4}" class="sans" font-size="13" font-weight="700" fill="${theme.textPrimary}">${escapeXml(title)}</text>`);
        parts.push(`<text x="${X_R}" y="${curY + 4}" text-anchor="end" class="mono" font-size="11" font-weight="600" fill="${theme.textMuted}">${escapeXml(`${members.length} 人`)}</text>`);
    } else {
        parts.push(`<text x="${X_L}" y="${curY + 6}" class="mono" font-size="12.5" font-weight="700" fill="${theme.amountSubColor}">$ pool-split</text>`);
        parts.push(`<text x="${X_R}" y="${curY + 6}" text-anchor="end" class="mono" font-size="11" fill="${theme.textMuted}">${escapeXml(`${members.length} 人`)}</text>`);
    }

    curY += hHeader;
    const totalStr = poolResult.totalSettle.toFixed(2);
    const [intPart, decPart] = totalStr.split('.');
    const symW = Math.ceil(estimateTextWidth(sym, 20));
    const intW = Math.ceil(estimateTextWidth(intPart, 36));
    parts.push(`<text x="${X_L}" y="${curY + 34}" class="mono" font-size="20" font-weight="700" fill="${theme.amountSubColor}">${escapeXml(sym)}</text>`);
    parts.push(`<text x="${X_L + symW + 2}" y="${curY + 36}" class="mono" font-size="36" font-weight="800" fill="${theme.amountColor}">${escapeXml(intPart)}</text>`);
    parts.push(`<text x="${X_L + symW + intW + 4}" y="${curY + 36}" class="mono" font-size="20" font-weight="700" fill="${theme.amountSubColor}">.${escapeXml(decPart)}</text>`);
    parts.push(`<text x="${X_L}" y="${curY + 60}" class="mono" font-size="11" fill="${theme.textSecondary}">${escapeXml(`原币 ${formatMoney(poolResult.totalOrig, poolResult.currency)} · 结算 ${poolResult.settleCurrency}`)}</text>`);

    curY += hHero;
    parts.push(`<line x1="${X_L}" y1="${curY}" x2="${X_R}" y2="${curY}" stroke="${theme.dividerColor}" stroke-width="1" stroke-dasharray="4 3"/>`);

    visible.forEach((m, idx) => {
        const ry = curY + 22 + idx * 28;
        const leftTxt = `${m.name} (${m.sharePct.toFixed(1)}%)`;
        parts.push(`<text x="${X_L}" y="${ry}" class="sans" font-size="12" fill="${theme.textPrimary}">${escapeXml(truncateByPx(leftTxt, 230, 12))}</text>`);
        parts.push(`<text x="${X_R}" y="${ry}" text-anchor="end" class="mono" font-size="12.5" font-weight="700" fill="${theme.amountColor}">${escapeXml(`${sym}${m.amountSettle.toFixed(2)}`)}</text>`);
    });
    if (hasMore) {
        const ry = curY + 22 + visible.length * 28;
        const restSum = members.slice(8).reduce((s, m) => s + m.amountSettle, 0);
        parts.push(`<text x="${X_L}" y="${ry}" class="sans" font-size="11.5" fill="${theme.textSecondary}">${escapeXml(`+ 其余 ${members.length - 8} 位成员`)}</text>`);
        parts.push(`<text x="${X_R}" y="${ry}" text-anchor="end" class="mono" font-size="12" font-weight="700" fill="${theme.amountColor}">${escapeXml(`${sym}${restSum.toFixed(2)}`)}</text>`);
    }

    curY += hRows;
    parts.push(`<line x1="${X_L}" y1="${curY}" x2="${X_R}" y2="${curY}" stroke="${theme.dividerColor}" stroke-width="1" stroke-opacity="0.5"/>`);
    parts.push(`<text x="${X_L}" y="${curY + 23}" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(`${poolResult.currency}/${poolResult.settleCurrency}`)}</text>`);
    parts.push(`<text x="${X_R}" y="${curY + 23}" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(poolResult.tradeDate)}</text>`);

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${shell.defs}</defs>${shell.bg}${parts.join('')}</svg>`;
}
