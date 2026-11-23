import type { PublicTicket } from '@mela/contracts';
import { formatDateTimeIn, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ClampedText } from '@mela/native/ui/clamped-text';
import { Stepper } from '@mela/native/ui/stepper';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type TicketRowProps = {
  ticket: PublicTicket;
  quantity: number;
  /** How many this basket may hold: the ticket's own most, or what its parents allow. */
  limit: number;
  timeZone: string;
  onChange: (direction: 1 | -1) => void;
};

/** A ticket's all-in price as the picker writes it: free, from a donation's least, or its price. */
function usePriceText(): (ticket: PublicTicket) => string {
  const t = useTranslations('picker');

  return ({ price, isMinimum }) => {
    if (price.amountMinor === 0) {
      return t('free');
    }

    return isMinimum ? t('from', { price: formatMoney(price) }) : formatMoney(price);
  };
}

/** What limits a ticket, in a line under it: an age, a least number, or when it goes on sale. */
function useNotes(timeZone: string): (ticket: PublicTicket) => string {
  const t = useTranslations('picker');
  const language = useLocale() === 'ne' ? 'ne' : 'en';

  return ({ minimumAge, minPerOrder, state, salesStartsAt }) =>
    [
      minimumAge === null ? null : t('age', { age: minimumAge }),
      minPerOrder > 1 ? t('atLeast', { count: minPerOrder }) : null,
      state === 'NOT_YET' && salesStartsAt !== null
        ? t('onSaleAt', { when: formatDateTimeIn(salesStartsAt, { timeZone, language }) })
        : null,
    ]
      .filter((note): note is string => note !== null)
      .join(' · ');
}

/**
 * One ticket as the picker lists it (decision 1039): its name and what it is, its all-in price,
 * what limits it, and the stepper while it's on sale, or why it isn't (sold out, not yet, paused).
 */
export function TicketRow({ ticket, quantity, limit, timeZone, onChange }: TicketRowProps) {
  const state = useTranslations('event');
  const words = useTranslations('event');
  const picker = useTranslations('picker');
  const price = usePriceText()(ticket);
  const notes = useNotes(timeZone)(ticket);
  const isOnSale = ticket.state === 'ON_SALE';
  const tone = isOnSale ? 'text-foreground' : 'text-muted';

  // Name and price beside the control; the description under both, the whole width, so it never
  // wraps into the stepper's narrow column.
  return (
    <View className="gap-1.5 py-3">
      <View className="flex-row items-center gap-4">
        <View className="flex-1 gap-0.5">
          <Text className={`text-base font-semibold ${tone}`}>{ticket.name}</Text>
          <Text className={`text-base font-semibold ${tone}`}>{price}</Text>
        </View>
        {isOnSale ? (
          <Stepper
            canDecrease={quantity > 0}
            canIncrease={quantity < limit}
            decreaseLabel={picker('remove', { name: ticket.name })}
            increaseLabel={picker('add', { name: ticket.name })}
            label={ticket.name}
            onChange={onChange}
            value={quantity}
          />
        ) : (
          <View className="rounded-full bg-default px-3 py-1.5">
            <Text className="text-xs font-semibold text-muted">
              {state(`state.${ticket.state}`)}
            </Text>
          </View>
        )}
      </View>
      {ticket.description !== '' && (
        <ClampedText
          className="text-sm text-muted"
          less={words('less')}
          lines={2}
          more={words('more')}
        >
          {ticket.description}
        </ClampedText>
      )}
      {notes !== '' && <Text className="text-xs text-muted">{notes}</Text>}
    </View>
  );
}
