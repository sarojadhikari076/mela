/**
 * A contact as it is kept, or as the phone's address book sends it once read: its mobile as E.164
 * and its address in lower case, each null when there is none Mela can use.
 */
export type ImportedContact = { name: string; phone: string | null; email: string | null };

/** A name whatever its case and spacing, as `ContactBook` compares a household's. */
const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

/** The same mobile or the same address is the same person; with neither, the same name. */
function keysOf({ name, phone, email }: ImportedContact): string[] {
  const keys = [
    ...(phone === null ? [] : [`phone:${phone}`]),
    ...(email === null ? [] : [`email:${email}`]),
  ];

  return keys.length > 0 ? keys : [`name:${nameKey(name)}`];
}

/**
 * The picked contacts to add (ADR 0015): none the account keeps already by its mobile or address,
 * or by its name when it has neither, and each once however often the phone's book lists it. One
 * skipped still names its person, so a later entry with its other mobile or address is skipped too.
 */
export function freshContacts(
  kept: readonly ImportedContact[],
  picked: readonly ImportedContact[],
): ImportedContact[] {
  const seen = new Set(kept.flatMap(keysOf));

  return picked.filter((contact) => {
    const keys = keysOf(contact);
    const isNew = !keys.some((key) => seen.has(key));

    for (const key of keys) {
      seen.add(key);
    }

    return isNew;
  });
}
