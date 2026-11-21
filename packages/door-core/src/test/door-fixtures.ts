import type { Manifest } from '@mela/contracts';

import { applyManifest, type DoorState } from '../door-state.js';

/* One festival's list as a phone holds it, for the door's offline rules. */
export const NOW = '2030-07-02T18:00:00.000Z';
export const ticket = (id: string, change: object = {}) => ({
  id,
  ticketTypeId: 'weekend',
  ticketName: 'Weekend Pass',
  holderName: 'Ada Byron',
  buyerName: 'Ada Byron',
  manualCode: `CODE${id}`,
  orderCode: 'ML-ABC123',
  choices: [],
  status: 'VALID',
  admits: 1,
  ...change,
});

export function manifest(change: Partial<Manifest> = {}): Manifest {
  return {
    event: {
      id: 'event',
      name: 'Riverside',
      status: 'PUBLISHED',
      startsAt: '2030-07-02T15:00:00.000Z',
      endsAt: '2030-07-04T22:00:00.000Z',
      timezone: 'Asia/Kathmandu',
      venueName: 'Park',
      city: 'Bristol',
      gates: [],
    },
    cursor: NOW,
    isFull: true,
    validUntil: '2030-07-05T22:00:00.000Z',
    keys: [{ keyId: 'k1', publicKey: 'key' }],
    gates: [
      { id: 'main', name: 'Main gate', ticketTypeIds: [], isArchived: false },
      { id: 'vip', name: 'VIP', ticketTypeIds: ['vip'], isArchived: false },
    ],
    entryWindows: [],
    tickets: [ticket('1'), ticket('2'), ticket('3', { status: 'VOID' })],
    admissions: [],
    ...change,
  };
}

export const scanOf = (ticketId: string | null, gateId: string | null = 'main') => ({
  clientId: `client-${ticketId ?? 'none'}`,
  ticketId,
  gateId,
  method: 'QR' as const,
  scannedAt: NOW,
  byName: 'Dee Door',
});

export const fresh = (): DoorState => applyManifest(null, manifest(), NOW);
