'use client';

import { CircleExclamation, Clock } from '@gravity-ui/icons';
import { Button, buttonVariants, Heading, Paragraph, Skeleton, Spinner } from '@heroui/react';
import { attempt, orderTicketsControllerFind } from '@mela/api-client';
import { orderTicketsSchema } from '@mela/contracts';
import type { OrderTickets } from '@mela/contracts';
import { eventStart } from '@mela/i18n';
import { EmptyState, EventDateText } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Link as NextLink } from '../i18n/navigation';
import { browserApi } from '../lib/browser-api';

import { registerTicketsWorker } from './gifts/family-worker';
import { OrderActions } from './order-actions';
import { NeedHelp, YourOrder } from './order-details';
import { TicketStub } from './ticket-stub';
import { keepTicketsHere, keptTickets } from './ticket-vault';

const REFRESH_MS = 2_000;
const MAX_REFRESHES = 30;

export function OrderTicketsView() {
  const t = useTranslations('tickets');
  const language = useLocale();
  const { code } = useParams<{ code: string }>();
  const [order, setOrder] = useState<OrderTickets | null>(null);
  const [isMissing, setIsMissing] = useState(false);
  const [isUnreachable, setIsUnreachable] = useState(false);
  // Shown from the copy kept in this browser, the API being out of reach (decision 1063).
  const [isFromThisDevice, setIsFromThisDevice] = useState(false);
  // Asking again is a whole new minute of it, so the effect runs again rather than reaching in.
  const [reloads, setReloads] = useState(0);
  const [hasGivenUp, setHasGivenUp] = useState(false);

  // The page itself kept for no signal, as the family's are (decision 1063).
  useEffect(() => {
    registerTicketsWorker(window.location.pathname);
  }, []);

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
        const kept = isRefused ? null : await keptTickets(code).catch(() => null);

        if (kept) {
          setOrder(kept);
          setIsFromThisDevice(true);
          return;
        }

        setIsMissing(result.ok || isRefused);
        setIsUnreachable(!result.ok && !isRefused);
        return;
      }

      setIsUnreachable(false);
      setIsFromThisDevice(false);

      const loaded = orderTicketsSchema.parse(result.data);

      setOrder(loaded);

      if (loaded.isReady) {
        void keepTicketsHere(loaded).catch(() => undefined);
      }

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

  const { eventName, startsAt, timezone: timeZone, venueName, city, tickets } = order;
  const isSeveral = tickets.length > 1;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl sm:text-3xl">
          {eventName}
        </Heading>
        <Paragraph>
          <EventDateText date={eventStart(startsAt, { timeZone, language })} layout="stacked" />
        </Paragraph>
        <Paragraph className="text-muted">{[venueName, city].filter(Boolean).join(', ')}</Paragraph>
      </header>

      {isFromThisDevice && (
        <Paragraph size="sm" className="text-muted" role="status">
          {t('fromThisDevice')}
        </Paragraph>
      )}

      {order.isReady ? (
        <section aria-label={t('ticketsLabel')} className="flex flex-col gap-3">
          <Paragraph size="xs" className="text-muted print:hidden">
            {t('brightness')}
          </Paragraph>
          {/*
            Side by side on a phone, a swipe apart, so the one shown at the gate fills the screen;
            one under another from 640px, where they fit (spec 4.2). Each stub says which of how
            many it is, so the row needs no dots.
          */}
          <ul
            className={
              isSeveral
                ? 'flex flex-col gap-4 max-sm:-mx-4 max-sm:snap-x max-sm:snap-mandatory max-sm:flex-row max-sm:overflow-x-auto max-sm:scroll-px-4 max-sm:px-4 max-sm:pb-2'
                : 'flex flex-col gap-4'
            }
          >
            {tickets.map((ticket, index) => (
              <TicketStub
                key={ticket.id}
                isInRow={isSeveral}
                order={order}
                position={index + 1}
                ticket={ticket}
                total={tickets.length}
              />
            ))}
          </ul>
        </section>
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

      {/* Under the tickets: at the gate the code is what's wanted, not four buttons above it. */}
      <OrderActions order={order} />
      <YourOrder order={order} />
      <NeedHelp order={order} />
    </div>
  );
}
