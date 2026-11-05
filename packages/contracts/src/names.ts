type PersonName = { firstName: string; lastName: string };

/** A first and last name as one, for lists, emails and the audit log. */
export function fullName({ firstName, lastName }: PersonName): string {
  return `${firstName} ${lastName}`.trim();
}

/** The first word is the first name, and the rest is the last name, however it was spaced. */
export function splitName(name: string): PersonName {
  const [firstName = '', ...rest] = name.trim().split(/\s+/);

  return { firstName, lastName: rest.join(' ') };
}
