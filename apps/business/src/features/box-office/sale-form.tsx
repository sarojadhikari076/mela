import { zodResolver } from '@hookform/resolvers/zod';
import {
  BOX_OFFICE_MAX_QUANTITY,
  boxOfficeTotal,
  DOOR_PAYMENTS,
  languageOf,
  type BoxOfficeEvent,
  type BoxOfficeSaleInputValues,
  type BoxOfficeTicket,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { randomUUID } from 'expo-crypto';
import { Button, Surface } from 'heroui-native';
import { useMemo, useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { ChoiceField, Notice } from '../../shared/form-parts';
import { Stepper } from '../../shared/stepper';

import { BuyerFields } from './buyer-fields';
import { saleFormSchema, type SaleValues } from './sale-values';

type TicketLineProps = {
  ticket: BoxOfficeTicket;
  quantity: number;
  onChange: (quantity: number) => void;
};

/** One ticket's line: its all-in price, what is left to sell, and buttons for a busy counter. */
function TicketLine({ ticket, quantity, onChange }: TicketLineProps) {
  const t = useTranslations('boxOffice');
  const count = ticket.available;

  return (
    <Surface className="flex-row items-center gap-3">
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-foreground">{ticket.name}</Text>
        <Text className="text-sm text-foreground tabular-nums">{formatMoney(ticket.price)}</Text>
        <Text className="text-sm text-muted">
          {ticket.isAllocated ? t('leftForYou', { count }) : t('left', { count })}
        </Text>
      </View>
      <Stepper
        fewerLabel={t('fewer', { name: ticket.name })}
        max={Math.min(count, BOX_OFFICE_MAX_QUANTITY)}
        min={0}
        moreLabel={t('more', { name: ticket.name })}
        onChange={onChange}
        size="line"
        value={quantity}
      />
    </Surface>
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
 * key is made once, as the form opens, so a retried tap, or a sale that reached Mela before the
 * phone lost its signal, sells once. The button says what to take: a cash sale reads the amount
 * off it (decision 797).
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
  const [key] = useState(makeKey);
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
    setProblem(await onSell({ key, lines, payment: paidBy, buyer, language }));
  });
  const amount = formatMoney(total.total);

  return (
    <View className="flex-1">
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="gap-5 p-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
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
        <ChoiceField
          control={control}
          label={t('paidBy')}
          name="payment"
          options={DOOR_PAYMENTS.map((value) => ({ value, label: t(`payment.${value}`) }))}
        />
        <BuyerFields
          control={control}
          smsCountries={event.smsCountries}
          smsFee={total.ticketsMinor > 0 ? formatMoney(total.smsFee) : null}
        />
        {children}
      </ScrollView>
      {/* Under the thumb, clear of the list: what to take, and nothing sold without signal. */}
      <View className="gap-3 border-t border-separator bg-background px-6 pt-3 pb-2">
        {!isOnline && <Notice status="warning" title={t('offline')} />}
        {problem !== null && <Notice status="danger" title={problem} />}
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
      </View>
    </View>
  );
}
