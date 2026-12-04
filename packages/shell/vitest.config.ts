import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Shell compartido (spec 014): mismas reglas de pruebas que tenía en apps/web.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // 'server-only' solo existe bajo la condición react-server; en las pruebas es un módulo vacío.
      'server-only': fileURLToPath(new URL('./tests/server-only-stub.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/domain/**', 'src/features/**/model/**', 'src/features/**/viewmodel/**'],
      exclude: ['**/*.test.*'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
      reporter: ['text', 'html', 'json-summary'],
    },
  },
});
