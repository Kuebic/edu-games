import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { gameShelf } from './src/catalog/plugin.ts';

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

function buildId(): string {
  if (process.env.VITE_BUILD_ID) return process.env.VITE_BUILD_ID;
  try {
    return execFileSync('git', ['describe', '--always', '--dirty', '--exclude=*'], { encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch {
    return 'local';
  }
}

export default defineConfig({
  define: { 'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId()) },
  resolve: { alias: { '@shared': page('src/shared') } },
  // Every imported file becomes one hashed file in assets/, never a data: URI in the JS or CSS.
  build: { assetsInlineLimit: 0 },
  plugins: [
    // Each games/<slug>/ folder becomes the page at /<slug>/.
    gameShelf(page('.')),
    // One service worker for the whole site: install once, every game works offline.
    VitePWA({
      injectRegister: false,
      includeManifestIcons: false, // Included by the glob with all other public files.
      workbox: {
        // Only switch versions when all open pages are at the Hub (ADR 0021).
        skipWaiting: false,
        importScripts: ['/update-at-hub.js'],
        clientsClaim: true,
        // All published files, regardless of extension. The plugin adds the manifest itself.
        globPatterns: ['**/*'],
        globIgnores: ['_headers', '_redirects', '**/*.map', 'manifest.webmanifest', 'update-at-hub.js'],
        // Each game has its own index.html; never answer a game URL with the hub page.
        navigateFallback: null,
      },
      manifest: {
        name: 'Game Shelf',
        short_name: 'Game Shelf',
        description: 'Gentle learning games for little kids.',
        start_url: '/',
        scope: '/',
        display: 'fullscreen',
        orientation: 'portrait',
        background_color: '#fff6e8',
        theme_color: '#fff6e8',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
  },
});
