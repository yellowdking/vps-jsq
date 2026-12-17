import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';

const brotliCompress = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

const TARGET_EXTS = new Set(['.html', '.js', '.css', '.svg', '.json']);
const DIST_DIR = path.resolve(process.cwd(), 'dist');

async function walk(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...(await walk(full)));
        } else if (entry.isFile()) {
            files.push(full);
        }
    }
    return files;
}

async function run() {
    const files = await walk(DIST_DIR);
    let count = 0;
    for (const file of files) {
        const ext = path.extname(file).toLowerCase();
        if (!TARGET_EXTS.has(ext)) continue;
        const raw = await fs.readFile(file);
        if (raw.byteLength <= 256) continue;

        const [brBuf, gzBuf] = await Promise.all([
            brotliCompress(raw, {
                params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 }
            }),
            gzip(raw, { level: 9 })
        ]);

        await Promise.all([
            fs.writeFile(`${file}.br`, brBuf),
            fs.writeFile(`${file}.gz`, gzBuf)
        ]);
        count += 1;
    }
    console.log(`Precompressed ${count} asset(s) in dist/`);
}

run().catch((err) => {
    console.error('Precompress failed:', err);
    process.exit(1);
});
