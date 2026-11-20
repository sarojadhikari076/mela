const reactNativeResolver = require(require('jest-expo/jest-preset').resolver);
const reanimatedResolver = require('react-native-reanimated/jest/resolver');

/**
 * Gesture Handler files that hand work to the Worklets UI runtime, which Jest runs as its web code
 * (below). Each has a `.web` twin that doesn't, and this picks it.
 */
const GESTURE_HANDLER_WEB_TWINS = ['installUIRuntimeBindings'];

/**
 * Jest takes one resolver. Reanimated's and Worklets' pick their web code in place of the native,
 * which needs a device (Reanimated's Jest guide); React Native's (jest-expo's) lets its subpaths be
 * mocked. Reanimated's runs first and hands on to React Native's in place of Jest's default.
 */
module.exports = (request, options) => {
  const webTwin =
    options.basedir.includes('react-native-gesture-handler') &&
    GESTURE_HANDLER_WEB_TWINS.some((name) => request.endsWith(`/${name}`));

  return reanimatedResolver(webTwin ? `${request}.web` : request, {
    ...options,
    defaultResolver: (path, next) =>
      reactNativeResolver(path, { ...next, defaultResolver: options.defaultResolver }),
  });
};
