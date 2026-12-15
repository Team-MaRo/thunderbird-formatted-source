import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vitest/config';
import {yaml} from './vite/plugins/yaml';

export default defineConfig({
  plugins: [react(), tailwindcss(), yaml()],
  resolve: {
    tsconfigPaths: true,
  },
  build: {
    target: 'firefox128',
    modulePreload: false,
    license: {fileName: 'licenses.md'},
    chunkSizeWarningLimit: 1500, // It is loaded from disk.
    rollupOptions: {
      input: ['viewer.html', 'src/background.ts'],
      output: {
        // The manifest names background.js.
        entryFileNames: ({name}) => name === 'background' ? '[name].js' : 'assets/[name]-[hash].js',
      },
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {name: 'unit', environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], setupFiles: 'test/setup.ts'},
      },
      {
        extends: true,
        test: {name: 'betterbird', include: ['test/betterbird/**/*.test.ts'], testTimeout: 60_000, hookTimeout: 60_000},
      },
    ],
  },
});
