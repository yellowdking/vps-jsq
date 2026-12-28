import { formatMoney } from '../core/money.js';
import {
    resolveCardTheme,
    escapeXml,
    truncateByPx,
    fitFontSize,
    getPalette,
    buildIcons,
    renderLabel,
    renderRightStatus,
    renderBaseDefs
} from './common.js';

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
