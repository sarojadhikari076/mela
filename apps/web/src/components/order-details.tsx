'use client';

import { ArrowDownToLine, Check, Copy, Flag } from '@gravity-ui/icons';
import { Button, buttonVariants, Heading, Paragraph, Spinner } from '@heroui/react';
import type { OrderTickets } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { IconButton, Problem } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { getPathname, Link as NextLink } from '../i18n/navigation';

import { useCopy } from './event/copy-button';
import { invoiceRequest, useOrderPdf } from './order-actions';

// The stubs' own 1.25rem inset, so the receipt and help under them read as the same set of cards.
const SECTION = 'flex flex-col gap-3 rounded-lg border border-border bg-surface p-5';

const CHANGED_STATUSES = ['PARTIALLY_REFUNDED', 'REFUNDED', 'CANCELLED'] as const;

type RowProps = { label: string; children: ReactNode };

/** One line of the receipt: what it is on the left, the fact on the right. */
function Row({ label, children }: RowProps) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-end">{children}</dd>
    </div>
  );
}

export type OrderCodeProps = { code: string };

/** The code a buyer reads out to support, with a copy beside it. */
function OrderCode({ code }: OrderCodeProps) {
  const t = useTranslations('tickets');
  const { copied, copy } = useCopy();

  return (
    <span className="inline-flex items-center gap-1">
      <span className="font-mono">{code}</span>
      {/* Its glyph, not its box, ends the row, as the figures under it do (decision 882). */}
      <IconButton
        className="-me-3 md:-me-2"
        icon={copied ? Check : Copy}
        label={copied ? t('codeCopied') : t('copyCode')}
        size="sm"
        variant="ghost"
        onPress={() => void copy(code)}
      />
    </span>
  );
}

export type YourOrderProps = { order: OrderTickets };

/**
 * The order as a receipt (spec 4.2, decision 867): its code, what was bought, the total, how it was
 * paid and who sold it, which is who to ask about a refund. The invoice, where there is one, is
 * the order's, so it is here rather than among the tickets' actions.
 */
export function YourOrder({ order }: YourOrderProps) {
  const t = useTranslations('tickets');
  const language = useLocale();
  const { isSaving, failure, save } = useOrderPdf(order.code);
  const isFree = order.total.amountMinor === 0;
  // Said only once something has happened to the order since it was paid for.
  const status = CHANGED_STATUSES.find((changed) => changed === order.status);

  return (
    <section aria-labelledby="your-order" className={SECTION}>
      <Heading className="text-base font-semibold plain-heading" id="your-order" level={2}>
        {t('yourOrder')}
      </Heading>
      <dl className="flex flex-col gap-2 text-sm">
        <Row label={t('orderCode')}>
          <OrderCode code={order.code} />
        </Row>
        <div className="flex flex-col gap-1 border-y border-separator py-2">
          <dt className="sr-only">{t('bought')}</dt>
          {order.items.map(({ id, name, quantity, choices }) => (
            <dd key={id}>
              {t('line', { quantity, name })}
              {choices.length > 0 && <span className="text-muted"> ({choices.join(', ')})</span>}
            </dd>
          ))}
        </div>
        <Row label={t('total')}>
          <span className="font-semibold tabular-nums">
            {isFree ? t('free') : formatMoney(order.total)}
          </span>
        </Row>
        {order.paidWith && <Row label={t('paidWithLabel')}>{t(`paidWith.${order.paidWith}`)}</Row>}
        {status && <Row label={t('statusLabel')}>{t(`status.${status}`)}</Row>}
        <Row label={t('soldBy')}>{order.organiserName}</Row>
      </dl>
      {order.invoice && (
        <Button
          className="self-start"
          isPending={isSaving}
          size="sm"
          variant="tertiary"
          onPress={() => void save(`invoice-${order.code}.pdf`, invoiceRequest(language))}
        >
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <ArrowDownToLine aria-hidden />}
              {t('invoice')}
            </>
          )}
        </Button>
      )}
      {failure && <Problem message={failure} />}
    </section>
  );
}

export type NeedHelpProps = { order: OrderTickets };

/**
 * Where to go when something is wrong, with the event's own refund words (spec 4.2). The report
 * carries the order's token in its fragment, so it reaches the organiser linked to this order.
 */
export function NeedHelp({ order }: NeedHelpProps) {
  const t = useTranslations('tickets');
  const language = useLocale();
  const report = `${getPathname({ href: `/e/${order.eventSlug}/help`, locale: language })}?order=${order.code}${window.location.hash}`;

  return (
    <section aria-labelledby="need-help" className={`${SECTION} print:hidden`}>
      <Heading className="text-base font-semibold plain-heading" id="need-help" level={2}>
        {t('help')}
      </Heading>
      {/* Sentences that say what they are ("Refunds up to 7 days before"), so no labels. */}
      <div className="flex flex-col gap-1">
        <Paragraph size="sm">{order.refundPolicy}</Paragraph>
        {order.minimumAge !== null && (
          <Paragraph size="sm">{t('ageAndOver', { age: order.minimumAge })}</Paragraph>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <a className={buttonVariants({ size: 'sm', variant: 'tertiary' })} href={report}>
          <Flag aria-hidden />
          {t('reportProblem')}
        </a>
        <NextLink className="text-link text-sm" href={`/e/${order.eventSlug}`}>
          {t('aboutEvent')}
        </NextLink>
      </div>
    </section>
  );
}
