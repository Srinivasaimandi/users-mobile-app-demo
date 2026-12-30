module.exports = {
  root: true,
  extends: '@react-native',
  ignorePatterns: ['server/', 'android/', 'ios/', 'node_modules/'],
  overrides: [
    // Node scripts and config files
    { files: ['scripts/**/*.js', '*.config.js', '.*rc.js'], env: { node: true } },
  ],
  rules: {
    // Inline styles are used on purpose for small, one-off tweaks
    'react-native/no-inline-styles': 'off',
  },
};
