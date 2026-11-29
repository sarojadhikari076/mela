import { describe, expect, it } from '@jest/globals';
import { MAX_CONTACTS_INVITED_AT_ONCE, type Contact } from '@mela/contracts';

import { invitedContacts, pickAllShown, shownContacts, togglePicked } from './contact-picking';

const contact = (
  id: string,
  name: string,
  tags: string[] = [],
  phone: string | null = null,
  email: string | null = null,
): Contact => ({ id, name, invited: 4, phone, email, tags });

const RANAS = contact('ranas', 'Rana family, Dhulikhel', ['Mother’s side'], '+9779841000011');
const THAPAS = contact('thapas', 'Thapa family', ['Office'], null, 'thapa@example.com');
const KCS = contact('kcs', 'KC family, Banepa', ['mother’s side']);
const MOST = MAX_CONTACTS_INVITED_AT_ONCE;

describe('picking people (decisions 1127, ADR 0015)', () => {
  it('finds by name, mobile or address, and by a tag whatever its case', () => {
    const all = [RANAS, THAPAS, KCS];

    expect(shownContacts(all, ' rana ', null)).toEqual([RANAS]);
    expect(shownContacts(all, '9841000011', null)).toEqual([RANAS]);
    expect(shownContacts(all, 'THAPA@example', null)).toEqual([THAPAS]);
    expect(shownContacts(all, '', 'Mother’s side')).toEqual([RANAS, KCS]);
    expect(shownContacts(all, 'family', 'Office')).toEqual([THAPAS]);
  });

  it('knows who is on the list already, by the contact each household came from', () => {
    expect(invitedContacts([{ contactId: 'ranas' }, { contactId: null }])).toEqual(
      new Set(['ranas']),
    );
  });

  it('never picks one taken already, and puts back one picked', () => {
    const taken = new Set(['ranas']);

    expect(togglePicked([], 'ranas', taken, MOST)).toEqual([]);
    expect(togglePicked([], 'thapas', taken, MOST)).toEqual(['thapas']);
    expect(togglePicked(['thapas'], 'thapas', taken, MOST)).toEqual([]);
  });

  it('picks every one shown not taken, up to one go’s worth', () => {
    expect(pickAllShown(['kcs'], ['ranas', 'thapas', 'kcs'], new Set(['ranas']), MOST)).toEqual([
      'kcs',
      'thapas',
    ]);

    const many = Array.from({ length: MOST + 5 }, (_, index) => `c${String(index)}`);

    expect(pickAllShown([], many, new Set(), MOST)).toHaveLength(MOST);
    expect(
      togglePicked(pickAllShown([], many, new Set(), MOST), 'extra', new Set(), MOST),
    ).toHaveLength(MOST);
  });
});
