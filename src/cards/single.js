import { CURRENCY_SYMBOLS } from '../core/constants.js';
import {
    resolveCardTheme,
    escapeXml,
    estimateTextWidth,
    truncateByPx,
    fitFontSize,
    getPalette,
    buildIcons,
    renderLabel,
    renderFieldBox,
    renderHeaderPills,
    renderRightStatus,
    renderBaseDefs
} from './common.js';
import { renderMultiMachineSvg } from './multiple.js';
import { getCycleTheme } from '../cycles.js';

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
