import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    pool: 'forks',
    maxWorkers: 1,
    fileParallelism: false,
    restoreMocks: true,
    unstubGlobals: true,
    testTimeout: 10000,
    include: ['sources/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reportOnFailure: true,
      include: ['sources/**/*.ts'],
      exclude: ['sources/**/*.test.ts', 'sources/**/*.test-support.ts'],
      reporter: ['json', 'json-summary', 'text-summary'],
      reportsDirectory: '.local/coverage-current',
      thresholds: { perFile: true, lines: 100, statements: 100, functions: 100, branches: 100 },
    },
  },
});
