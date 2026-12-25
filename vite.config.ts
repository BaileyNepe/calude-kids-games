/// <reference types="vitest" />
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { attachLive } from './src/server/attach';

const live: Plugin = {
  name: 'live',
  configureServer: ({ httpServer }) => void (httpServer && attachLive(httpServer)),
  configurePreviewServer: ({ httpServer }) => void attachLive(httpServer),
};

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), live],
  ...(isSsrBuild ? { ssr: { noExternal: true as const }, define: { 'process.env.WS_NO_BUFFER_UTIL': '"1"', 'process.env.WS_NO_UTF_8_VALIDATE': '"1"' } } : {}),
  server: {
    // Listen on all interfaces so the game can be opened on a tablet
    // on the same network for real touch testing.
    host: true,
    // Not Vite's default 5173: the poptag project next door already binds
    // that port on IPv6 localhost, and the two servers can coexist at the
    // OS level while `localhost` silently resolves to the wrong one.
    port: 5180,
    strictPort: true,
  },
  build: {
    copyPublicDir: !isSsrBuild,
    // Phaser is large; this keeps the build log quiet about it.
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: { main: 'index.html', classic: 'classic.html' },
    },
  },
  test: {
    // Shared logic (maths, pets, save) is plain TypeScript and runs
    // without a DOM. Scenes are not unit tested.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
