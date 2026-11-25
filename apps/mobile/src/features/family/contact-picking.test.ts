import { describe, expect, it } from '@jest/globals';
import { MAX_CONTACTS_INVITED_AT_ONCE, type Contact } from '@mela/contracts';

import { invitedContacts, pickAllShown, shownContacts, togglePicked } from './contact-picking';

const contact = (
  id: string,
  name: string,
  tags: string[] = [],
  phone: string | null = null,
): Contact => ({
  id,
  name,
  invited: 4,
  phone,
  tags,
});

const RANAS = contact('ranas', 'Rana family, Dhulikhel', ['Mother’s side'], '+9779841000011');
const THAPAS = contact('thapas', 'Thapa family', ['Office']);
const KCS = contact('kcs', 'KC family, Banepa', ['mother’s side']);

describe('picking contacts to invite (decision 1127)', () => {
  it('finds by name, by mobile, and by a tag whatever its case', () => {
    const all = [RANAS, THAPAS, KCS];

    expect(shownContacts(all, ' rana ', null)).toEqual([RANAS]);
    expect(shownContacts(all, '9841000011', null)).toEqual([RANAS]);
    expect(shownContacts(all, '', 'Mother’s side')).toEqual([RANAS, KCS]);
    expect(shownContacts(all, 'family', 'Office')).toEqual([THAPAS]);
  });

  it('knows who is on the list already, by the contact each household came from', () => {
    expect(invitedContacts([{ contactId: 'ranas' }, { contactId: null }])).toEqual(
      new Set(['ranas']),
    );
  });

  it('never picks one already invited, and puts back one picked', () => {
    const invited = new Set(['ranas']);

    expect(togglePicked([], 'ranas', invited)).toEqual([]);
    expect(togglePicked([], 'thapas', invited)).toEqual(['thapas']);
    expect(togglePicked(['thapas'], 'thapas', invited)).toEqual([]);
  });

  it('picks every one shown not invited, up to one go’s worth', () => {
    expect(pickAllShown(['kcs'], [RANAS, THAPAS, KCS], new Set(['ranas']))).toEqual([
      'kcs',
      'thapas',
    ]);

    const many = Array.from({ length: MAX_CONTACTS_INVITED_AT_ONCE + 5 }, (_, index) =>
      contact(`c${String(index)}`, `Family ${String(index)}`),
    );

    expect(pickAllShown([], many, new Set())).toHaveLength(MAX_CONTACTS_INVITED_AT_ONCE);
    expect(togglePicked(pickAllShown([], many, new Set()), 'extra', new Set())).toHaveLength(
      MAX_CONTACTS_INVITED_AT_ONCE,
    );
  });
});
