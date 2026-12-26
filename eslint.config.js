// ESLint flat config shared by all TypeScript apps. The mapping to code-style.md is in .claude/rules/eslint.md.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import unicorn from 'eslint-plugin-unicorn';
import tseslint from 'typescript-eslint';

const BOOLEAN_PREFIXES = ['is', 'has', 'are'];

export default defineConfig(
  {
    ignores: ['**/node_modules/', '**/dist/', '**/coverage/', 'interview/', 'worklog/', '.claude/']
  },
  // Core rules first; the typescript-eslint set then turns off the ones TypeScript already checks.
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['*.js', '*.ts']
        },
        tsconfigRootDir: import.meta.dirname
      }
    },
    plugins: {
      'simple-import-sort': simpleImportSort,
      unicorn
    },
    rules: {
      'func-style': ['error', 'expression'],
      'prefer-arrow-callback': 'error',
      curly: ['error', 'all'],
      'no-nested-ternary': 'error',
      'max-params': ['error', 2],
      'no-console': 'error',
      'max-lines': ['warn', { max: 150, skipBlankLines: true, skipComments: true }],
      'padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: ['if', 'try', 'return'] },
        { blankLine: 'any', prev: ['case', 'default'], next: '*' }
      ],
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/array-type': ['error', { default: 'array' }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: ['variable', 'parameter'],
          types: ['boolean'],
          format: ['PascalCase'],
          prefix: BOOLEAN_PREFIXES
        },
        // Our own types and classes; object literals passed to libraries keep the library's names.
        {
          selector: ['typeProperty', 'classProperty'],
          types: ['boolean'],
          format: ['PascalCase'],
          prefix: BOOLEAN_PREFIXES
        }
      ],
      'simple-import-sort/imports': 'error',
      'unicorn/numeric-separators-style': ['error', { onlyIfContainsSeparator: false, number: { minimumDigits: 4 } }],
      // Renamed from unicorn/prevent-abbreviations in eslint-plugin-unicorn 81.
      'unicorn/name-replacements': ['error', { allowList: { e: true, i: true } }]
    }
  },
  {
    files: ['**/src/scripts/**'],
    rules: { 'no-console': 'off' }
  },
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked]
  },
  prettier
);
