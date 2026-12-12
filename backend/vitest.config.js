import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    // All test files share one Neon test database, so run files one at a time.
    fileParallelism: false,
  },
});
