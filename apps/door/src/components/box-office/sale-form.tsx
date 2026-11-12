'use client';

import { CloudSlash } from '@gravity-ui/icons';
import { Button, Label, Paragraph, Radio, RadioGroup, Spinner } from '@heroui/react';
import { attempt, boxOfficeControllerSell } from '@mela/api-client';
import {
  boxOfficeSaleSchema,
  DOOR_PAYMENTS,
  languageOf,
  type BoxOfficeSale,
  type DoorPayment,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { browserApi } from '../../lib/browser-api';
import type { SellableEvent } from '../../lib/use-box-office';

import { BuyerFields, type DoorBuyer } from './buyer-fields';
import { TicketStepper } from './ticket-stepper';

/** Refusals said in the seller's words; anything else keeps the server's own. */
const KNOWN_PROBLEMS = [
  'ALLOCATION_SOLD_OUT',
  'BOX_OFFICE_CLOSED',
  'INSUFFICIENT_CAPACITY',
  'NOT_ALLOCATED',
  'PHONE_NOT_TEXTABLE',
  'SMS_UNAVAILABLE',
] as const;

function problemIn(code: string | null): code is (typeof KNOWN_PROBLEMS)[number] {
  return (KNOWN_PROBLEMS as readonly (string | null)[]).includes(code);
}

const noBuyer = (event: SellableEvent): DoorBuyer => ({
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  phoneCountry: event.homeCountry ?? event.smsCountries[0] ?? 'NP',
});

/** Whether the phone has a connection, which a sale needs: capacity is decided on the server. */
function useIsOnline(): boolean {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const update = () => {
      setIsOnline(navigator.onLine);
    };

    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);

    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return isOnline;
}

export type SaleFormProps = {
  event: SellableEvent;
  onSold: (sale: BoxOfficeSale) => void;
};

/**
 * A sale at the box office (doc 07, decisions 456 to 458): tickets at the price online buyers
 * pay, how it was paid, and optionally who bought. The key is made once per sale and kept until
 * it succeeds, so pressing again after a dropped connection can never sell twice.
 */
export function SaleForm({ event, onSold }: SaleFormProps) {
  const t = useTranslations('sell');
  const language = languageOf(useLocale());
  const isOnline = useIsOnline();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [payment, setPayment] = useState<DoorPayment>('CASH');
  const [buyer, setBuyer] = useState<DoorBuyer>(() => noBuyer(event));
  const [key] = useState(() => crypto.randomUUID());
  const [isSelling, setIsSelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lines = event.tickets
    .map(({ ticketTypeId }) => ({ ticketTypeId, quantity: quantities[ticketTypeId] ?? 0 }))
    .filter(({ quantity }) => quantity > 0);
  const total = saleTotal(event, quantities, buyer);

  async function sell() {
    setIsSelling(true);
    setError(null);

    const result = await attempt(
      () =>
        boxOfficeControllerSell({
          client: browserApi,
          path: { orgId: event.organizationId, eventId: event.id },
          body: { key, lines, payment, buyer, language },
        }),
      t('unreachable'),
    );

    setIsSelling(false);

    if (result.ok) {
      onSold(boxOfficeSaleSchema.parse(result.data));
    } else {
      setError(problemIn(result.code) ? t(`problems.${result.code}`) : result.message);
    }
  }

  return (
    <>
      <ul className="flex flex-col gap-2">
        {event.tickets.map((ticket) => (
          <TicketStepper
            key={ticket.ticketTypeId}
            quantity={quantities[ticket.ticketTypeId] ?? 0}
            ticket={ticket}
            onChange={(quantity) => {
              setQuantities((current) => ({ ...current, [ticket.ticketTypeId]: quantity }));
            }}
          />
        ))}
      </ul>
      <PaymentChoice payment={payment} onChange={setPayment} />
      <BuyerFields
        buyer={buyer}
        smsCountries={event.smsCountries}
        smsFee={total.ticketsMinor > 0 ? formatMoney(total.smsFee) : null}
        onChange={setBuyer}
      />
      {!isOnline && (
        <Paragraph
          size="sm"
          className="flex items-center gap-2 rounded-lg bg-warning-soft p-3 text-warning-soft-foreground"
          role="status"
        >
          <CloudSlash aria-hidden />
          {t('offline')}
        </Paragraph>
      )}
      {error && (
        <Paragraph size="sm" className="text-danger" role="alert">
          {error}
        </Paragraph>
      )}
      <Button
        fullWidth
        isDisabled={lines.length === 0 || !isOnline}
        isPending={isSelling}
        size="lg"
        onPress={() => void sell()}
      >
        {({ isPending }) => (
          <>
            {isPending && <Spinner color="current" size="sm" />}
            {t('complete', { total: formatMoney(total.total) })}
          </>
        )}
      </Button>
    </>
  );
}

type PaymentChoiceProps = { payment: DoorPayment; onChange: (payment: DoorPayment) => void };

function isDoorPayment(value: string): value is DoorPayment {
  return (DOOR_PAYMENTS as readonly string[]).includes(value);
}

function PaymentChoice({ payment, onChange }: PaymentChoiceProps) {
  const t = useTranslations('sell');

  return (
    <RadioGroup
      orientation="horizontal"
      value={payment}
      onChange={(value) => {
        if (isDoorPayment(value)) {
          onChange(value);
        }
      }}
    >
      <Label>{t('paidBy')}</Label>
      {DOOR_PAYMENTS.map((option) => (
        <Radio key={option} value={option}>
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Content>
            <Label>{t(`payment.${option}`)}</Label>
          </Radio.Content>
        </Radio>
      ))}
    </RadioGroup>
  );
}

/**
 * What the seller will ask for, from the all-in prices and the SMS fee for the number's country.
 * The server's figure, on the confirmation, is the one that counts.
 */
function saleTotal(event: SellableEvent, quantities: Record<string, number>, buyer: DoorBuyer) {
  const ticketsMinor = event.tickets.reduce(
    (sum, { ticketTypeId, price }) => sum + price.amountMinor * (quantities[ticketTypeId] ?? 0),
    0,
  );
  const smsFee = buyer.phoneCountry === event.homeCountry ? event.smsFeeAtHome : event.smsFeeAbroad;
  const isTexting = buyer.phone.trim() !== '' && ticketsMinor > 0;

  return {
    ticketsMinor,
    smsFee,
    total: { ...smsFee, amountMinor: ticketsMinor + (isTexting ? smsFee.amountMinor : 0) },
  };
}
