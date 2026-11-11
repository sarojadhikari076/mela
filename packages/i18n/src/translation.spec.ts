import { describe, expect, it } from 'vitest';

import { translationProblems } from './translation.js';

const source = {
  order: {
    heading: 'You’re going, {name}!',
    tickets:
      '{count, plural, =0 {No tickets} one {Your ticket} other {Your {count, number, count} tickets}}',
    change: 'Use <link>Find my tickets</link> with this address.',
  },
  startsIn: '{when, select, today {today} tomorrow {tomorrow} other {on {date}}}',
};

describe('a translation', () => {
  it('is whole when it has every key, each with the same values and tags', () => {
    expect(
      translationProblems(source, {
        order: {
          heading: '{name}, तपाईं जाँदै हुनुहुन्छ!',
          // Branch words are the translation's own, and it may drop the `one` branch.
          tickets: '{count, plural, =0 {टिकट छैन} other {तपाईंका {count, number, count} टिकट}}',
          change: 'यही ठेगानासँग <link>मेरा टिकट खोज्नुहोस्</link> प्रयोग गर्नुहोस्।',
        },
        startsIn: '{when, select, today {आज} tomorrow {भोलि} other {{date} मा}}',
      }),
    ).toEqual([]);
  });

  it('names each key that is missing, extra or empty', () => {
    expect(
      translationProblems(source, {
        order: { heading: ' ', tickets: source.order.tickets },
        startsIn: source.startsIn,
        extra: 'नयाँ',
      }),
    ).toEqual(['extra is not in the source', 'order.heading is empty', 'order.change is missing']);
  });

  it('names a dropped value and a dropped tag', () => {
    expect(
      translationProblems(source, {
        order: {
          heading: 'तपाईं जाँदै हुनुहुन्छ!',
          tickets: source.order.tickets,
          change: 'मेरा टिकट खोज्नुहोस्',
        },
        startsIn: source.startsIn,
      }),
    ).toEqual([
      'order.heading takes values [] where the source takes [name]',
      'order.change takes tags [] where the source takes [link]',
    ]);
  });
});
