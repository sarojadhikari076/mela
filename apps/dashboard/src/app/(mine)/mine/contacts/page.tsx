import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { ContactsList } from '../../../../components/contacts/contacts-list';
import { getContacts } from '../../../../lib/server/contacts';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('contacts');

  return { title: `${t('title')} · Mela` };
}

type ContactsPageProps = { searchParams: Promise<{ q?: string; tag?: string }> };

/**
 * The account's contacts (ADR 0014, A4): the households it keeps to invite, searched by name or
 * mobile and cut by one of its tags.
 */
export default async function ContactsPage({ searchParams }: ContactsPageProps) {
  const { q: typed, tag } = await searchParams;
  const q = typed?.trim().toLocaleLowerCase() || undefined;
  const digits = q?.replace(/\D/g, '') ?? '';
  const { contacts, tags } = await getContacts();
  const shown = contacts.filter(
    ({ name, phone, tags: own }) =>
      (q === undefined ||
        name.toLocaleLowerCase().includes(q) ||
        (digits !== '' && (phone ?? '').includes(digits))) &&
      (tag === undefined ||
        own.some((each) => each.toLocaleLowerCase() === tag.toLocaleLowerCase())),
  );

  return (
    <ContactsList
      contacts={shown}
      hasAny={contacts.length > 0}
      isSearched={q !== undefined || tag !== undefined}
      tags={tags}
    />
  );
}
