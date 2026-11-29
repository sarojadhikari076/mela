import { describe, expect, it } from '@jest/globals';

import { keptAlready } from './phone-matches';
import { peopleFromPhoneBook } from './phone-people';

describe('the phone’s address book as people to pick (ADR 0015)', () => {
  it('keeps a mobile over another number, an address, and leaves anyone who can’t be invited', () => {
    const people = peopleFromPhoneBook([
      {
        id: '2',
        name: ' Sita Rana ',
        phones: [
          { number: '01-4412345', label: 'home' },
          { number: '9841 000011', label: 'mobile' },
        ],
        emails: [],
      },
      { id: '1', name: 'Anil KC', phones: [], emails: ['Anil@Example.com'] },
      { id: '3', name: 'No way to reach', phones: [], emails: [] },
      { id: '4', name: null, phones: [{ number: '9841000012', label: '' }], emails: [] },
    ]);

    expect(people).toEqual([
      { id: '1', name: 'Anil KC', phone: '', email: 'anil@example.com' },
      { id: '2', name: 'Sita Rana', phone: '9841 000011', email: '' },
    ]);
  });
});

describe('who from the phone is kept already', () => {
  it('meets a mobile typed any way, and an address', () => {
    const kept = keptAlready(
      [
        { id: 'a', name: 'Sita', phone: '984-1000011', email: '' },
        { id: 'b', name: 'Anil', phone: '', email: 'anil@example.com' },
        { id: 'c', name: 'New', phone: '9851000099', email: '' },
      ],
      [
        { id: '1', name: 'Sita', invited: 2, phone: '+9779841000011', email: null, tags: [] },
        { id: '2', name: 'Anil', invited: 2, phone: null, email: 'anil@example.com', tags: [] },
      ],
    );

    expect(kept).toEqual(new Set(['a', 'b']));
  });
});
