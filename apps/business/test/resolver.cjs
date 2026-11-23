const path = require('node:path');

const { resolverFor } = require('@mela/config/expo/jest-resolver');

/** Jest's resolver, shared with Mela (decision 980): the app's own copy of every library first. */
module.exports = resolverFor(path.resolve(__dirname, '..'));
