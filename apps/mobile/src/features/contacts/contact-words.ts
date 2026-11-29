import type { Contact } from '@mela/contracts';
import { phoneText } from '@mela/native/phone-text';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

import { findsPerson } from './contact-picking';
import type { PickItem } from './pick-list';

/** A contact as a pick list holds it: its row, and the contact the row is of. */
export type ContactItem = PickItem & { contact: Contact };

/**
 * A contact as a row says it: its name, then how many it invites, how it is reached, and its tags,
 * in the reader's digits.
 */
export function useContactRow() {
  const t = useTranslations('contacts');
  const words = useFunctionWords();

  return (contact: Contact): ContactItem => {
    const people = t('people', {
      count: contact.invited,
      shown: words.digits(String(contact.invited)),
    });
    const reach = contact.phone === null ? contact.email : phoneText(contact.phone);

    return {
      id: contact.id,
      title: contact.name,
      subtitle: [people, reach, ...contact.tags].filter((part) => part !== null).join(' · '),
      tags: contact.tags,
      contact,
    };
  };
}

/** A contact's row found by a phrase: by name, mobile or address. */
export const findsContact = (item: ContactItem, query: string) => findsPerson(item.contact, query);
