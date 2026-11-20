/**
 * Jest runs Reanimated's web code in place of the native (`resolver.cjs`), and that code reaches
 * for the DOM whenever a `window` exists. jest-expo's set-up makes `window` an alias of the global
 * for React Native's sake, with no DOM behind it; Reanimated's own tests run with no `window` at
 * all, so this removes the alias, after jest-expo's set-up has used it and before any test loads.
 */
Reflect.deleteProperty(globalThis, 'window');
