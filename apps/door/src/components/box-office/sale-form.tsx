'use client';

import { CloudSlash } from '@gravity-ui/icons';
import { Button, Paragraph, Spinner } from '@heroui/react';
import { attempt, boxOfficeControllerSell } from '@mela/api-client';
import {
  boxOfficeSaleSchema,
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
import { PaymentChoice } from './payment-choice';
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
      {/* Under the thumb, and saying what to take: a cash sale reads the amount to collect off the
          button (decision 797). */}
      <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-separator bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm">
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
              {lines.length === 0
                ? t('chooseTickets')
                : t(payment === 'CASH' ? 'takeCash' : 'complete', {
                    total: formatMoney(total.total),
                  })}
            </>
          )}
        </Button>
      </div>
    </>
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
