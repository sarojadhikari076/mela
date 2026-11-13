'use client';

import { CircleExclamation, Clock } from '@gravity-ui/icons';
import { Button, buttonVariants, Heading, Link, Paragraph, Skeleton, Spinner } from '@heroui/react';
import { attempt, orderTicketsControllerFind } from '@mela/api-client';
import { orderTicketsSchema } from '@mela/contracts';
import type { OrderTickets } from '@mela/contracts';
import { eventStart, formatMoney } from '@mela/i18n';
import { EmptyState, EventDateText } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { getPathname, Link as NextLink } from '../i18n/navigation';
import { browserApi } from '../lib/browser-api';

import { OrderActions } from './order-actions';
import { TicketStub } from './ticket-stub';

const REFRESH_MS = 2_000;
const MAX_REFRESHES = 30;

export function OrderTicketsView() {
  const t = useTranslations('tickets');
  const language = useLocale();
  const { code } = useParams<{ code: string }>();
  const [order, setOrder] = useState<OrderTickets | null>(null);
  const [isMissing, setIsMissing] = useState(false);
  const [isUnreachable, setIsUnreachable] = useState(false);
  // Asking again is a whole new minute of it, so the effect runs again rather than reaching in.
  const [reloads, setReloads] = useState(0);
  const [hasGivenUp, setHasGivenUp] = useState(false);

  useEffect(() => {
    const token = window.location.hash.slice(1);
    let refreshes = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      const result = await attempt(() =>
        orderTicketsControllerFind({
          client: browserApi,
          path: { code },
          headers: { 'x-order-token': token },
        }),
      );

      if (!result.ok || !result.data) {
        // Only the server refusing means the link is wrong. No reply, or a 5xx, says nothing
        // about the order, and someone at a gate with one bar of signal must not be told their
        // ticket link is bad.
        const isRefused = !result.ok && result.status !== null && result.status < 500;

        setIsMissing(result.ok || isRefused);
        setIsUnreachable(!result.ok && !isRefused);
        return;
      }

      setIsUnreachable(false);

      const loaded = orderTicketsSchema.parse(result.data);

      setOrder(loaded);

      if (loaded.isReady) {
        return;
      }

      // Doc 04: every state is designed, and a spinner that never stops is not one of them. After
      // a minute the tickets are behind rather than coming, so the page says so and offers a go.
      if (refreshes >= MAX_REFRESHES) {
        setHasGivenUp(true);
        return;
      }

      refreshes += 1;
      timer = setTimeout(() => void load(), REFRESH_MS);
    }

    void load();

    return () => {
      clearTimeout(timer);
    };
  }, [code, reloads]);

  if (isMissing) {
    return (
      // The only heading on the page once this replaces the order, and the footer's are all `h2`.
      <EmptyState
        action={
          <NextLink className={buttonVariants()} href="/find-tickets">
            {t('findMyTickets')}
          </NextLink>
        }
        headingLevel="h1"
        icon={CircleExclamation}
        size="lg"
        title={t('cantOpenTitle')}
      >
        {t('cantOpenBody')}
      </EmptyState>
    );
  }

  if (isUnreachable && !order) {
    return (
      <EmptyState
        action={
          <Button
            onPress={() => {
              setIsUnreachable(false);
              setReloads((count) => count + 1);
            }}
          >
            {t('retry')}
          </Button>
        }
        headingLevel="h1"
        icon={CircleExclamation}
        size="lg"
        title={t('unreachableTitle')}
      >
        {t('unreachableBody')}
      </EmptyState>
    );
  }

  if (!order) {
    return (
      <div aria-busy="true" aria-label={t('loading')} className="flex flex-col gap-6" role="status">
        <Skeleton className="h-10 w-3/4 rounded-md" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  const { eventName, eventSlug, startsAt, timezone: timeZone, venueName, city, tickets } = order;
  // By the line each ticket was issued for, not by name: an add-on named the same as a ticket
  // type — "Weekend Pass" parking beside a "Weekend Pass" — would be taken for a ticket and
  // hidden.
  const others = order.items.filter(
    ({ id }) => !tickets.some((ticket) => ticket.orderItemId === id),
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={1} className="text-2xl sm:text-3xl">
            {eventName}
          </Heading>
          <Paragraph>
            <EventDateText date={eventStart(startsAt, { timeZone, language })} layout="stacked" />
          </Paragraph>
          <Paragraph className="text-muted">
            {[venueName, city].filter(Boolean).join(', ')}
          </Paragraph>
        </div>
      </header>

      {order.isReady ? (
        <ul className="flex flex-col gap-4">
          {tickets.map((ticket, index) => (
            <TicketStub
              key={ticket.id}
              order={order}
              position={index + 1}
              ticket={ticket}
              total={tickets.length}
            />
          ))}
        </ul>
      ) : hasGivenUp ? (
        <EmptyState
          action={
            <>
              <Button
                onPress={() => {
                  // Both here rather than in the effect: clearing the given-up state is this
                  // press's doing, and a `setState` in an effect body is a render-phase write.
                  setHasGivenUp(false);
                  setReloads((count) => count + 1);
                }}
              >
                {t('retry')}
              </Button>
              <NextLink className={buttonVariants({ variant: 'secondary' })} href="/find-tickets">
                {t('findMyTickets')}
              </NextLink>
            </>
          }
          icon={Clock}
          title={t('slowTitle')}
        >
          {t('slowBody')}
        </EmptyState>
      ) : (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <Spinner />
          <Paragraph>{t('preparing')}</Paragraph>
        </div>
      )}

      {/* Under the tickets: at the gate the code is what's wanted, not seven buttons above it. */}
      <OrderActions order={order} />

      {others.length > 0 && (
        <section className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
          <Heading level={2} className="text-sm font-semibold plain-heading">
            {t('alsoInOrder')}
          </Heading>
          <ul className="text-sm">
            {others.map(({ id, name, quantity, choices }) => (
              <li key={id}>
                {t('line', { quantity, name })}
                {choices.length > 0 && <span className="text-muted"> ({choices.join(', ')})</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="flex flex-col gap-3 border-t border-separator pt-4 text-sm text-muted print:hidden">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs">{t('order')}</dt>
            <dd className="text-foreground">
              {order.code} · {formatMoney(order.total)}
            </dd>
          </div>
          <div>
            <dt className="text-xs">{t('refunds')}</dt>
            <dd className="text-foreground">{order.refundPolicy}</dd>
          </div>
          {order.minimumAge !== null && (
            <div>
              <dt className="text-xs">{t('ageLimit')}</dt>
              <dd className="text-foreground">{t('ageAndOver', { age: order.minimumAge })}</dd>
            </div>
          )}
        </dl>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <NextLink className="text-link" href={`/e/${eventSlug}`}>
            {t('aboutEvent')}
          </NextLink>
          {/* The order's token rides in the fragment, so the report is linked to this order. */}
          <Link
            className="text-link"
            href={`${getPathname({ href: `/e/${eventSlug}/help`, locale: language })}?order=${order.code}${typeof window === 'undefined' ? '' : window.location.hash}`}
          >
            {t('report')}
          </Link>
        </div>
      </footer>
    </div>
  );
}
