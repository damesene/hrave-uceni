import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import ts from 'typescript-eslint';
import svelteConfig from './svelte.config.js';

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
        projectService: { allowDefaultProject: ['playwright.config.ts'] },
        extraFileExtensions: ['.svelte'],
        parser: ts.parser,
        svelteConfig,
      },
    },
  },
  {
    rules: {
      // Rules the current code breaks. Each is switched back to 'error' by the
      // plan step that rewrites the affected code (docs/plans/grades.md):
      // 1.7 routes.ts on resolve(): navigation without resolve()
      'svelte/no-navigation-without-resolve': 'warn',
      // 1.6 keyed #each everywhere
      'svelte/require-each-key': 'warn',
      // 1.2 picker uses SvelteSet, 1.5 dictionary Map moves to load(),
      // 1.6 Train and Cauldron template Sets move to the generators
      'svelte/prefer-svelte-reactivity': 'warn',
    },
  },
);
