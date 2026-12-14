import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import ts from 'typescript-eslint';

/**
 * Options for no-restricted-imports. A block for some files replaces the
 * rule's options instead of adding to them, so every block starts from these.
 * @param {{ name: string, message: string }[]} extraPaths
 * @param {boolean} dev the dev account's own files and its entry point, which may import it
 */
function restrictedImports(extraPaths = [], dev = false) {
  return {
    paths: [
      { name: '$app/stores', message: 'Use $app/state.' },
      {
        name: '$app/environment',
        message: 'Use $app/env (or nothing: the app has ssr = false).',
      },
      ...extraPaths,
    ],
    patterns: [
      { group: ['$lib', '$lib/*'], message: 'Use #lib/... with the file extension.' },
      ...(dev ? [] : [DEV_PATTERN]),
    ],
  };
}

/** The dev account (pnpm dev only) is loaded by src/hooks.client.ts alone (CLAUDE.md "Dev account"). */
const DEV_PATTERN = {
  regex: '^(#lib/dev|(\\.\\.?/)+(lib/)?dev|.*/lib/dev)(/|$)',
  message: 'Only src/hooks.client.ts loads src/lib/dev (dynamically, behind import.meta.env.DEV).',
};

export default ts.config(
  {
    ignores: ['build/', '.svelte-kit/', 'node_modules/', 'static/'],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...svelte.configs.recommended,
  prettier,
  ...svelte.configs.prettier,
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
  {
    files: ['**/*.ts', '**/*.svelte', '**/*.svelte.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.svelte'],
        parser: ts.parser,
        // Our components are always in runes mode (see dynamicCompileOptions in vite.config.ts).
        svelteConfig: { compilerOptions: { runes: true } },
      },
    },
  },
  {
    rules: {
      // Modules removed in SvelteKit 3.
      'no-restricted-imports': ['error', restrictedImports()],
      // A leading underscore marks a parameter kept for the signature (the grade in routes.ts).
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // The entry point, the dev account itself, its tests and the build guard.
    files: [
      'src/hooks.client.ts',
      'src/lib/dev/**',
      'src/**/*.test.ts',
      'tests/**',
      'scripts/build-guard.ts',
    ],
    rules: { 'no-restricted-imports': ['error', restrictedImports([], true)] },
  },
  {
    // Components get data and callbacks; route pages and layouts navigate (plan 4.4).
    files: ['src/lib/components/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        restrictedImports([
          { name: '$app/navigation', message: 'Take a callback; the route page navigates.' },
          { name: '$app/state', message: 'Take props; the route page reads the page state.' },
          { name: '#lib/routes.js', message: 'Take a callback; the route page builds URLs.' },
        ]),
      ],
    },
  },
);
