import { encodeStateToQuery, decodeStateFromQuery } from '../share/codec.js';
import { calculatePortfolioValuation } from '../core/portfolio.js';
import { calculatePoolShares } from '../core/pool.js';
import { resolveCardTheme } from '../cards/common.js';
import { renderCardSvg } from '../cards/single.js';
import { renderPoolCardSvg } from '../cards/pool.js';
import { state } from '../state/defaults.js';
import { els } from './elements.js';
import { showToast, copyText, flashButtonCopied } from './clipboard.js';
import { svgToWebpBlob, copySvgAsPng } from '../export-image.js';

export function openImageModal() {
    state.modal.open = true;
    state.modal.theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    els.openSvgLink.removeAttribute('href');
    els.copySvgBtn.querySelector('span').textContent = 'SVG 链接';
    updateModalPreview();

    els.imageModal.classList.remove('hidden');
    requestAnimationFrame(() => els.imageModal.classList.add('opacity-100'));
}

export function closeImageModal() {
    state.modal.open = false;
    els.imageModal.classList.remove('opacity-100');
    setTimeout(() => {
        if (!state.modal.open) els.imageModal.classList.add('hidden');
    }, 200);
}

export function updateModalPreview() {
    const isDark = resolveCardTheme(state.modal.theme).dark;
    els.cardThemeDarkBtn.setAttribute('aria-pressed', String(isDark));
    els.cardThemeDarkBtn.classList.toggle('is-active', isDark);
    els.cardThemeLightBtn.setAttribute('aria-pressed', String(!isDark));
    els.cardThemeLightBtn.classList.toggle('is-active', !isDark);
    els.cardDailyToggleBtn.setAttribute('aria-pressed', String(state.modal.dailyAutoUpdate));
    els.cardDailyToggleBtn.classList.toggle('is-active', state.modal.dailyAutoUpdate);
    els.cardDailyToggleBtn.textContent = state.modal.dailyAutoUpdate ? '每日更新' : '锁定快照';
    els.cardFmtToggleBtn.textContent = state.modal.format === 'bbcode' ? 'BBCode' : 'MD';
    els.cardFmtToggleBtn.setAttribute('aria-pressed', String(state.modal.format === 'bbcode'));
    els.cardFmtToggleBtn.classList.toggle('is-active', state.modal.format === 'bbcode');
    els.copyMdBtn.querySelector('span').textContent = state.modal.format === 'bbcode' ? '复制 BBCode' : '复制 MD';

    // Reset open link when options change
    els.openSvgLink.removeAttribute('href');
    els.copySvgBtn.querySelector('span').textContent = 'SVG 链接';

    const query = encodeStateToQuery(state, {
        dailyAutoUpdate: state.modal.dailyAutoUpdate,
        cardTheme: state.modal.theme
    });
    state.modal.svgUrl = `${window.location.origin}/card.svg?${query}`;
    // Preview the shared dates and rates, even when the form uses a different trade date.
    const shared = decodeStateFromQuery(query);
    const isPool = shared.activeTab === 'split';
    const render = isPool ? renderPoolCardSvg : renderCardSvg;
    const value = isPool
        ? calculatePoolShares(shared.split, state.ratesInfo.rates)
        : calculatePortfolioValuation(shared.valuation, state.ratesInfo.rates);
    const opts = {
        theme: state.modal.theme,
        dailyAutoUpdate: state.modal.dailyAutoUpdate,
        showSpecs: true
    };

    const animatedSvg = render(value, { ...opts, animated: true });
    state.modal.staticSvg = render(value, { ...opts, animated: false });

    els.svgPreviewHost.innerHTML = animatedSvg;
}

export function bindShareEvents() {
    // Share link
    els.shareLinkBtn.addEventListener('click', () => {
        const q = encodeStateToQuery(state, { tab: state.activeTab, dailyAutoUpdate: false });
        const url = `${window.location.origin}${window.location.pathname}${q ? `?${q}` : ''}`;
        copyText(url, () => showToast('分享链接已复制'));
    });

    els.imgBtn.addEventListener('click', openImageModal);

    // Image Preview Modal Events
    els.closeImageModalBtn.addEventListener('click', closeImageModal);
    els.imageModal.addEventListener('click', (e) => {
        if (e.target === els.imageModal) closeImageModal();
    });
    els.cardThemeDarkBtn.addEventListener('click', () => {
        state.modal.theme = 'dark';
        updateModalPreview();
    });
    els.cardThemeLightBtn.addEventListener('click', () => {
        state.modal.theme = 'light';
        updateModalPreview();
    });
    els.cardDailyToggleBtn.addEventListener('click', () => {
        state.modal.dailyAutoUpdate = !state.modal.dailyAutoUpdate;
        updateModalPreview();
    });
    els.cardFmtToggleBtn.addEventListener('click', () => {
        state.modal.format = state.modal.format === 'markdown' ? 'bbcode' : 'markdown';
        updateModalPreview();
    });

    els.copyMdBtn.addEventListener('click', () => {
        const url = state.modal.svgUrl;
        const text = state.modal.format === 'bbcode'
            ? `[img]${url}[/img]`
            : `![🐔 VPS 剩余价值](${url})`;
        const restore = state.modal.format === 'bbcode' ? '复制 BBCode' : '复制 MD';
        copyText(text, () => flashButtonCopied(els.copyMdBtn, restore));
    });

    els.copySvgBtn.addEventListener('click', () => {
        const url = state.modal.svgUrl;
        copyText(url, () => {
            els.copySvgBtn.querySelector('span').textContent = '已复制 ✓';
            els.openSvgLink.href = url;
        });
    });
}

export function bindExportEvents() {
    els.copyImgBtn.addEventListener('click', async () => {
        const label = els.copyImgBtn.querySelector('span');
        els.copyImgBtn.disabled = true;
        label.textContent = '复制中…';
        try {
            await copySvgAsPng(state.modal.staticSvg, 2);
            flashButtonCopied(els.copyImgBtn, '复制图片');
        } catch {
            showToast('当前环境不支持复制图片，请下载 WebP');
            label.textContent = '复制图片';
        } finally {
            els.copyImgBtn.disabled = false;
        }
    });

    els.downloadWebpBtn.addEventListener('click', async () => {
        const label = els.downloadWebpBtn.querySelector('span');
        els.downloadWebpBtn.disabled = true;
        label.textContent = '生成中…';
        try {
            const blob = await svgToWebpBlob(state.modal.staticSvg, 2);
            const isWebp = blob.type === 'image/webp';
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = isWebp ? 'VPS-剩余价值.webp' : 'VPS-剩余价值.png';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
            label.textContent = '下载 WebP';
        } catch {
            showToast('生成图片失败');
            label.textContent = '重试下载';
        } finally {
            els.downloadWebpBtn.disabled = false;
        }
    });
}
