import { MAX_CONTACTS_INVITED_AT_ONCE, type Contact } from '@mela/contracts';

/** By name or mobile, whatever its case, and by one of the account's tags (decision 1126). */
export function shownContacts(
  contacts: readonly Contact[],
  query: string,
  tag: string | null,
): Contact[] {
  const wanted = query.trim().toLocaleLowerCase();
  const digits = wanted.replace(/\D/g, '');

  return contacts.filter(
    ({ name, phone, tags }) =>
      (wanted === '' ||
        name.toLocaleLowerCase().includes(wanted) ||
        (digits !== '' && phone?.includes(digits) === true)) &&
      (tag === null || tags.some((each) => each.toLocaleLowerCase() === tag.toLocaleLowerCase())),
  );
}

/** The contacts already on the function's list, by the household each was invited as. */
export const invitedContacts = (households: readonly { contactId: string | null }[]) =>
  new Set(households.flatMap(({ contactId }) => (contactId ? [contactId] : [])));

/** A contact picked or put back; none already invited, and no more than one go invites. */
export function togglePicked(
  picked: readonly string[],
  id: string,
  invited: ReadonlySet<string>,
): string[] {
  if (picked.includes(id)) {
    return picked.filter((each) => each !== id);
  }

  return invited.has(id) || picked.length >= MAX_CONTACTS_INVITED_AT_ONCE
    ? [...picked]
    : [...picked, id];
}

/** Every contact shown that isn't invited yet, added to those picked, up to one go's worth. */
export function pickAllShown(
  picked: readonly string[],
  shown: readonly Contact[],
  invited: ReadonlySet<string>,
): string[] {
  const more = shown.flatMap(({ id }) => (invited.has(id) || picked.includes(id) ? [] : [id]));

  return [...picked, ...more].slice(0, MAX_CONTACTS_INVITED_AT_ONCE);
}
