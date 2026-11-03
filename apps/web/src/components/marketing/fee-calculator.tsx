'use client';

import { FieldError, Input, Label, TextField } from '@heroui/react';
import { formatMoney } from '@ticketpulse/i18n';
import {
  parseAmount,
  quoteTicket,
  STANDARD_FEE_SCHEDULE,
  type FeeMode,
} from '@ticketpulse/pricing';
import { Segmented } from '@ticketpulse/ui';
import { useState } from 'react';

const MAX_PRICE_MINOR = 1_000_000;
const MAX_TICKETS = 1_000_000;

const MODES = [
  { id: 'PASS_ON', label: 'Added on top' },
  { id: 'ABSORB', label: 'Taken from price' },
] as const satisfies readonly { id: FeeMode; label: string }[];

const gbp = (amountMinor: number) => formatMoney({ amountMinor, currency: 'GBP' });
/** Two places, because 3.25% and 3% are different promises. */
const share = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 2 });

function readCount(text: string): number | null {
  const count = /^\d{1,7}$/.test(text.replaceAll(',', '').trim())
    ? Number(text.replaceAll(',', ''))
    : null;

  return count !== null && count >= 1 && count <= MAX_TICKETS ? count : null;
}

/**
 * The same `quoteTicket` the API charges with, so this can't promise a figure checkout won't
 * honour. Stripe's processing is Stripe's, and depends on the card, so it's named, not guessed.
 */
export function FeeCalculator() {
  const [priceText, setPriceText] = useState('20.00');
  const [countText, setCountText] = useState('1,000');
  const [mode, setMode] = useState<FeeMode>('PASS_ON');

  const parsedPrice = parseAmount(priceText.replace(/^£/, ''));
  const price = parsedPrice !== null && parsedPrice <= MAX_PRICE_MINOR ? parsedPrice : null;
  const count = readCount(countText);
  const quote = price === null ? null : quoteTicket(price, mode, STANDARD_FEE_SCHEDULE);
  const fee = quote ? quote.buyerPaysMinor - quote.organiserReceivesMinor : 0;

  return (
    <div className="grid overflow-hidden rounded-xl border border-separator bg-surface text-surface-foreground lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <form
        aria-label="Your ticket"
        className="flex flex-col gap-5 border-b border-separator p-5 sm:p-8 lg:border-r lg:border-b-0"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <TextField
          fullWidth
          inputMode="decimal"
          isInvalid={price === null}
          validationBehavior="aria"
          value={priceText}
          onChange={setPriceText}
        >
          <Label>Ticket price</Label>
          <Input autoComplete="off" />
          <FieldError>Enter a price up to £10,000, like 24.50</FieldError>
        </TextField>
        <TextField
          fullWidth
          inputMode="numeric"
          isInvalid={count === null}
          validationBehavior="aria"
          value={countText}
          onChange={setCountText}
        >
          <Label>Tickets you expect to sell</Label>
          <Input autoComplete="off" />
          <FieldError>Enter a whole number from 1</FieldError>
        </TextField>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">TicketPulse fee</span>
          <Segmented
            label="TicketPulse fee"
            options={MODES}
            size="md"
            value={mode}
            onChange={(id) => {
              setMode(id as FeeMode);
            }}
          />
          <p className="text-sm text-muted">
            Added on top, buyers pay it. Taken from price, you do. Either way, buyers see one all-in
            price from the first screen.
          </p>
        </div>
      </form>

      <output aria-live="polite" className="flex flex-col gap-6 p-5 sm:p-8">
        {quote && count !== null ? (
          <>
            <dl className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1">
                <dt className="text-sm text-muted">Buyers pay</dt>
                <dd className="text-3xl font-semibold tabular-nums">{gbp(quote.buyerPaysMinor)}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-sm text-muted">You receive</dt>
                <dd className="text-3xl font-semibold tabular-nums">
                  {gbp(quote.organiserReceivesMinor)}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-sm text-muted">Our fee</dt>
                <dd className="text-3xl font-semibold tabular-nums">{gbp(fee)}</dd>
              </div>
            </dl>
            <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 border-t border-separator pt-5 text-sm">
              <dt className="text-muted">You receive on {count.toLocaleString('en-GB')} tickets</dt>
              <dd className="text-right font-semibold tabular-nums">
                {gbp(quote.organiserReceivesMinor * count)}
              </dd>
              <dt className="text-muted">Our fees on {count.toLocaleString('en-GB')} tickets</dt>
              <dd className="text-right tabular-nums">{gbp(fee * count)}</dd>
              <dt className="text-muted">Our fee as a share of the ticket</dt>
              <dd className="text-right tabular-nums">
                {price === 0 ? 'Free' : share.format(fee / (price ?? 1))}
              </dd>
            </dl>
            <p className="text-sm text-pretty text-muted">
              {price === 0
                ? 'Free tickets cost nothing, however many you give away.'
                : 'Stripe charges its own card processing on top, from your Stripe account, at the rate on your Stripe pricing page.'}
            </p>
          </>
        ) : (
          <p className="text-muted">
            Enter a price and a number of tickets to see what you receive.
          </p>
        )}
      </output>
    </div>
  );
}
