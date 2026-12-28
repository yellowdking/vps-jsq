import { buildTradePost } from '../share/text.js';
import { results } from '../state/defaults.js';
import { els } from './elements.js';

let toastTimer = null;
let amountTipTimer = null;

export function showToast(msg) {
    els.toastPortal.textContent = msg;
    els.toastPortal.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toastPortal.classList.remove('show'), 2000);
}

export function copyText(text, onSuccess) {
    const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch {}
        document.body.removeChild(ta);
        if (ok) onSuccess();
        else showToast('复制失败');
    };
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(onSuccess, fallback);
    } else {
        fallback();
    }
}

export function flashButtonCopied(btn, restoreText) {
    const span = btn.querySelector('span');
    const prev = restoreText ?? (span ? span.textContent : '');
    btn.classList.add('btn-copied');
    if (span) span.textContent = '已复制 ✓';
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => {
        btn.classList.remove('btn-copied');
        if (span) span.textContent = prev;
    }, 1500);
}

export function bindCopyEvents() {
    // Click Hero Value to Copy Amount
    const copyHeroAmount = () => {
        const amt = els.finalValue.textContent.trim();
        if (!amt) return;
        copyText(amt, () => {
            els.amountCopyTip.classList.add('show');
            clearTimeout(amountTipTimer);
            amountTipTimer = setTimeout(() => els.amountCopyTip.classList.remove('show'), 1500);
        });
    };
    els.finalValue.addEventListener('click', copyHeroAmount);
    els.finalValue.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            copyHeroAmount();
        }
    });

    // Bottom Action Bar
    els.copyBtn.addEventListener('click', () => {
        const text = buildTradePost(results.portfolio, { format: 'markdown' });
        copyText(text, () => flashButtonCopied(els.copyBtn, '复制文本'));
    });
}
