import { describe, expect, it } from 'vitest';

import { admitsTicketType, chooseGate, gatesFor, usableGates } from './gate-rules.js';

const main = { id: 'main', name: 'Main gate', ticketTypeIds: [] };
const vip = { id: 'vip', name: 'VIP entrance', ticketTypeIds: ['vip-pass'] };
const gates = [main, vip];

describe('gate rules', () => {
  it('needs no gate when an event has none, and refuses one that is named', () => {
    expect(chooseGate([], undefined, null)).toEqual({ kind: 'none' });
    expect(chooseGate([], 'main', null)).toEqual({ kind: 'unknown' });
  });

  it('needs a gate once an event has them', () => {
    expect(chooseGate(gates, undefined, null)).toEqual({ kind: 'required' });
    expect(chooseGate(gates, 'nope', null)).toEqual({ kind: 'unknown' });
    expect(chooseGate(gates, 'vip', null)).toEqual({ kind: 'gate', gate: vip });
  });

  it('keeps door staff to their own gates, and lets an empty list use any', () => {
    expect(chooseGate(gates, 'vip', ['main'])).toEqual({ kind: 'not-allowed' });
    expect(chooseGate(gates, 'main', ['main'])).toEqual({ kind: 'gate', gate: main });
    expect(chooseGate(gates, 'vip', [])).toEqual({ kind: 'gate', gate: vip });
    expect(usableGates(gates, ['vip'])).toEqual([vip]);
    expect(usableGates(gates, [])).toEqual(gates);
  });

  it('lets a gate with no tickets listed take every ticket', () => {
    expect(admitsTicketType(main, 'weekend')).toBe(true);
    expect(admitsTicketType(vip, 'weekend')).toBe(false);
    expect(gatesFor(gates, 'weekend')).toEqual(['Main gate']);
    expect(gatesFor(gates, 'vip-pass')).toEqual(['Main gate', 'VIP entrance']);
  });
});
