import { Envelope, Gift, House, Person, Persons, Ticket } from '@gravity-ui/icons';

/**
 * `/me`'s pages, in the order its nav lists them (ADR 0015): what a person who takes what Mela's
 * providers offer comes back for, as the Mela app's tabs hold them. Keys name their words in
 * `me.nav`. A phone's bar has room for five: Contacts is reached from Home and Functions there,
 * and its page marks Functions, the planning it belongs to.
 */
export const ME_PAGES = [
  { href: '/me', key: 'home', icon: House, onPhone: true },
  { href: '/me/functions', key: 'functions', icon: Gift, onPhone: true },
  { href: '/me/invitations', key: 'invitations', icon: Envelope, onPhone: true },
  { href: '/me/contacts', key: 'contacts', icon: Persons, onPhone: false },
  { href: '/me/tickets', key: 'tickets', icon: Ticket, onPhone: true },
  { href: '/me/account', key: 'account', icon: Person, onPhone: true },
] as const;

export type MePage = (typeof ME_PAGES)[number];

/** The page a path is under: the longest match, `/me` itself only for Home. */
export function currentPage(pathname: string): MePage | undefined {
  return ME_PAGES.toSorted((first, second) => second.href.length - first.href.length).find(
    ({ href }) => pathname === href || (href !== '/me' && pathname.startsWith(`${href}/`)),
  );
}

/** On a phone, the bar's tab a path lights: Contacts' pages are Functions' there. */
export function currentPhoneTab(pathname: string): MePage['href'] | undefined {
  const page = currentPage(pathname);

  return page?.onPhone === false ? '/me/functions' : page?.href;
}
