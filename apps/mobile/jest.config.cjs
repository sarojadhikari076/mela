const { expoJestConfig } = require('@mela/config/expo/jest');

/** Mela's Jest, the Expo apps' shared config (decision 980). */
module.exports = expoJestConfig(__dirname);
