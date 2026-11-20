// @ts-check
const path = require('node:path');

const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

/**
 * Every package a bundle must hold once (decision 968): React and React Native, whose renderer
 * refuses a second React, and every library that keeps state in a React context. A workspace
 * package, such as `@mela/native` or `@mela/api-client`, resolves its own dependencies from its own
 * folder, where pnpm links copies of its own; resolved from there, it would bring a second copy
 * into the app. So a bare import from a workspace package resolves from this app first, and only
 * falls back to the package's own folder for something the app doesn't have.
 * `scripts/one-react.mjs` fails the build if a bundle holds two copies anyway.
 */
const WORKSPACE_PACKAGES = path.resolve(__dirname, '../../packages') + path.sep;

const config = getDefaultConfig(__dirname);
const fromThisApp = path.join(__dirname, 'package.json');
const upstream = config.resolver.resolveRequest;

/** @param {string} moduleName */
const isBare = (moduleName) => !moduleName.startsWith('.') && !path.isAbsolute(moduleName);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = upstream ?? context.resolveRequest;
  const fromWorkspacePackage =
    context.originModulePath.startsWith(WORKSPACE_PACKAGES) &&
    !context.originModulePath.includes(`${path.sep}node_modules${path.sep}`);

  if (fromWorkspacePackage && isBare(moduleName)) {
    try {
      return resolve({ ...context, originModulePath: fromThisApp }, moduleName, platform);
    } catch {
      // Not a dependency of the app: the package's own copy is the only one.
    }
  }

  return resolve(context, moduleName, platform);
};

module.exports = withUniwindConfig(config, {
  cssEntryFile: './src/global.css',
  dtsFile: './src/uniwind.d.ts',
});
