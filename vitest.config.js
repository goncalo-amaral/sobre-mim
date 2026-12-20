import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['shared/**/*.test.js', 'api/test/**/*.test.js'],
    environment: 'node',
    testTimeout: 20_000,
  },
});
