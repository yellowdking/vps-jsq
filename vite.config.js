import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { createAppServer } from './server.js';
import { createRatesStore } from './src/rates-store.js';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

function devApiPlugin() {
    const ratesStore = createRatesStore();

    return {
        name: 'vps-jsq-dev-api',
        configureServer(server) {
            ratesStore.startBackground();
            const app = createAppServer({ distDir: '__none__', ratesStore });
            const appHandler = app.server.listeners('request')[0];

            server.middlewares.use((req, res, next) => {
                const url = req.url || '';
                if (url.startsWith('/healthz') || url.startsWith('/api/rates') || url.startsWith('/card.svg')) {
                    appHandler(req, res);
                    return;
                }
                next();
            });

            server.httpServer?.on('close', () => {
                ratesStore.stop();
            });
        }
    };
}

// 构建时将首屏入口 CSS 与 JS 内联进 index.html，减少往返请求实现首屏秒开
function inlineEntryAssetsPlugin() {
    return {
        name: 'inline-entry-assets',
        apply: 'build',
        generateBundle: {
            order: 'post',
            handler(_, bundle) {
                const page = bundle['index.html'];
                if (!page || typeof page.source !== 'string') return;

                let entryScripts = '';
                page.source = page.source
                    .replace(/<link rel="stylesheet"[^>]* href="\/(assets\/[^" ]+\.css)">/g, (tag, file) => {
                        const cssAsset = bundle[file];
                        if (!cssAsset) return tag;
                        const css = String(cssAsset.source);
                        delete bundle[file];
                        return `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`;
                    })
                    .replace(/<script type="module"[^>]* src="\/(assets\/[^" ]+\.js)"><\/script>/g, (tag, file) => {
                        const chunk = bundle[file];
                        if (!chunk?.isEntry || chunk.exports?.length) return tag;
                        const code = String(chunk.code);
                        delete bundle[file];
                        entryScripts += `<script type="module">${code.replace(/<\/script/gi, '<\\/script')}</script>`;
                        return '';
                    })
                    .replace('</body>', () => `${entryScripts}</body>`);
            }
        }
    };
}

export default defineConfig({
    plugins: [
        { name: 'app-version', transformIndexHtml: (html) => html.replace('__APP_VERSION__', version) },
        devApiPlugin(),
        inlineEntryAssetsPlugin()
    ],
    server: {
        port: 3000,
        host: true
    },
    build: {
        modulePreload: { polyfill: false },
        outDir: 'dist',
        emptyOutDir: true
    }
});
