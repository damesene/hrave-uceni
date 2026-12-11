import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [sveltekit()],
  // Svelte must resolve to its browser build when components or runes run in tests.
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: {
    include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts'],
    // Pure logic by default; DOM tests opt in with `// @vitest-environment jsdom`.
    environment: 'node',
    restoreMocks: true,
  },
});
