// https://reactnative.dev/docs/metro
const path = require('node:path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// server/ is the users API (a git submodule, run by `npm run server`), not part
// of the app: keep Metro from crawling it and its node_modules
const serverDir = path.join(__dirname, 'server').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** @type {import('@react-native/metro-config').MetroConfig} */
const config = {
  resolver: {
    blockList: [new RegExp(`^${serverDir}([\\\\/].*)?$`)],
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
