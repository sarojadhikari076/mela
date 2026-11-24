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
        id: id(name === 'LIVE10' ? 41 : 42),
        code: name,
        state,
        discountType: 'PERCENT',
        value: 1000,
        currency: 'GBP',
        maxUses: null,
        used: 3,
      }) as unknown as PromoCodeView;
    const edit = jest.fn();
    const remove = jest.fn();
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
      total: { total: 2 },
      actionsOf: (each) => ({
        menu: [
          { label: 'Edit code', icon: 'edit', onPress: edit },
          ...(each.code === 'HOLD10'
            ? [
                {
                  label: 'Delete code',
                  icon: 'delete' as const,
                  isDestructive: true,
                  onPress: remove,
                },
              ]
            : []),
        ],
        swipes: [{ label: 'Edit', icon: 'edit', onPress: edit }],
      }),
    };

    await renderScreen(<PromotionsScreen {...props} />);

    expect(screen.getByText('2 promo codes')).toBeOnTheScreen();
    const hold = screen.getByRole('button', { name: /HOLD10/ });
    const live = screen.getByRole('button', { name: /LIVE10/ });
    const names = (row: typeof hold) =>
      (row.props.accessibilityActions as { name: string }[]).map(({ name }) => name);

    expect(names(live)).toEqual(['Edit code']);
    expect(names(hold)).toEqual(['Edit code', 'Delete code']);
    await fireEvent(hold, 'accessibilityAction', { nativeEvent: { actionName: 'Delete code' } });
    expect(remove).toHaveBeenCalled();
    expect(screen.getByText(/^Paused · /)).toBeOnTheScreen();
    expect(screen.queryByText(/^Active · /)).toBeNull();
  });
});
