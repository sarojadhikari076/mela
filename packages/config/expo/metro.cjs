// @ts-check
const path = require('node:path');

/**
 * Every package a bundle must hold once (decision 968): React and React Native, whose renderer
 * refuses a second React, and every library that keeps state in a React context. A workspace
 * package, such as `@mela/native` or `@mela/api-client`, resolves its own dependencies from its own
 * folder, where pnpm links copies of its own; resolved from there, it would bring a second copy
 * into the app. So a bare import from a workspace package resolves from the app first, and only
 * falls back to the package's own folder for something the app doesn't have. Both Expo apps use
 * this, and `one-react.mjs` fails a build whose bundle holds two copies anyway.
 *
 * @template {{ resolver: { resolveRequest?: Function | null } }} Config
 * @param {Config} config Expo's default Metro config for the app
 * @param {string} appDir the app's own folder
 * @returns {Config}
 */
function withOneCopy(config, appDir) {
  const workspacePackages = path.resolve(appDir, '../../packages') + path.sep;
  const fromTheApp = path.join(appDir, 'package.json');
  const upstream = config.resolver.resolveRequest;

  /** @param {string} moduleName */
  const isBare = (moduleName) => !moduleName.startsWith('.') && !path.isAbsolute(moduleName);

  /** @type {(context: any, moduleName: string, platform: string | null) => any} */
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const resolve = upstream ?? context.resolveRequest;
    const fromWorkspacePackage =
      context.originModulePath.startsWith(workspacePackages) &&
      !context.originModulePath.includes(`${path.sep}node_modules${path.sep}`);

    if (fromWorkspacePackage && isBare(moduleName)) {
      try {
        return resolve({ ...context, originModulePath: fromTheApp }, moduleName, platform);
      } catch {
        // Not a dependency of the app: the package's own copy is the only one.
      }
    }

    return resolve(context, moduleName, platform);
  };

  return config;
}

/**
 * An Expo app's Metro config: Expo's own, one copy of each library (above), and Uniwind's styles
 * from the app's `src/global.css`. Both apps' configs are this.
 *
 * @param {string} appDir the app's folder
 */
function expoMetroConfig(appDir) {
  const fromApp = (request) => require(require.resolve(request, { paths: [appDir] }));
  const { getDefaultConfig } = fromApp('expo/metro-config');
  const { withUniwindConfig } = fromApp('uniwind/metro');

  return withUniwindConfig(withOneCopy(getDefaultConfig(appDir), appDir), {
    cssEntryFile: './src/global.css',
    dtsFile: './src/uniwind.d.ts',
  });
}

module.exports = { withOneCopy, expoMetroConfig };
