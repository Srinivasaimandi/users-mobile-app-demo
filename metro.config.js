// https://docs.expo.dev/guides/customizing-metro/
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// server/ is the users API (a git submodule, run by `npm run server`), not part
// of the app: keep Metro from crawling it and its node_modules
const serverDir = path.join(__dirname, 'server').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
config.resolver.blockList = [...[config.resolver.blockList ?? []].flat(), new RegExp(`^${serverDir}([\\\\/].*)?$`)];

module.exports = config;
