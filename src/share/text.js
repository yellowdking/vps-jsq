import { formatMoney } from '../core/money.js';

/**
 * Build a Markdown summary suitable for forums / chat sharing (v2.0.0 compatible).
 */
export function buildMarkdownSummary({
    price,
    currency,
    rate,
    cycleLabel,
    tradeDate,
    dueDate,
    result
}) {
    const safePrice = Number.isFinite(Number(price)) ? Math.max(0, Number(price)) : 0;
    const safeRate = Number.isFinite(Number(rate)) ? Math.max(0, Number(rate)) : 0;
    const priceText = price === '' || price === undefined || price === null ? '0' : String(price);
    const rateText = rate === '' || rate === undefined || rate === null ? safeRate.toFixed(4) : String(rate);
    const cnyPrice = (safePrice * safeRate).toFixed(2);
    const dailyCNY = result.dailyCNY.toFixed(2);

    return [
        '## VPS 剩余价值',
        `- 交易日期：${tradeDate || '--'}`,
        `- 外币汇率：1 ${currency} ≈ ${rateText} CNY`,
        `- 续费价格：${priceText} ${currency}/${cycleLabel}（约 ¥${cnyPrice}，日均 ¥${dailyCNY}）`,
        `- 剩余天数：${result.daysRemaining} 天（${dueDate || '--'} 到期）`,
        `- 剩余价值：¥${result.remainingCNY.toFixed(2)}（约 ${result.remainingOrig.toFixed(2)} ${currency}）`
    ].join('\n');
}

/**
 * Build concise trade post text in Markdown / BBCode / Plain Text.
 */
