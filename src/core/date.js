import { CYCLE_OPTIONS, MS_PER_MINUTE, MS_PER_DAY, UTC8_OFFSET_MS } from './constants.js';

/**
 * Compute current UTC+8 date, HH:mm time, and seconds remaining until UTC+8 midnight.
 */
export function getNowUTC8(nowMs = Date.now()) {
    const safeMs = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    const d = new Date(safeMs + UTC8_OFFSET_MS);
    const date = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    const time = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    const elapsedMs = (((safeMs + UTC8_OFFSET_MS) % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY;
    const secToMidnight = Math.max(1, Math.floor((MS_PER_DAY - elapsedMs) / 1000));
    return { date, time, secToMidnight };
}

/**
 * Strictly parse YYYY-MM-DD into a UTC midnight timestamp (ms).
 * Returns null if invalid or non-existent calendar date (e.g. 2026-02-30).
 */
export function parseDateUTC(dateStr) {
    if (typeof dateStr !== 'string') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    const utcMs = Date.UTC(year, month - 1, day);
    const check = new Date(utcMs);
    if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day
    ) {
        return null;
    }

    return utcMs;
}

/**
 * Parse HH:mm time string into milliseconds since midnight. Returns null if invalid.
 */
export function parseTimeHHMM(timeStr) {
    if (typeof timeStr !== 'string') return null;
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
    if (!match) return null;
    return (Number(match[1]) * 60 + Number(match[2])) * MS_PER_MINUTE;
}

/**
 * Format a local Date object as YYYY-MM-DD.
 */
export function formatDateISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/**
 * Add calendar days to a YYYY-MM-DD date string using UTC arithmetic.
 */
export function addDaysISO(dateStr, days) {
    const utcMs = parseDateUTC(dateStr);
    if (utcMs === null) return '';
    const next = new Date(utcMs + Math.round(days) * MS_PER_DAY);
    const y = next.getUTCFullYear();
    const m = String(next.getUTCMonth() + 1).padStart(2, '0');
    const d = String(next.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/**
 * Format YYYY-MM-DD for display as YYYY/MM/DD.
 */
export function formatDateDisplay(value) {
    return value ? value.replace(/-/g, '/') : '--/--/--';
}

/**
 * Get cycle label for a day count (e.g. 365 -> 年付, 400 -> 400天).
 */
export function getCycleLabel(cycleDays) {
    const days = Number(cycleDays);
    const found = CYCLE_OPTIONS.find((c) => c.days === days);
    if (found) return found.label;
    return Number.isFinite(days) && days > 0 ? `${Math.round(days)}天` : '年付';
}
