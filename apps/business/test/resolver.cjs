const path = require('node:path');

const reactNativeResolver = require(require('jest-expo/jest-preset').resolver);
const reanimatedResolver = require('react-native-reanimated/jest/resolver');

/**
 * Gesture Handler files that hand work to the Worklets UI runtime, which Jest runs as its web code
 * (below). Each has a `.web` twin that doesn't, and this picks it.
 */
const GESTURE_HANDLER_WEB_TWINS = ['installUIRuntimeBindings'];

const APP = path.resolve(__dirname, '..');
const WORKSPACE_PACKAGES = path.resolve(APP, '../../packages') + path.sep;

const isBare = (request) => !request.startsWith('.') && !path.isAbsolute(request);

/**
 * Jest takes one resolver. Reanimated's and Worklets' pick their web code in place of the native,
 * which needs a device (Reanimated's Jest guide); React Native's (jest-expo's) lets its subpaths be
 * mocked. Reanimated's runs first and hands on to React Native's in place of Jest's default. As in
 * `metro.config.cjs`, a bare import from a workspace package resolves from the app first, so a
 * test draws with the one copy of each library the app bundles.
 */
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

module.exports = (request, options) => {
  const fromWorkspacePackage =
    options.basedir.startsWith(WORKSPACE_PACKAGES) &&
    !options.basedir.includes(`${path.sep}node_modules${path.sep}`);

  if (fromWorkspacePackage && isBare(request)) {
    try {
      return resolveFrom(APP, request, options);
    } catch {
      // Not a dependency of the app: the package's own copy is the only one.
    }
  }

  return resolveFrom(options.basedir, request, options);
};
