import { zodResolver } from '@hookform/resolvers/zod';
import {
  BOX_OFFICE_MAX_QUANTITY,
  boxOfficeTotal,
  createRequestKeys,
  DOOR_PAYMENTS,
  languageOf,
  type BoxOfficeEvent,
  type BoxOfficeSaleInputValues,
  type BoxOfficeTicket,
  type DoorPayment,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { randomUUID } from 'expo-crypto';
import { selectionAsync } from 'expo-haptics';
import { Button, Card, cn, PressableFeedback } from 'heroui-native';
import { useMemo, useState, type ReactNode } from 'react';
import { useController, useForm, useWatch, type Control } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';
import { Stepper } from '../../shared/stepper';

import { BuyerFields } from './buyer-fields';
import { saleFormSchema, type SaleValues } from './sale-values';

type TicketLineProps = {
  ticket: BoxOfficeTicket;
  quantity: number;
  onChange: (quantity: number) => void;
};

/**
 * One ticket's row (decision 1015): its name, its all-in price and what is left to sell under it,
 * and at its end the buttons a busy counter can't miss.
 */
function TicketLine({ ticket, quantity, onChange }: TicketLineProps) {
  const t = useTranslations('boxOffice');
  const count = ticket.available;

  return (
    <ListRow
      subtitle={`${ticket.price.amountMinor === 0 ? t('free') : formatMoney(ticket.price)} · ${
        ticket.isAllocated ? t('leftForYou', { count }) : t('left', { count })
      }`}
      subtitleTone={count === 0 ? 'danger' : count <= 10 ? 'warning' : 'muted'}
      title={ticket.name}
      trailing={
        <Stepper
          fewerLabel={t('fewer', { name: ticket.name })}
          max={Math.min(count, BOX_OFFICE_MAX_QUANTITY)}
          min={0}
          moreLabel={t('more', { name: ticket.name })}
          onChange={onChange}
          size="line"
          value={quantity}
        />
      }
    />
  );
}

/** Each way to pay, by the mark iOS and Android give it. */
const PAYMENT_ICONS = { CASH: 'cash', QR: 'qr', CARD: 'card' } as const satisfies Record<
  DoorPayment,
  IconName
>;

type PaymentChoiceProps = { control: Control<SaleValues> };

/**
 * How it was paid, as three cards side by side a thumb taps once, each with its mark: the one
 * chosen in the accent, a tick of the phone as it moves (decision 1015).
 */
function PaymentChoice({ control }: PaymentChoiceProps) {
  const t = useTranslations('boxOffice');
  const {
    field: { value, onChange },
  } = useController({ control, name: 'payment' });

  return (
    <View
      accessibilityLabel={t('paidBy')}
      accessibilityRole="radiogroup"
      className="flex-row gap-3"
    >
      {DOOR_PAYMENTS.map((method) => {
        const isChosen = method === value;

        return (
          <PressableFeedback
            accessibilityRole="radio"
            accessibilityState={{ checked: isChosen }}
            animation={{ scale: { value: 0.96 } }}
            className={cn(
              'flex-1 items-center gap-2 rounded-2xl border-2 px-2 py-3.5',
              isChosen ? 'border-accent bg-accent-soft' : 'border-transparent bg-surface',
            )}
            key={method}
            onPress={() => {
              if (!isChosen) {
                void selectionAsync();
                onChange(method);
              }
            }}
            style={{ borderCurve: 'continuous' }}
          >
            <Icon
              name={PAYMENT_ICONS[method]}
              size={24}
              tone={isChosen ? 'accent-soft-foreground' : 'muted'}
            />
            <Text
              className={cn(
                'text-center text-sm font-medium',
                isChosen ? 'text-accent-soft-foreground' : 'text-foreground',
              )}
            >
              {t(`payment.${method}`)}
            </Text>
          </PressableFeedback>
        );
      })}
    </View>
  );
}

type SummaryProps = {
  amount: string;
  tickets: number;
  isOnline: boolean;
  problem: string | null;
  children: ReactNode;
};

/**
 * Under the thumb, clear of the list: the total large in tabular figures on a card that stays put
 * as the list scrolls, the button that says what to take, and nothing sold without signal.
 */
function Summary({ amount, tickets, isOnline, problem, children }: SummaryProps) {
  const t = useTranslations();

  return (
    <View className="gap-3 bg-background px-5 pb-2 pt-3">
      {!isOnline && <Notice status="warning" title={t('boxOffice.offline')} />}
      {problem !== null && <Notice status="danger" title={problem} />}
      <Card className="gap-4 p-4">
        <View className="flex-row items-end justify-between gap-3">
          <View className="shrink gap-0.5">
            <Text className="text-sm font-medium text-muted">{t('boxOffice.total')}</Text>
            <Text
              adjustsFontSizeToFit
              className={cn(
                'text-4xl font-bold tabular-nums',
                tickets === 0 ? 'text-muted' : 'text-foreground',
              )}
              numberOfLines={1}
            >
              {amount}
            </Text>
          </View>
          {tickets > 0 && (
            <Text className="pb-1.5 text-sm text-muted tabular-nums">
              {t('boxOffice.ticketCount', { count: tickets })}
            </Text>
          )}
        </View>
        {children}
      </Card>
    </View>
  );
}

export type SaleFormProps = {
  event: BoxOfficeEvent;
  /** A sale needs a connection: capacity is the server's to decide. */
  isOnline: boolean;
  /** Null once it's sold, else why not, in the seller's words. */
  onSell: (sale: BoxOfficeSaleInputValues) => Promise<string | null>;
  /** Under the form: the seller's takings. */
  children?: ReactNode;
  /** Makes this sale's key; a test passes its own. */
  makeKey?: () => string;
};

/**
 * A sale at the box office (doc 07; decisions 456 to 458): tickets at the price online buyers
 * pay, how it was paid, and optionally who bought, for the tickets to be emailed or texted. The
 * key follows the cart and how it was paid (decision 1057): the same sale sent again, after a
 * retried tap or a sale that reached Mela before the phone lost its signal, keeps its key and sells
 * once, and an edited cart gets a new one, so it is never answered with the first receipt. Who the
 * buyer is stays out of it, as it does for the API: changing a name must not sell twice. The button
 * says what to take: a cash sale reads the amount off it (decision 797).
 */
export function SaleForm({
  event,
  isOnline,
  onSell,
  children,
  makeKey = randomUUID,
}: SaleFormProps) {
  const t = useTranslations('boxOffice');
  const language = languageOf(useLocale());
  const schema = useMemo(() => saleFormSchema(t), [t]);
  const [keyFor] = useState(() => createRequestKeys(makeKey));
  const [quantities, setQuantities] = useState<Readonly<Record<string, number>>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      payment: 'CASH',
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      phoneCountry: event.homeCountry ?? event.smsCountries[0] ?? 'NP',
    } satisfies SaleValues,
  });
  const [payment, phone, phoneCountry] = useWatch({
    control,
    name: ['payment', 'phone', 'phoneCountry'],
  });
  const lines = event.tickets
    .map(({ ticketTypeId }) => ({ ticketTypeId, quantity: quantities[ticketTypeId] ?? 0 }))
    .filter(({ quantity }) => quantity > 0);
  const total = boxOfficeTotal(event, quantities, { phone, phoneCountry });
  const submit = handleSubmit(async ({ payment: paidBy, ...buyer }) => {
    setProblem(null);

    setProblem(
      await onSell({
        key: keyFor({ lines, payment: paidBy }),
        lines,
        payment: paidBy,
        buyer,
        language,
      }),
    );
  });
  const amount = formatMoney(total.total);

  return (
    <View className="flex-1">
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="gap-5 px-5 pb-8 pt-4"
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <Section title={t('heading')}>
          <ListCard>
            {event.tickets.map((ticket) => (
              <TicketLine
                key={ticket.ticketTypeId}
                onChange={(quantity) => {
                  setQuantities((now) => ({ ...now, [ticket.ticketTypeId]: quantity }));
                }}
                quantity={quantities[ticket.ticketTypeId] ?? 0}
                ticket={ticket}
              />
            ))}
          </ListCard>
        </Section>
        <Section title={t('paidBy')}>
          <PaymentChoice control={control} />
        </Section>
        <BuyerFields
          control={control}
          smsCountries={event.smsCountries}
          smsFee={total.ticketsMinor > 0 ? formatMoney(total.smsFee) : null}
        />
        {children}
      </ScrollView>
      <Summary
        amount={amount}
        isOnline={isOnline}
        problem={problem}
        tickets={lines.reduce((sum, { quantity }) => sum + quantity, 0)}
      >
        <Button
          isDisabled={lines.length === 0 || !isOnline || formState.isSubmitting}
          onPress={() => {
            void submit();
          }}
          size="lg"
        >
          {formState.isSubmitting
            ? t('selling')
            : lines.length === 0
              ? t('chooseTickets')
              : t(payment === 'CASH' ? 'takeCash' : 'complete', { total: amount })}
        </Button>
      </Summary>
    </View>
  );
}
