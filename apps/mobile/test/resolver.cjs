const path = require('node:path');

const { resolverFor } = require('@mela/config/expo/jest-resolver');

/** Jest's resolver, shared with Mela Business (decision 980). */
module.exports = resolverFor(path.resolve(__dirname, '..'));
