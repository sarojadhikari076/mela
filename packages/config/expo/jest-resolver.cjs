const path = require('node:path');

/**
 * Gesture Handler files that hand work to the Worklets UI runtime, which Jest runs as its web code
 * (below). Each has a `.web` twin that doesn't, and this picks it.
 */
const GESTURE_HANDLER_WEB_TWINS = ['installUIRuntimeBindings'];

const isBare = (request) => !request.startsWith('.') && !path.isAbsolute(request);

/**
 * Jest's resolver for an Expo app (decision 980), from the app's own folder. Jest takes one
 * resolver. Reanimated's and Worklets' pick their web code in place of the native, which needs a
 * device (Reanimated's Jest guide); React Native's (jest-expo's) lets its subpaths be mocked.
 * Reanimated's runs first and hands on to React Native's in place of Jest's default. As in
 * `metro.cjs`, a bare import from a workspace package resolves from the app first, so a test draws
 * with the one copy of each library the app bundles.
 *
 * @param {string} appDir
 */
function resolverFor(appDir) {
  const fromApp = (request) => require(require.resolve(request, { paths: [appDir] }));
  const reactNativeResolver = require(
    require.resolve(fromApp('jest-expo/jest-preset').resolver, { paths: [appDir] }),
  );
  const reanimatedResolver = fromApp('react-native-reanimated/jest/resolver');
  const workspacePackages = path.resolve(appDir, '../../packages') + path.sep;

  function resolveFrom(basedir, request, options) {
    const webTwin =
      basedir.includes('react-native-gesture-handler') &&
      GESTURE_HANDLER_WEB_TWINS.some((name) => request.endsWith(`/${name}`));

    return reanimatedResolver(webTwin ? `${request}.web` : request, {
      ...options,
      basedir,
      defaultResolver: (target, next) =>
        reactNativeResolver(target, { ...next, defaultResolver: options.defaultResolver }),
    });
  }

  return (request, options) => {
    const fromWorkspacePackage =
      options.basedir.startsWith(workspacePackages) &&
      !options.basedir.includes(`${path.sep}node_modules${path.sep}`);

    if (fromWorkspacePackage && isBare(request)) {
      try {
        return resolveFrom(appDir, request, options);
      } catch {
        // Not a dependency of the app: the package's own copy is the only one.
      }
    }

    return resolveFrom(options.basedir, request, options);
  };
}

module.exports = { resolverFor };
