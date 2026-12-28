import { CURRENCY_LIST, CYCLE_OPTIONS } from '../core/constants.js';
import { formatDateDisplay } from '../core/date.js';

export const MAIN_CYCLES = CYCLE_OPTIONS.slice(0, 6);

export const CURRENCY_LABEL_MAP = Object.fromEntries(
    CURRENCY_LIST.map((c) => [c.code, `${c.code} ${c.name}`])
);

export function syncDateDisplayEl(input) {
    const display = input?.parentElement?.querySelector('.date-display-value');
    if (display) display.textContent = formatDateDisplay(input.value);
}

export function adjustSymbolPadding(inputEl, symEl) {
    if (!inputEl || !symEl) return;
    requestAnimationFrame(() => {
        const symRect = symEl.getBoundingClientRect();
        const inputRect = inputEl.getBoundingClientRect();
        if (symRect.width > 0 && inputRect.width > 0) {
            inputEl.style.paddingLeft = `${Math.max(32, Math.ceil(symRect.right - inputRect.left + 7))}px`;
        }
    });
}
