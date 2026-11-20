/* eslint-disable import-x/extensions -- FormatJS's package exports name each file with its `.js`. */
/**
 * Hermes has no `Intl.PluralRules`, which every ICU plural needs (decision 988), so FormatJS's
 * polyfill is forced, with English's and Nepali's rules. Imported first, before any message.
 */
import '@formatjs/intl-pluralrules/polyfill-force.js';
import '@formatjs/intl-pluralrules/locale-data/en.js';
import '@formatjs/intl-pluralrules/locale-data/ne.js';
