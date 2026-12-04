import { defineConfig } from 'vitest/config';

/**
 * Durable SQLite writes (`PRAGMA synchronous = FULL`) are intentionally slow: the 10-raid walker tests take
 * roughly 9 s on Windows, over Vitest's 5 s default. They are correctness tests, not latency budgets, so give
 * the suite headroom. Production deadlines are unchanged.
 */
export default defineConfig({
  test: {
    testTimeout: 20_000,
  },
});
