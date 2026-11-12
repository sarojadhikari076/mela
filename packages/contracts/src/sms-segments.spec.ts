import { describe, expect, it } from 'vitest';

import { smsSegments } from './sms-segments.js';

describe('smsSegments', () => {
  it('fits 160 plain characters in one SMS and splits longer text into 153s', () => {
    expect(smsSegments('a'.repeat(160))).toBe(1);
    expect(smsSegments('a'.repeat(161))).toBe(2);
    expect(smsSegments('a'.repeat(306))).toBe(2);
    expect(smsSegments('a'.repeat(307))).toBe(3);
  });

  it('counts the escaped GSM characters twice', () => {
    expect(smsSegments(`${'a'.repeat(158)}€`)).toBe(1);
    expect(smsSegments(`${'a'.repeat(159)}€`)).toBe(2);
    expect(smsSegments('{}[]~^|\\'.repeat(10))).toBe(1);
    expect(smsSegments('{}[]~^|\\'.repeat(11))).toBe(2);
  });

  it('fits 70 Devanagari characters in one SMS and splits longer text into 67s', () => {
    expect(smsSegments('क'.repeat(70))).toBe(1);
    expect(smsSegments('क'.repeat(71))).toBe(2);
    expect(smsSegments('क'.repeat(134))).toBe(2);
    expect(smsSegments('क'.repeat(135))).toBe(3);
  });

  it('sends a whole message as Unicode when one character needs it', () => {
    expect(smsSegments(`${'a'.repeat(69)}क`)).toBe(1);
    expect(smsSegments(`${'a'.repeat(70)}क`)).toBe(2);
  });

  it('counts an empty message as nothing sent', () => {
    expect(smsSegments('')).toBe(0);
  });
});
