// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const prettier = require('eslint-config-prettier/flat');

const ENV = {
  regex: '^@env/|/environments/',
  message: 'Inject API_URL from @core/config/api-url instead of importing the environment.',
};
const FEATURES = {
  regex: '^@features/|/features/',
  message: 'Features are private. Move shared code to shared/ or core/.',
};
const CORE = {
  // Our folder only, by alias or relative path, not packages such as @angular/core/testing.
  regex: '^@core/|^\\.{1,2}/(.*/)?core/',
  message: 'shared/ must not depend on core/.',
};

/** Import rules for one folder of the app. */
const restrictImports = (files, patterns, ignores = []) => ({
  files,
  ignores,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

module.exports = defineConfig([
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'app',
          style: 'kebab-case',
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },
  // Dependency direction: features -> core -> shared.
  restrictImports(['src/app/features/**/*.ts'], [ENV, FEATURES]),
  restrictImports(['src/app/core/**/*.ts'], [ENV, FEATURES], ['src/app/core/config/**']),
  restrictImports(['src/app/core/config/**/*.ts'], [FEATURES]),
  restrictImports(['src/app/shared/**/*.ts'], [ENV, FEATURES, CORE]),
  prettier,
]);
