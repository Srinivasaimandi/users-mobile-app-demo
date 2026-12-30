module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    // Must run first: memoizes components and hooks automatically
    'babel-plugin-react-compiler',
    // `@/…` imports point at src/ (the same paths as tsconfig.json)
    ['module-resolver', { root: ['./src'], alias: { '@': './src' }, extensions: ['.ios.ts', '.android.ts', '.ts', '.ios.tsx', '.android.tsx', '.tsx', '.js', '.json'] }],
  ],
};
