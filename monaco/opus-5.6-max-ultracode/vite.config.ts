import { assetsPlugin } from './tools/serve-assets.mjs';
import { defineConfig } from 'vite';
/* every build asks for its own copy of the files that change together with the code (simulation, sound) */ const V = Date.now().toString(36);
export default defineConfig({ define: { __V__: JSON.stringify(V) }, plugins: [assetsPlugin()], base: './', server: { port: 5199, strictPort: true, host: '127.0.0.1', watch: { ignored: ['**/assets-src/**', '**/geo/**', '**/refs/**', '**/tools/**', '**/monaco-opus-5.6-max-ultracode/sim/**', '**/media/**', '**/docs/**'] } }, build: { target: 'esnext', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 }, optimizeDeps: { include: ['three/webgpu', 'three/tsl', 'three'] } });
