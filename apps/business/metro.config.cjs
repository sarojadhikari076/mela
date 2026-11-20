// @ts-check
const path = require('node:path');

const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

/**
 * Packages a bundle must hold once (decision 968). A workspace package, such as
 * `@mela/api-client`, resolves its own dependencies from its own folder, where pnpm links the web's
 * React; resolved from there, it would bring a second React into the app, and React Native refuses
 * any React but its renderer's. So these resolve from this app alone, and `scripts/one-react.mjs`
 * fails the build if a bundle holds two copies anyway.
 */
const SINGLETONS = ['react', 'react-dom', 'react-native', '@tanstack/react-query'];

const config = getDefaultConfig(__dirname);
const fromThisApp = path.join(__dirname, 'package.json');
const upstream = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = upstream ?? context.resolveRequest;
  const singleton = SINGLETONS.some(
    (name) => moduleName === name || moduleName.startsWith(`${name}/`),
  );

  return singleton
    ? resolve({ ...context, originModulePath: fromThisApp }, moduleName, platform)
    : resolve(context, moduleName, platform);
};

module.exports = withUniwindConfig(config, {
  cssEntryFile: './src/global.css',
  dtsFile: './src/uniwind.d.ts',
});
