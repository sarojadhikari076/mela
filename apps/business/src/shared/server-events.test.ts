import { describe, expect, it } from '@jest/globals';

import { readServerEvents } from './server-events';

describe('reading the live stream (doc 08, "Live updates")', () => {
  it('reads whole messages and keeps the rest for the next chunk', () => {
    const { events, rest } = readServerEvents(
      'retry: 3000\nevent: ready\ndata: {}\n\n: ping\n\nevent: signal\ndata: [{"topic":"orders"}]\n\nevent: sig',
    );

    expect(events).toEqual([
      { event: 'ready', data: '{}' },
      { event: 'signal', data: '[{"topic":"orders"}]' },
    ]);
    expect(rest).toBe('event: sig');
  });

  it('joins a message’s data lines, and reads Windows line ends', () => {
    expect(readServerEvents('data: one\r\ndata: two\r\n\r\n').events).toEqual([
      { event: 'message', data: 'one\ntwo' },
    ]);
  });
});
