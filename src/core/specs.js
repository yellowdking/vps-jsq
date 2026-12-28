/**
 * Sanitize free-form text (strip control & bidirectional chars, replace '~' to preserve query delimiter).
 */
export function sanitizeText(value, maxLen = 32) {
    if (typeof value !== 'string') return '';
    return value
        .replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '')
        .replace(/~/g, ' ')
        .trim()
        .slice(0, maxLen);
}

/**
 * Normalize hardware specs object.
 */
export function normalizeHardware(hw = {}) {
    return {
        cpu: sanitizeText(String(hw.cpu || ''), 12).replace(/_/g, '-'),
        mem: sanitizeText(String(hw.mem || ''), 12).replace(/_/g, '-'),
        disk: sanitizeText(String(hw.disk || ''), 16).replace(/_/g, '-'),
        traffic: sanitizeText(String(hw.traffic || ''), 16).replace(/_/g, '-'),
        bw: sanitizeText(String(hw.bw || ''), 12).replace(/_/g, '-')
    };
}

/**
 * Build display badges from hardware spec and route tags.
 */
export function buildSpecBadges(hw = {}, tags = []) {
    const norm = normalizeHardware(hw);
    const badges = [];
    const coreMem = [norm.cpu, norm.mem].filter(Boolean).join('/');
    if (coreMem) badges.push(coreMem);
    if (norm.disk) badges.push(norm.disk);
    if (norm.traffic && norm.bw) badges.push(`${norm.traffic}@${norm.bw}`);
    else if (norm.traffic) badges.push(norm.traffic);
    else if (norm.bw) badges.push(norm.bw);

    if (Array.isArray(tags)) {
        for (const t of tags) {
            const clean = sanitizeText(String(t || ''), 14);
            if (clean && !badges.includes(clean)) {
                badges.push(clean);
            }
            if (badges.length >= 10) break;
        }
    }
    return badges;
}
