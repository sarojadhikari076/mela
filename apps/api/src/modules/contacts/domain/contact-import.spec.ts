import { describe, expect, it } from 'vitest';

import { freshContacts, type ImportedContact } from './contact-import.js';

const contact = (name: string, phone: string | null = null, email: string | null = null) =>
  ({ name, phone, email }) satisfies ImportedContact;

describe('contacts picked from a phone’s address book (ADR 0015)', () => {
  it('skips one the account keeps by its mobile or its address, whatever its name', () => {
    const kept = [contact('Thapa', '+9779841234567'), contact('Rai', null, 'rai@example.com')];

    expect(
      freshContacts(kept, [
        contact('Thapa family', '+9779841234567'),
        contact('Rai didi', '+9779851234567', 'rai@example.com'),
        contact('Gurung', '+9779861234567'),
      ]),
    ).toEqual([contact('Gurung', '+9779861234567')]);
  });

  it('adds each once however often the book lists it', () => {
    expect(
      freshContacts(
        [],
        [
          contact('Sita', '+9779841234567'),
          contact('Sita (work)', '+9779841234567', 'sita@example.com'),
          contact('Sita', null, 'sita@example.com'),
        ],
      ),
    ).toEqual([contact('Sita', '+9779841234567')]);
  });

  it('keeps one with neither by its name, once, whatever its case and spacing', () => {
    const kept = [contact('Sanu  Didi')];

    expect(
      freshContacts(kept, [contact('sanu didi'), contact('Thulo Buba'), contact(' thulo buba ')]),
    ).toEqual([contact('Thulo Buba')]);
  });

  it('never takes a name for a mobile or an address', () => {
    expect(freshContacts([contact('Sita')], [contact('Sita', '+9779841234567')])).toEqual([
      contact('Sita', '+9779841234567'),
    ]);
  });
});
