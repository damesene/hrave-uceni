import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  plugins: [
    // `pnpm dev:https`: a self-signed certificate, so phones on the network get a
    // secure context (the Speech game needs it for the microphone).
    mode === 'https' && basicSsl(),
    // SvelteKit and vite-plugin-svelte options live here (no svelte.config.js, as in SvelteKit 3).
    sveltekit({
      adapter: adapter({
        pages: 'build',
        assets: 'build',
        // SPA: every unknown path serves the app shell.
        fallback: 'index.html',
        precompress: false,
        strict: false,
      }),
      // Runes mode for our components; dependencies compile in whatever mode they use.
      dynamicCompileOptions: ({ filename }) =>
        filename.includes('node_modules') ? undefined : { runes: true },
    }),
  ],
  // Svelte must resolve to its browser build when components or runes run in tests.
  // Rune tests also need `// @vitest-environment jsdom`; otherwise effects never run.
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: {
    include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts'],
    // Pure logic by default; DOM and rune tests opt in with `// @vitest-environment jsdom`.
    environment: 'node',
    restoreMocks: true,
  },
}));
