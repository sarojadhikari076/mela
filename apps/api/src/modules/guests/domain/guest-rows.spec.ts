import { describe, expect, it } from 'vitest';

import { parseCsv } from './csv.js';
import { guestKey, readGuestRows } from './guest-rows.js';

const PASS = { id: '0196f2a0-0000-7000-8000-000000000001', name: 'Weekend Pass' };
const VIP = { id: '0196f2a0-0000-7000-8000-000000000002', name: 'VIP Weekend' };
const TICKETS = [PASS, VIP];

const read = (csv: string, defaultTicketId: string | null = PASS.id, listed = []) =>
  readGuestRows(parseCsv(csv), TICKETS, defaultTicketId, listed);

describe('readGuestRows', () => {
  it('reads the template columns, matching tickets by name in any case', () => {
    const { rows, fileProblem } = read(
      'First name,Last name,Email,Ticket,Quantity,Note\n' +
        'Ada,Lovelace,ADA@example.com,vip weekend,2,Headliner +1\n',
    );

    expect(fileProblem).toBeNull();
    expect(rows).toEqual([
      {
        line: 2,
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
        ticketName: 'VIP Weekend',
        ticketTypeId: VIP.id,
        quantity: 2,
        note: 'Headliner +1',
        status: 'READY',
        problems: [],
      },
    ]);
  });

  it('accepts a single Name column and loose headers, and defaults the ticket and quantity', () => {
    const { rows } = read('Guest name;E-mail address\nGrace Brewster Hopper;\n');

    expect(rows[0]).toMatchObject({
      firstName: 'Grace',
      lastName: 'Brewster Hopper',
      email: '',
      ticketTypeId: PASS.id,
      quantity: 1,
      status: 'READY',
    });
  });

  it('explains every problem on a row', () => {
    const { rows } = read('First name,Email,Ticket,Quantity\n,not-an-email,Backstage,11\n', null);

    expect(rows[0]?.status).toBe('ERROR');
    expect(rows[0]?.problems).toEqual([
      'Enter the first name',
      'Enter a valid email address',
      'Quantity must be a whole number from 1 to 10',
      'No ticket called "Backstage". Use one of: Weekend Pass, VIP Weekend',
    ]);
  });

  it('asks for a ticket when a row has none and no default was chosen', () => {
    expect(read('First name\nAda\n', null).rows[0]?.problems).toEqual([
      'Choose a ticket for rows that leave Ticket empty',
    ]);
  });

  it('refuses cells that a spreadsheet would run as a formula', () => {
    const { rows } = read('First name,Note\n=HYPERLINK("x"),@SUM(A1)\n');

    expect(rows[0]?.problems).toEqual([
      "The first name can't start with = or @",
      "The note can't start with = or @",
    ]);
  });

  it('takes back the apostrophe our own downloads add', () => {
    expect(read("First name,Note\nAda,'+1 from the band\n").rows[0]).toMatchObject({
      status: 'READY',
      note: '+1 from the band',
    });
    expect(read("First name,Note\nAda,'=SUM(A1)\n").rows[0]?.status).toBe('ERROR');
    expect(read("First name,Note\nAda,'Plus one\n").rows[0]).toMatchObject({
      status: 'READY',
      note: "'Plus one",
    });
  });

  it('marks people already listed, and repeats within the file, as duplicates', () => {
    const { rows } = readGuestRows(
      parseCsv(
        'First name,Last name,Email\n' +
          'Ada,Lovelace,ada@example.com\n' +
          'Alan,Turing,\n' +
          'A.,Lovelace,Ada@Example.com\n' +
          'alan,  turing,\n',
      ),
      TICKETS,
      PASS.id,
      [{ firstName: 'Ada', lastName: 'L', email: 'ada@example.com' }],
    );

    expect(rows.map(({ status, problems }) => [status, problems])).toEqual([
      ['DUPLICATE', ['Already on the guest list']],
      ['READY', []],
      ['DUPLICATE', ['Already on the guest list']],
      ['DUPLICATE', ['Also on line 3']],
    ]);
  });

  it('skips blank lines and keeps each row’s line in the file', () => {
    expect(read('First name\n\nAda\n,\nAlan\n').rows.map(({ line }) => line)).toEqual([3, 5]);
  });

  it('refuses a file without a name column, or without guests', () => {
    expect(read('Email\nada@example.com').fileProblem).toMatch(/First name or Name column/);
    expect(read('First name\n').fileProblem).toBe('The file has a header and no guests');
    expect(read('').fileProblem).toBe('The file is empty');
  });

  it('refuses more rows than one upload takes', () => {
    const csv = `First name\n${'Ada\n'.repeat(2_001)}`;

    expect(read(csv).fileProblem).toBe('Upload up to 2,000 guests at a time');
  });
});

describe('guestKey', () => {
  it('prefers the email, and otherwise uses the whole name', () => {
    expect(guestKey({ firstName: 'Ada', lastName: 'L', email: ' ADA@x.com ' })).toBe(
      'email:ada@x.com',
    );
    expect(guestKey({ firstName: 'Ada ', lastName: ' Lovelace', email: '' })).toBe(
      'name:ada lovelace',
    );
  });
});
