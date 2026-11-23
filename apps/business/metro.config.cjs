// @ts-check
const { expoMetroConfig } = require('@mela/config/expo/metro');

/** One copy of React and every context-holding library, and Uniwind's styles (decision 968). */
module.exports = expoMetroConfig(__dirname);
