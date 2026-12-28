import {
    escapeXml,
    truncateByPx,
    fitFontSize,
    renderLabel,
    renderRightStatus,
    renderBaseDefs
} from './common.js';

export function renderMultiMachineSvg(portfolio, { p, icons, animated, showSpecs, dailyAutoUpdate }) {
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
    const saleNum = Number(portfolio.askPrice ?? portfolio.totalValue ?? 0);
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
