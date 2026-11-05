const js = require('@eslint/js');
const globals = require('globals');
const { defineConfig } = require('eslint/config');
const prettier = require('eslint-config-prettier');

module.exports = defineConfig([
    { ignores: ['node_modules/', 'dist/', 'coverage/'] },
    {
        files: ['**/*.{js,cjs}'],
        plugins: { js },
        extends: ['js/recommended'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'commonjs',
            globals: { ...globals.node },
        },
        rules: {
            'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
            'no-console': 'off',
            eqeqeq: ['error', 'always'],
            'prefer-const': 'error',
            'no-var': 'error',
        },
    },
    {
        files: ['**/*.mjs'],
        languageOptions: {
            sourceType: 'module',
            globals: { ...globals.node },
        },
    },
    {
        files: ['**/*.test.js', '**/*.spec.js', 'tests/**/*.js'],
        languageOptions: {
            globals: { ...globals.jest, ...globals.mocha },
        },
    },
    prettier,
]);
