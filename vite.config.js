import { defineConfig } from 'vite';
import { createAppServer } from './server.js';
import { createRatesStore } from './src/rates-store.js';

function devApiPlugin() {
    const ratesStore = createRatesStore();
    let appHandler = null;

    return {
        name: 'vps-jsq-dev-api',
        configureServer(server) {
            ratesStore.startBackground();
            const app = createAppServer({ distDir: '__none__', ratesStore });
            appHandler = app.server.listeners('request')[0];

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

export default defineConfig({
    plugins: [devApiPlugin()],
    server: {
        port: 3000,
        host: true
    },
    preview: {
        port: 3000,
        host: true
    },
    build: {
        outDir: 'dist',
        emptyOutDir: true
    }
});
