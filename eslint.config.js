// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Project convention: Array<Type>, never Type[].
    rules: { '@typescript-eslint/array-type': ['error', { default: 'generic' }] },
  },
  {
    // React Three Fiber uses Three.js JSX props (position, rotation, args, flatShading, etc.)
    files: ['src/scene/**/*.tsx'],
    rules: { 'react/no-unknown-property': 'off' },
  },
]);
