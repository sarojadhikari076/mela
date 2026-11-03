import { describe, expect, it } from 'vitest';

import { parseCsv } from './csv.js';

describe('parseCsv', () => {
  it('reads plain rows with either line ending', () => {
    expect(parseCsv('a,b\r\nc,d\ne,f')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
      ['e', 'f'],
    ]);
  });

  it('keeps commas, quotes and line breaks inside quoted cells', () => {
    expect(parseCsv('name,note\n"Smith, Jo","Said ""hi""\non the phone"\n')).toEqual([
      ['name', 'note'],
      ['Smith, Jo', 'Said "hi"\non the phone'],
    ]);
  });

  it('drops the byte order mark Excel adds', () => {
    expect(parseCsv('\uFEFFFirst name\nAda')).toEqual([['First name'], ['Ada']]);
  });

  it('splits on semicolons when the header has no comma', () => {
    expect(parseCsv('First name;Email\nAda;ada@example.com')).toEqual([
      ['First name', 'Email'],
      ['Ada', 'ada@example.com'],
    ]);
  });

  it('keeps empty cells and a trailing empty one', () => {
    expect(parseCsv('a,,c,\n')).toEqual([['a', '', 'c', '']]);
  });

  it('returns nothing for an empty file', () => {
    expect(parseCsv('')).toEqual([]);
  });
});
