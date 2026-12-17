/**
 * Extract intrinsic SVG width and height from markup string.
 */
function parseSvgDimensions(svgString) {
    const wMatch = /\bwidth="(\d+(?:\.\d+)?)"/.exec(svgString);
    const hMatch = /\bheight="(\d+(?:\.\d+)?)"/.exec(svgString);
    return {
        width: wMatch ? Number(wMatch[1]) : 480,
        height: hMatch ? Number(hMatch[1]) : 420
    };
}

/**
 * Clamp scale factor to respect iOS Safari 4096px dimension and ~16MP area limits.
 */
export function computeSafeScale(width, height, preferredScale = 3) {
    const maxScale = Math.min(
        preferredScale,
        4096 / Math.max(1, width),
        4096 / Math.max(1, height),
        Math.sqrt(16_000_000 / Math.max(1, width * height))
    );
    return Math.max(1, Math.min(preferredScale, Math.floor(maxScale * 100) / 100));
}

/**
 * Rasterize a self-contained SVG string into a high-resolution PNG Blob via offscreen Canvas.
 */
export function svgToPngBlob(svgString, preferredScale = 3) {
    return new Promise((resolve, reject) => {
        const { width, height } = parseSvgDimensions(svgString);
        const scale = computeSafeScale(width, height, preferredScale);
        const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);
        const img = new Image();

        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(width * scale);
                canvas.height = Math.round(height * scale);
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    throw new Error('Canvas 2D context unavailable');
                }
                ctx.scale(scale, scale);
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob(
                    (pngBlob) => {
                        URL.revokeObjectURL(url);
                        if (pngBlob) resolve(pngBlob);
                        else reject(new Error('PNG encode failed'));
                    },
                    'image/png',
                    1.0
                );
            } catch (err) {
                URL.revokeObjectURL(url);
                reject(err);
            }
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('SVG decode failed'));
        };

        img.src = url;
    });
}

/**
 * Copy SVG as PNG to clipboard while preserving synchronous Safari user-gesture context.
 */
export async function copySvgAsPng(svgString, preferredScale = 3) {
    if (!navigator.clipboard || typeof window.ClipboardItem === 'undefined') {
        throw new Error('CLIPBOARD_UNSUPPORTED');
    }

    try {
        const item = new window.ClipboardItem({
            'image/png': svgToPngBlob(svgString, preferredScale)
        });
        await navigator.clipboard.write([item]);
        return true;
    } catch (err) {
        if (err && err.name === 'TypeError') {
            const blob = await svgToPngBlob(svgString, preferredScale);
            const item = new window.ClipboardItem({ 'image/png': blob });
            await navigator.clipboard.write([item]);
            return true;
        }
        throw err;
    }
}
