import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

// Looks for mistakes, not style: undefined names, broken hooks, duplicate keys and the like.
export default [
    { ignores: ['dist/', 'coverage/', 'playwright-report/', 'test-results/', 'reference material/'] },
    js.configs.recommended,
    {
        files: ['**/*.{js,jsx,cjs}'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: { ...globals.browser, ...globals.node },
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
        plugins: { 'react-hooks': reactHooks },
        rules: {
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',
            'no-unused-vars': 'off',
            'no-empty': ['error', { allowEmptyCatch: true }],
        },
    },
    {
        // Data scripts from the PTA3 extraction, kept as a record
        files: ['**/*.cjs'],
        languageOptions: { sourceType: 'commonjs' },
        rules: { 'no-control-regex': 'off', 'no-useless-escape': 'off', 'no-regex-spaces': 'off' },
    },
    { files: ['public/sw.js'], languageOptions: { globals: globals.serviceworker } },
];
