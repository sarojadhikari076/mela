import { describe, expect, it } from 'vitest';

import { zoneOptions } from './time-zone-options';

describe('the timezone choices', () => {
  it('put the organisation’s zone first', () => {
    expect(zoneOptions('Europe/London', 'Asia/Kathmandu')[0]?.id).toBe('Asia/Kathmandu');
  });

  it('offer Kathmandu by its canonical id and a friendly label', () => {
    const kathmandu = zoneOptions('Asia/Kathmandu').find(({ id }) => id === 'Asia/Kathmandu');

    expect(kathmandu?.name).toBe('Kathmandu (GMT+5:45)');
  });

  it('select an alias stored before the fix under its canonical id', () => {
    const ids = zoneOptions('Asia/Katmandu').map(({ id }) => id);

    expect(ids).toContain('Asia/Kathmandu');
    expect(ids).not.toContain('Asia/Katmandu');
  });

  it('keep a stored zone that is not on the list, each zone once', () => {
    const ids = zoneOptions('America/Boise', 'America/Boise').map(({ id }) => id);

    expect(ids.filter((id) => id === 'America/Boise')).toHaveLength(1);
  });
});
