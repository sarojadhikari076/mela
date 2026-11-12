import type { AbstractIntlMessages } from 'next-intl';

/**
 * What only the server reads, kept out of every page's HTML: the provider would otherwise inline
 * the whole of a language's messages into each page, 40 KB of English and 80 KB of Nepali, ahead
 * of its content (doc 11's LCP). `marketing` is the organiser pages' prose, drawn on the server;
 * its one client part, the fee calculator, is given its own words where it is drawn.
 */
const SERVER_ONLY = new Set(['home', 'legal', 'marketing']);

/** A language's messages without the server's own, for the client provider every page has. */
export function clientMessages(messages: AbstractIntlMessages): AbstractIntlMessages {
  return Object.fromEntries(
    Object.entries(messages).filter(([namespace]) => !SERVER_ONLY.has(namespace)),
  );
}
