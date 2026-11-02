import type { CheckoutView } from '@ticketpulse/contracts';
import { formatLongDate, formatMoney, formatTime } from '@ticketpulse/i18n';

function EventHeading({ checkout: { eventName, event } }: { checkout: CheckoutView }) {
  const { startsAt, timezone: timeZone, venueName, city, coverImageUrl } = event;

  return (
    <div className="flex items-center gap-3">
      {coverImageUrl && (
        <img alt="" className="size-14 shrink-0 rounded-md object-cover" src={coverImageUrl} />
      )}
      <div className="flex min-w-0 flex-col">
        <p className="font-semibold break-words">{eventName}</p>
        <p className="text-sm text-muted">
          {formatLongDate(startsAt, { timeZone })}, {formatTime(startsAt, { timeZone })}
        </p>
        <p className="truncate text-sm text-muted">
          {venueName}, {city}
        </p>
      </div>
    </div>
  );
}

function Lines({ checkout }: { checkout: CheckoutView }) {
  return (
    <>
      <ul className="flex flex-col gap-2 border-t border-separator pt-3">
        {checkout.lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-4 text-sm">
            <span className="min-w-0">
              {line.quantity} × {line.name}
              {line.answers.map(({ question, answer }) => (
                <span key={question} className="block text-muted">
                  {question}: {answer}
                </span>
              ))}
            </span>
            <span className="shrink-0 tabular-nums">{formatMoney(line.total)}</span>
          </li>
        ))}
        {checkout.discount.amountMinor > 0 && (
          <li className="flex justify-between gap-4 text-sm text-success">
            <span>Promo code {checkout.promoCode}</span>
            <span className="tabular-nums">−{formatMoney(checkout.discount)}</span>
          </li>
        )}
        {checkout.bookingFee.amountMinor > 0 && (
          <li className="flex justify-between gap-4 text-sm text-muted">
            <span>Booking fee</span>
            <span className="tabular-nums">{formatMoney(checkout.bookingFee)}</span>
          </li>
        )}
      </ul>
      <p className="flex items-baseline justify-between gap-4 border-t border-separator pt-3 text-lg font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{formatMoney(checkout.total)}</span>
      </p>
    </>
  );
}

/** Always in view on a wide screen, and one tap away on a phone, with the total always showing. */
export function OrderSummary({ checkout }: { checkout: CheckoutView }) {
  return (
    <>
      <details className="group rounded-lg border border-border bg-surface lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-semibold">
          <span className="text-sm font-medium">
            <span className="group-open:hidden">Show order summary</span>
            <span className="hidden group-open:inline">Hide order summary</span>
          </span>
          <span className="tabular-nums">{formatMoney(checkout.total)}</span>
        </summary>
        <div className="flex flex-col gap-3 px-4 pb-4">
          <EventHeading checkout={checkout} />
          <Lines checkout={checkout} />
        </div>
      </details>

      <section
        aria-label="Order summary"
        className="hidden flex-col gap-3 rounded-lg border border-border bg-surface p-5 lg:flex"
      >
        <EventHeading checkout={checkout} />
        <Lines checkout={checkout} />
      </section>
    </>
  );
}
