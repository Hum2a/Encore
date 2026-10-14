import eslint from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const deterministicNoRandom = {
  files: [
    'packages/engine-core/**/*.{ts,tsx}',
    'packages/game-*/**/*.{ts,tsx}',
    'packages/battle-engine/**/*.{ts,tsx}',
  ],
  ignores: ['packages/*/build/**', 'packages/*/scripts/**'],
  rules: {
    'no-restricted-properties': [
      'error',
      { object: 'Math', property: 'random', message: 'Use makeRng from engine-core instead.' },
      { object: 'Date', property: 'now', message: 'Avoid Date.now in generation paths.' },
    ],
  },
};

/** Summit module code must never reach the simulator; offline tooling lives in src/node. */
const summitNoSimulator = {
  files: ['packages/game-summit/src/**/*.ts', 'packages/game-summit/content/**/*.ts'],
  ignores: ['packages/game-summit/src/node/**', '**/*.test.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths: [
          { name: '@pkmn/sim', message: 'Only the battle worker and src/node may use @pkmn/sim.' },
        ],
        patterns: [
          {
            group: ['@pkmn/sim/*', '@encore/battle-engine/runtime', '@encore/battle-engine/worker'],
            message: 'Only the battle worker and src/node may use the simulator.',
          },
          { group: ['**/node/**', '**/node/index.js'], message: 'src/node is Node-only tooling.' },
        ],
      },
    ],
  },
};

const noLongDashes = {
  files: [
    'apps/web/**/*.{ts,tsx,js,jsx}',
    'packages/ui-kit/src/**/*.{ts,tsx,js,jsx}',
    'apps/api/src/services/email.ts',
    'apps/api/src/services/contact-email.ts',
  ],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector: 'Literal[value=/[\\u2010\\u2012\\u2013\\u2014\\u2015]/]',
        message:
          'Use ASCII hyphen-minus (-) instead of em/en dashes (see AGENTS.md / no-long-dashes rule).',
      },
      {
        selector: 'TemplateElement[value.raw=/[\\u2010\\u2012\\u2013\\u2014\\u2015]/]',
        message:
          'Use ASCII hyphen-minus (-) instead of em/en dashes (see AGENTS.md / no-long-dashes rule).',
      },
      {
        selector: 'JSXText[value=/[\\u2010\\u2012\\u2013\\u2014\\u2015]/]',
        message:
          'Use ASCII hyphen-minus (-) instead of em/en dashes (see AGENTS.md / no-long-dashes rule).',
      },
    ],
  },
};

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.wrangler/**',
      'docs/generated/**',
      'apps/web/public/sw.js',
      'node_modules',
      '.turbo',
      'coverage',
      '.wrangler',
      'reports',
      'playwright-report',
      'test-results',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  deterministicNoRandom,
  summitNoSimulator,
  noLongDashes,
  {
    files: ['apps/web/src/**/*.{ts,tsx}', 'packages/ui-kit/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: [
      'apps/api/src/**/*.{ts,tsx}',
      'scripts/**/*.{js,mjs}',
      'packages/*/scripts/**/*.{js,mjs}',
    ],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.node,
    },
  },
  {
    files: [
      'packages/*/src/**/*.{ts,tsx}',
      'tooling/*/src/**/*.{ts,tsx}',
      'apps/*/src/**/*.{ts,tsx}',
    ],
    ignores: [
      '**/*.test.ts',
      'packages/battle-engine/src/__fixtures__/**',
      'packages/game-summit/src/__fixtures__/**',
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['e2e/**/*.ts', '**/*.config.ts', 'vitest.config.ts', 'playwright.config.ts'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.node,
    },
  },
  {
    files: [
      '**/*.test.ts',
      'packages/battle-engine/src/__fixtures__/**/*.ts',
      'packages/game-summit/src/__fixtures__/**/*.ts',
    ],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.node,
    },
  },
  eslintConfigPrettier,
);