export function buildTradePost(portfolio, options = {}) {
    const format = ['markdown', 'bbcode', 'text'].includes(options.format) ? options.format : 'markdown';
    const showOriginalPrice = options.showOriginalPrice !== false;
    const showSpecs = options.showSpecs !== false;
    const showDetails = options.showDetails !== false;
    const showRates = options.showRates !== false;
    const cardImageUrl = options.cardImageUrl || '';
    const sharePageUrl = options.sharePageUrl || '';

    const active = portfolio.activeMachines;
    const sym = portfolio.settleSymbol;
    const title = active.length === 1
        ? (active[0].name || 'VPS 转让')
        : active.length > 1
            ? `VPS 打包转让（${active.length} 台）`
            : 'VPS 转让';

    const lines = [];

    if (active.length === 1) {
        const m = active[0];
        if (showSpecs && m.badges.length > 0) {
            lines.push({ label: '配置', value: m.badges.join(' / ') });
        }
        if (showOriginalPrice) {
            const origSpec = m.hasDiffRenewal
                ? `首购 ${formatMoney(m.buyOrig, m.currency)}/${m.cycleLabel} · 续费 ${formatMoney(m.renewOrig, m.currency)}/${m.cycleLabel}`
                : `${formatMoney(m.buyOrig, m.currency)} / ${m.cycleLabel}（${formatMoney(m.buySettle, portfolio.settleCurrency)}）`;
            lines.push({ label: '规格', value: origSpec });
        }
        const remainText = m.isExpired
            ? '已到期'
            : (m.useExactTime && m.hoursRemaining > 0
                ? `剩余 ${m.daysRemaining} 天 ${m.hoursRemaining} 小时（${m.progress.toFixed(1)}%）`
                : `剩余 ${m.daysRemaining} / ${m.baseDays} 天（${m.progress.toFixed(1)}%）`);
        lines.push({ label: '到期', value: `${m.dueDate} · ${remainText}` });
        if (showDetails) {
            lines.push({
                label: '日均',
                value: `${formatMoney(m.dailySettle, portfolio.settleCurrency)} / 天`
            });
        }
    } else if (active.length > 1) {
        if (showDetails) {
            active.forEach((m, idx) => {
                const label = m.name || `#${idx + 1}`;
                const specPart = showSpecs && m.badges.length > 0 ? ` · ${m.badges.slice(0, 3).join('/')}` : '';
                const pricePart = showOriginalPrice ? ` · ${formatMoney(m.buyOrig, m.currency)}/${m.cycleLabel}` : '';
                const duePart = m.isExpired ? '已到期' : `${m.daysRemaining}天`;
                lines.push({
                    label,
                    value: `${formatMoney(m.remainingSettle, portfolio.settleCurrency)}（${duePart}${pricePart}${specPart}）`
                });
            });
        }
    }

    if (portfolio.creditSettle > 0) {
        lines.push({ label: '余额', value: formatMoney(portfolio.creditSettle, portfolio.settleCurrency) });
    }

    const totalExtra = active.length === 1 && active[0].currency !== portfolio.settleCurrency && showOriginalPrice
        ? `（原币 ${formatMoney(active[0].remainingOrig, active[0].currency)}）`
        : '';
    lines.push({ label: '剩余价值', value: `${sym}${portfolio.totalValue.toFixed(2)}${totalExtra}` });

    if (portfolio.hasAsk) {
        const deltaText = portfolio.askDelta > 0.005
            ? `溢价 +${sym}${portfolio.askDelta.toFixed(2)}`
            : portfolio.askDelta < -0.005
                ? `折价 -${sym}${Math.abs(portfolio.askDelta).toFixed(2)}`
                : '平价';
        const pctText = portfolio.askPremiumPct !== null
            ? ` / ${portfolio.askDelta > 0 ? '+' : ''}${portfolio.askPremiumPct.toFixed(1)}%`
            : '';
        lines.push({ label: '明盘售价', value: `${sym}${portfolio.askPrice.toFixed(2)}（${deltaText}${pctText}）` });

        if (portfolio.pushSettle > 0 || portfolio.escrowSettle > 0) {
            lines.push({
                label: '费用参考',
                value: `买家实付 ${sym}${portfolio.buyerTotal.toFixed(2)} · 卖家实收 ${sym}${portfolio.sellerNet.toFixed(2)}`
            });
        }
    }

    if (showRates) {
        const foreignCurs = [...new Set(active.map((m) => m.currency).filter((c) => c !== portfolio.settleCurrency))];
        if (foreignCurs.length > 0) {
            const rateStr = foreignCurs.map((c) => {
                const m = active.find((item) => item.currency === c);
                return `1 ${c} ≈ ${m ? m.exactExchangeRate.toFixed(4) : ''}`;
            }).join(' · ');
            lines.push({ label: '参考汇率', value: `${rateStr} ${portfolio.settleCurrency}（${portfolio.tradeDate}）` });
        }
    }

    if (format === 'text') {
        return [title, ...lines.map((l) => `${l.label}：${l.value}`)].join('\n');
    }

    if (format === 'bbcode') {
        const out = [`[b]${title}[/b]`];
        lines.forEach((l) => out.push(`[b]${l.label}[/b]：${l.value}`));
        if (cardImageUrl) {
            out.push('');
            out.push(sharePageUrl ? `[url=${sharePageUrl}][img]${cardImageUrl}[/img][/url]` : `[img]${cardImageUrl}[/img]`);
        }
        return out.join('\n');
    }

    // Markdown
    const md = [`### ${title}`];
    lines.forEach((l) => md.push(`- **${l.label}**：${l.value}`));
    if (cardImageUrl) {
        md.push('');
        md.push(sharePageUrl ? `[![${title}](${cardImageUrl})](${sharePageUrl})` : `![${title}](${cardImageUrl})`);
    }
    return md.join('\n');
}

/**
 * Build concise copyable summary for pool splitting.
 */
export function buildPoolText(poolResult) {
    const sym = poolResult.settleSymbol;
    const modeTitle = poolResult.benchmark === 'remaining' ? '分摊剩余价值' : `${poolResult.cycleLabel}续费分摊`;
    const head = `${modeTitle} · 总计 ${sym}${poolResult.totalSettle.toFixed(2)}`;
    const rows = poolResult.members.map(
        (m) => `- ${m.name}（${m.sharePct.toFixed(1)}%）：${sym}${m.amountSettle.toFixed(2)}`
    );
    return [head, ...rows].join('\n');
}
