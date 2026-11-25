import { describe, expect, it, jest } from '@jest/globals';
import { writeEntry, type TableBook } from '@mela/buyer-core';
import { screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { TableScreen, type TableScreenProps } from './table-screen';

const NOW = new Date('2026-11-30T14:00:00Z');

const book: TableBook = writeEntry(
  {
    bookingId: 'b1',
    writer: '9779851000014',
    function: {
      familyName: 'Shrestha family',
      venueName: 'Utsav Party Palace',
      date: '2026-11-30',
      occasion: 'WEDDING',
    },
    reachedAt: NOW.toISOString(),
    entries: [],
  },
  { giver: 'Karki family', method: 'CASH', amountMinor: 500_100, note: null },
  'k1',
  NOW,
);

function show(props: Partial<TableScreenProps>) {
  return renderScreen(
    <TableScreen
      book={book}
      onChange={jest.fn(() => Promise.resolve())}
      onOpenEntry={jest.fn()}
      onProve={jest.fn()}
      onSignOut={jest.fn()}
      onWrite={jest.fn(() => Promise.resolve())}
      opening={{ state: 'ready' }}
      sending={{ state: 'idle' }}
      waiting={0}
      {...props}
    />,
  );
}

describe('the gift table (doc 22’s P2d) in Mela', () => {
  it('says the gifts are kept on the phone while there’s no signal', async () => {
    await show({ sending: { state: 'offline' }, waiting: 1 });

    expect(
      screen.getByText('No signal. 1 gift is kept on this phone and goes when signal returns.'),
    ).toBeTruthy();
    expect(screen.getByText('Karki family')).toBeTruthy();
  });

  it('says every gift is with Mela once they’re sent', async () => {
    await show({});

    expect(screen.getByText('Every gift written here is with Mela.')).toBeTruthy();
  });

  it('keeps another account out while the gifts it wrote wait to be sent (1127)', async () => {
    await show({ opening: { state: 'otherWriter', waiting: 3 }, book: null });

    expect(screen.getByText('3 gifts written here by another account are waiting')).toBeTruthy();
  });
});
