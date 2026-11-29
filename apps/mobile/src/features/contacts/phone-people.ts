/** A person from the phone's address book, as Mela offers them to keep. */
export type PhonePerson = { id: string; name: string; phone: string; email: string };

/** An address book entry as the phone gives it, before Mela reads it. */
export type PhoneBookEntry = {
  id: string;
  name: string | null;
  phones: readonly { number: string; label: string }[];
  emails: readonly string[];
};

const MOBILE_LABEL = /mobile|cell|iphone|मोबाइल/i;

/** The number to keep: one labelled a mobile first, else the first. */
function mobileOf(phones: PhoneBookEntry['phones']): string {
  const chosen = phones.find(({ label }) => MOBILE_LABEL.test(label)) ?? phones[0];

  return chosen?.number.trim() ?? '';
}

/**
 * The address book as people to pick (ADR 0015): each with a name and a mobile or an address,
 * since one with neither couldn't be invited, sorted by name in the phone's own order of letters.
 */
export function peopleFromPhoneBook(entries: readonly PhoneBookEntry[]): PhonePerson[] {
  return entries
    .flatMap(({ id, name, phones, emails }) => {
      const shown = name?.trim() ?? '';
      const phone = mobileOf(phones);
      const email =
        emails
          .find((each) => each.includes('@'))
          ?.trim()
          .toLowerCase() ?? '';

      return shown === '' || (phone === '' && email === '')
        ? []
        : [{ id, name: shown, phone, email }];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
