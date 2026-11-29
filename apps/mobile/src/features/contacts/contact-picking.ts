import type { Contact } from '@mela/contracts';

/** Whom a search reads: a name, and a mobile or an address if there is one. */
type Person = Pick<Contact, 'name' | 'phone' | 'email'>;

/** Whether a phrase finds a person: by name, by mobile's digits, or by address, whatever its case. */
export function findsPerson({ name, phone, email }: Person, query: string): boolean {
  const wanted = query.trim().toLocaleLowerCase();
  const digits = wanted.replace(/\D/g, '');

  return (
    wanted === '' ||
    name.toLocaleLowerCase().includes(wanted) ||
    (digits !== '' && phone?.includes(digits) === true) ||
    email?.includes(wanted) === true
  );
}

/** Contacts found by a phrase and cut by one of the account's tags (decision 1126). */
export function shownContacts(
  contacts: readonly Contact[],
  query: string,
  tag: string | null,
): Contact[] {
  return contacts.filter(
    (contact) =>
      findsPerson(contact, query) &&
      (tag === null ||
        contact.tags.some((each) => each.toLocaleLowerCase() === tag.toLocaleLowerCase())),
  );
}

/** The contacts already on the function's list, by the household each was invited as. */
export const invitedContacts = (households: readonly { contactId: string | null }[]) =>
  new Set(households.flatMap(({ contactId }) => (contactId ? [contactId] : [])));

/** One picked or put back: never one taken already, and never past the most one go takes. */
export function togglePicked(
  picked: readonly string[],
  id: string,
  taken: ReadonlySet<string>,
  most: number,
): string[] {
  if (picked.includes(id)) {
    return picked.filter((each) => each !== id);
  }

  return taken.has(id) || picked.length >= most ? [...picked] : [...picked, id];
}

/** Every one shown that isn't taken yet, added to those picked, up to one go's worth. */
export function pickAllShown(
  picked: readonly string[],
  shownIds: readonly string[],
  taken: ReadonlySet<string>,
  most: number,
): string[] {
  const more = shownIds.filter((id) => !taken.has(id) && !picked.includes(id));

  return [...picked, ...more].slice(0, most);
}
