// 共享付款周期配色（编辑页与 704x380 SVG 分享卡片保持一致）
export const CYCLE_THEMES = {
    30:   { name: '月付', light: '#2563eb', dark: '#7db5ff' },
    90:   { name: '季付', light: '#0f8175', dark: '#45d9c3' },
    180:  { name: '半年', light: '#7c3aed', dark: '#b69bff' },
    365:  { name: '年付', light: '#f59e0b', dark: '#fbbf24' },
    730:  { name: '两年', light: '#be326b', dark: '#fb8eb7' },
    1095: { name: '三年', light: '#4d7c0f', dark: '#a3d85d' },
    1460: { name: '四年', light: '#0284c7', dark: '#38bdf8' },
    1825: { name: '五年', light: '#9333ea', dark: '#c084fc' }
};

export function getCycleTheme(days) {
    const preset = CYCLE_THEMES[Number(days)];
    if (preset) return preset;
    return { name: `${Math.max(1, Math.round(Number(days) || 365))}天`, light: '#f59e0b', dark: '#fbbf24' };
}
