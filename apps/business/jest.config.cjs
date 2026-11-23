const { expoJestConfig } = require('@mela/config/expo/jest');

/** Mela Business's Jest, the Expo apps' shared config (decision 980). */
module.exports = expoJestConfig(__dirname, {
  // The door checks a ticket's signature with noble, which ships as ES modules only (1005).
  esmPackages: ['@noble'],
});
