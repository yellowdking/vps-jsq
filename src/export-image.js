/**
 * Extract intrinsic SVG width and height from markup string.
 */
function parseSvgDimensions(svgString) {
    const wMatch = /\bwidth="(\d+(?:\.\d+)?)"/.exec(svgString);
    const hMatch = /\bheight="(\d+(?:\.\d+)?)"/.exec(svgString);
    return {
        width: wMatch ? Number(wMatch[1]) : 704,
        height: hMatch ? Number(hMatch[1]) : 380
    };
}

/**
 * Clamp scale factor to respect iOS Safari 4096px dimension and ~16MP area limits.
 */
export function computeSafeScale(width, height, preferredScale = 2) {
    const maxScale = Math.min(
        preferredScale,
        4096 / Math.max(1, width),
        4096 / Math.max(1, height),
        Math.sqrt(16_000_000 / Math.max(1, width * height))
    );
    return Math.max(1, Math.min(preferredScale, Math.floor(maxScale * 100) / 100));
}

/**
 * Rasterize a self-contained static SVG string into a high-resolution image Blob (WebP or PNG).
 */
export function svgToImageBlob(svgString, { mimeType = 'image/webp', quality = 0.96, preferredScale = 2 } = {}) {
    return new Promise((resolve, reject) => {
        const { width, height } = parseSvgDimensions(svgString);
        const scale = computeSafeScale(width, height, preferredScale);
        const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
        const img = new Image();

        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(width * scale);
                canvas.height = Math.round(height * scale);
                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error('Canvas 2D context unavailable');
                ctx.scale(scale, scale);
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob(
                    (blob) => {
                        if (blob) resolve(blob);
                        else reject(new Error('Image encode failed'));
                    },
                    mimeType,
                    quality
                );
            } catch (err) {
                reject(err);
            }
        };

        img.onerror = () => reject(new Error('SVG decode failed'));
        img.src = svgDataUrl;
    });
}

export function svgToPngBlob(svgString, preferredScale = 2) {
    return svgToImageBlob(svgString, { mimeType: 'image/png', quality: 1.0, preferredScale });
}

export function svgToWebpBlob(svgString, preferredScale = 2) {
    return svgToImageBlob(svgString, { mimeType: 'image/webp', quality: 0.96, preferredScale });
}

/**
 * Copy static SVG rendered as crisp PNG to clipboard while preserving Safari user-gesture context.
 */
export async function copySvgAsPng(svgString, preferredScale = 2) {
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
