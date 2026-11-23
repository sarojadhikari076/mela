import {
  addOnLimit,
  quantityOf,
  type Answer,
  type Basket,
  type BasketSummary,
  type MissingAnswer,
} from '@mela/buyer-core';
import type { PublicAvailability, PublicTicket } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ErrorState } from '@mela/native/ui/empty-state';
import { Notice } from '@mela/native/ui/form-field';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { Button, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { ItemOptions } from './item-options';
import { TicketRow } from './ticket-row';

type TicketWithOptionsProps = {
  ticket: PublicTicket;
  basket: Basket;
  limit: number;
  timeZone: string;
  missing: MissingAnswer | null;
  onChange: (ticket: PublicTicket, direction: 1 | -1, limit: number) => void;
  onAnswer: (ticket: PublicTicket, index: number, optionId: string, answer: Answer) => void;
};

/** A ticket's row and, once some are in the basket, what's asked of each of them. */
function TicketWithOptions({
  ticket,
  basket,
  limit,
  timeZone,
  missing,
  onChange,
  onAnswer,
}: TicketWithOptionsProps) {
  const items = basket[ticket.id] ?? [];

  return (
    <View className="gap-3 pb-2">
      <TicketRow
        limit={limit}
        onChange={(direction) => {
          onChange(ticket, direction, limit);
        }}
        quantity={quantityOf(basket, ticket.id)}
        ticket={ticket}
        timeZone={timeZone}
      />
      {ticket.options.length > 0 &&
        items.map((item, index) => (
          <ItemOptions
            item={item}
            // Items are positions in the basket: the third stays the third as the others change.
            key={index}
            missingOptionId={
              missing?.ticket.id === ticket.id && missing.index === index ? missing.option.id : null
            }
            onAnswer={(optionId, answer) => {
              onAnswer(ticket, index, optionId, answer);
            }}
            position={items.length > 1 ? index + 1 : null}
            ticket={ticket}
          />
        ))}
    </View>
  );
}

type TicketListProps = {
  availability: PublicAvailability;
  basket: Basket;
  missing: MissingAnswer | null;
  timeZone: string;
  onChange: (ticket: PublicTicket, direction: 1 | -1, limit: number) => void;
  onAnswer: (ticket: PublicTicket, index: number, optionId: string, answer: Answer) => void;
};

/** Each category's tickets, then the add-ons the basket's tickets allow. */
function TicketList({ availability, basket, ...row }: TicketListProps) {
  const t = useTranslations('picker');
  const tickets = availability.categories.flatMap((category) => category.tickets);
  const addOns = availability.addOns.filter((addOn) => addOnLimit(addOn, basket, tickets) > 0);

  return (
    <>
      {availability.categories.map((category) => (
        <View className="gap-1" key={category.id}>
          {availability.categories.length > 1 && <Heading title={category.name} />}
          {category.tickets.map((ticket, index) => (
            <Fragment key={ticket.id}>
              {index > 0 && <Separator />}
              <TicketWithOptions
                basket={basket}
                limit={ticket.maxPerOrder}
                ticket={ticket}
                {...row}
              />
            </Fragment>
          ))}
        </View>
      ))}
      {addOns.length > 0 && (
        <View className="gap-1">
          <Heading title={t('addOns')} />
          {addOns.map((addOn) => (
            <TicketWithOptions
              basket={basket}
              key={addOn.id}
              limit={addOnLimit(addOn, basket, tickets)}
              ticket={addOn}
              {...row}
            />
          ))}
        </View>
      )}
    </>
  );
}

type HeadingProps = { title: string };

function Heading({ title }: HeadingProps) {
  return <Text className="text-sm font-semibold uppercase tracking-wide text-muted">{title}</Text>;
}

type FooterProps = {
  summary: BasketSummary;
  problem: string | null;
  isHolding: boolean;
  onContinue: () => void;
};

/** The count, what to expect to pay at the API's all-in prices, and Continue, which holds them. */
function PickerFooter({ summary, problem, isHolding, onContinue }: FooterProps) {
  const t = useTranslations('picker');
  const { bottom } = useSafeAreaInsets();
  const total =
    summary.subtotal.amountMinor === 0
      ? t('free')
      : summary.hasPricedChoice
        ? t('from', { price: formatMoney(summary.subtotal) })
        : formatMoney(summary.subtotal);

  return (
    <View
      className="gap-3 border-t border-separator bg-background px-5 pt-3"
      style={{ paddingBottom: Math.max(bottom, 16) }}
    >
      {problem !== null && <Notice status="danger" title={problem} />}
      <View className="flex-row items-center gap-4">
        <View className="flex-1">
          {summary.count > 0 ? (
            <>
              <Text className="text-lg font-bold text-foreground">{total}</Text>
              <Text className="text-xs text-muted">
                {t('count', { count: summary.count })} · {t('allIn')}
              </Text>
            </>
          ) : (
            <Text className="text-base text-muted">{t('choose')}</Text>
          )}
        </View>
        <Button isDisabled={summary.count === 0 || isHolding} onPress={onContinue} size="lg">
          {isHolding ? t('holding') : t('continue')}
        </Button>
      </View>
    </View>
  );
}

export type PickerScreenProps = Omit<TicketListProps, 'availability'> &
  FooterProps & {
    availability: PublicAvailability | undefined;
    isError: boolean;
    onRetry: () => void;
  };

/**
 * Choosing tickets (doc 23's B4, decision 1039), a sheet over the event: each category's tickets
 * with steppers, add-ons once a ticket that allows them is in, and what each item asks, then the
 * foot. The hold, not this sheet, decides what's left (doc 07).
 */
export function PickerScreen({
  availability,
  isError,
  onRetry,
  summary,
  problem,
  isHolding,
  onContinue,
  ...list
}: PickerScreenProps) {
  const t = useTranslations('picker');
  const words = useTranslations('common');

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerClassName="gap-6 px-5 pb-6 pt-4"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
      >
        {availability === undefined ? (
          isError ? (
            <ErrorState onRetry={onRetry} retry={words('retry')} title={t('loadFailed')} />
          ) : (
            <RowsSkeleton hasLeading={false} rows={3} />
          )
        ) : (
          <TicketList availability={availability} {...list} />
        )}
      </ScrollView>
      <PickerFooter
        isHolding={isHolding}
        onContinue={onContinue}
        problem={problem}
        summary={summary}
      />
    </View>
  );
}
