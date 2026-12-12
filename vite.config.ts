import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset URLs so dist/ works from any static host path.
  base: './',
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    // Pinned so date tests can tell local parts from UTC parts (UTC-8 here).
    env: { TZ: 'America/Los_Angeles' },
  },
});
