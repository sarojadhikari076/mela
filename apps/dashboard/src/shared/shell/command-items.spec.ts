import type { Membership } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { COMMAND, commandOf, otherLanguages, otherOrganizations } from './command-items';

describe('the command palette', () => {
  it('switches only to another organisation, and only to another language', () => {
    const memberships = [
      { id: 'a', name: 'Dhun Live', role: 'admin' },
      { id: 'b', name: 'Riverside Events', role: 'owner' },
    ] as Membership[];

    expect(otherOrganizations(memberships, 'a').map(({ id }) => id)).toEqual(['b']);
    expect(otherLanguages('en')).toEqual(['ne']);
  });

  it('tells what it does from an address it opens', () => {
    expect(commandOf(`${COMMAND.organization}b`)).toEqual({ kind: 'organization', id: 'b' });
    expect(commandOf(`${COMMAND.theme}dark`)).toEqual({ kind: 'theme', id: 'dark' });
    expect(commandOf(COMMAND.signOut)).toEqual({ kind: 'sign-out' });
    expect(commandOf('/settings/tax')).toBeNull();
  });
});
