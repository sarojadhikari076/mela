import { Contact, ContactField, requestPermissionsAsync } from 'expo-contacts';

import { peopleFromPhoneBook, type PhonePerson } from './phone-people';

/** What reading the address book came to: its people, or why it couldn't be read. */
export type PhoneBookRead =
  { state: 'read'; people: PhonePerson[] } | { state: 'denied'; canAskAgain: boolean };

const FIELDS = [ContactField.FULL_NAME, ContactField.PHONES, ContactField.EMAILS] as const;

/**
 * The phone's own address book (ADR 0015), read once the person allows it, for them to pick from.
 * Nothing leaves the phone here: only the people they pick are sent, by `importContacts`.
 */
export async function readPhoneBook(): Promise<PhoneBookRead> {
  const permission = await requestPermissionsAsync();

  if (!permission.granted) {
    return { state: 'denied', canAskAgain: permission.canAskAgain };
  }

  const details = await Contact.getAllDetails(FIELDS);

  return {
    state: 'read',
    people: peopleFromPhoneBook(
      details.map(({ id, fullName, phones, emails }) => ({
        id,
        name: fullName,
        phones: phones.map(({ number, label }) => ({ number: number ?? '', label: label ?? '' })),
        emails: emails.map(({ address }) => address ?? ''),
      })),
    ),
  };
}
