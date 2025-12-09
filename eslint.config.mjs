import js from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    // An `eslint-disable` that no longer suppresses anything is itself a finding.
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'vendor/**',
      'docs/.vitepress/cache/**',
      'docs/.vitepress/dist/**',
      'coverage/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...vue.configs['flat/recommended'],
  {
    rules: { 'vue/one-component-per-file': 'off' },
  },
  {
    files: ['packages/inertia-datatable/src/**/*.{ts,tsx}', 'packages/inertia-datatable/test/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: [
      'packages/inertia-datatable/**/*.config.{ts,mts}',
      'packages/inertia-datatable/scripts/**/*.mjs',
      'docs/.vitepress/config.mts',
      'eslint.config.mjs',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['packages/inertia-datatable/src/react/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  eslintConfigPrettier,
)
