import { defineConfig } from 'vitest/config';

// Los contratos son funciones puras y esquemas: sin DOM. Toda la carpeta src entra en la cobertura.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['**/*.test.*'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
      reporter: ['text', 'html', 'json-summary'],
    },
  },
});
