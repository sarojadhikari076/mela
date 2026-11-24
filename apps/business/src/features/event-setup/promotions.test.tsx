import { describe, expect, it, jest } from '@jest/globals';
import type { PromoCodeView, TicketTypeView } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { PromoCodeForm } from './promo-code-form';
import { PromotionsScreen, type PromotionsScreenProps } from './promotions-screen';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;

const PASS = { id: id(11), name: 'Weekend Pass' } as TicketTypeView;

const PROMO_PROPS = { currency: 'GBP' as const, timeZone: 'Europe/London', tickets: [PASS] };

describe('promo codes in Mela Business (decision 1080)', () => {
  it('says every ticket until some are chosen, in a picker rather than a list (decision 1080)', async () => {
    await renderScreen(
      <PromoCodeForm {...PROMO_PROPS} code={undefined} onSave={() => Promise.resolve(null)} />,
    );

    expect(screen.getByLabelText('Applies to, Every ticket')).toBeOnTheScreen();
    expect(screen.queryByText(PASS.name)).toBeNull();

    await fireEvent.press(screen.getByLabelText('Applies to, Every ticket'));
    await fireEvent.press(await screen.findByText(PASS.name));
    await fireEvent.press(screen.getByText('Done'));

    expect(screen.getByLabelText(`Applies to, ${PASS.name}`)).toBeOnTheScreen();
  });

  it('leads a code’s line with how it stands unless it is active, and no chip', async () => {
    const code = (state: string, name: string) =>
      ({
        id: id(41),
        code: name,
        state,
        discountType: 'PERCENT',
        value: 1000,
        currency: 'GBP',
        maxUses: null,
        used: 3,
      }) as unknown as PromoCodeView;
    const props: PromotionsScreenProps = {
      search: '',
      onSearch: jest.fn(),
      state: null,
      onState: jest.fn(),
      codes: [code('ACTIVE', 'LIVE10'), code('PAUSED', 'HOLD10')],
      failed: false,
      onRetry: jest.fn(),
      hasMore: false,
      onMore: jest.fn(),
      isRefreshing: false,
      onRefresh: jest.fn(),
      onAdd: jest.fn(),
      onOpen: jest.fn(),
    };

    await renderScreen(<PromotionsScreen {...props} />);

    expect(screen.getByText(/^Paused · /)).toBeOnTheScreen();
    expect(screen.queryByText(/^Active · /)).toBeNull();
  });
});
