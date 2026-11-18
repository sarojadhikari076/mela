import { Heading, Paragraph } from '@heroui/react';
import { SUPPORTED_CURRENCIES, type CurrencyCode } from '@mela/contracts';
import type { FeeSchedule } from '@mela/pricing';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Link } from '../../i18n/navigation';
import type { Claims } from '../../lib/claims';

import { Container, SectionHeading } from './layout';
import { CapacityVisual, FeeVisual } from './product-visuals';

const CHIP =
  'chip inline-flex items-center rounded-full border border-separator bg-surface px-3 py-1 text-sm font-semibold text-surface-foreground';

export type PayStripProps = { claims: Claims };

/**
 * How buyers pay and where an organiser can sell, straight under the hero. Only what's live is
 * listed as a method (decision 780); the rest follows, muted, as coming. Names in text, not the
 * wallets' logos, until merchant agreements allow them (decision 583).
 */
export function PayStrip({ claims }: PayStripProps) {
  const t = useTranslations('marketing.organisers.strip');
  const wallets = ['Khalti', 'eSewa'];
  const methods = [
    ...(claims.wallets ? wallets : []),
    t('cards'),
    t('applePay'),
    t('googlePay'),
    t('cash'),
  ];
  const rupeesLive = claims.wallets;

  return (
    <section aria-label={t('label')} className="border-b border-separator bg-surface-secondary/40">
      <Container className="flex flex-col gap-5 py-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <Paragraph size="sm" className="shrink-0 text-muted">
            {t('payWith')}
          </Paragraph>
          <ul className="flex flex-wrap items-center gap-2">
            {methods.map((method) => (
              <li key={method} className={CHIP}>
                {method}
              </li>
            ))}
            {!claims.wallets && (
              <li className="text-sm whitespace-nowrap text-muted">
                {t('soon')} {wallets.join(' · ')}
              </li>
            )}
          </ul>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <Paragraph size="sm" className="shrink-0 text-muted">
            {t('sellIn')}
          </Paragraph>
          <ul className="flex flex-wrap gap-1.5">
            {SUPPORTED_CURRENCIES.map((currency) => {
              const soon = currency === 'NPR' && !rupeesLive;

              return (
                <li
                  key={currency}
                  aria-label={soon ? t('soonCurrency', { currency }) : undefined}
                  className={`chip inline-flex items-center gap-1 rounded-md border border-separator px-2 py-1 font-mono text-xs text-muted ${soon ? 'opacity-60' : ''}`}
                >
                  {currency}
                  {soon && <span aria-hidden className="size-1.5 rounded-full bg-warning" />}
                </li>
              );
            })}
          </ul>
        </div>
      </Container>
    </section>
  );
}

type TileProps = { title: string; children: ReactNode; visual?: ReactNode };

function Tile({ title, children, visual }: TileProps) {
  return (
    <li className="reveal flex flex-col gap-4 rounded-xl border border-separator p-6">
      <div className="flex flex-col gap-2">
        <Heading level={3} className="text-lg font-semibold text-balance">
          {title}
        </Heading>
        <Paragraph size="sm" className="text-pretty text-muted">
          {children}
        </Paragraph>
      </div>
      {visual !== undefined && <div className="mt-auto">{visual}</div>}
    </li>
  );
}

export type HardPartsProps = {
  /** A ticket's price and its market's fee as staff have set it, so the figure agrees with checkout. */
  fee: { schedule: FeeSchedule; currency: CurrencyCode; priceMinor: number };
};

/**
 * The depth cheap tools skip, in four tiles: all-in prices and shared capacity with the product's
 * own figures, then refunds and team roles in a line each.
 */
export function HardParts({ fee }: HardPartsProps) {
  const t = useTranslations('marketing.organisers.hard');

  return (
    <section aria-labelledby="hard-title" className="border-y border-separator">
      <Container className="flex flex-col gap-12 py-16 sm:py-24">
        <SectionHeading eyebrow={t('eyebrow')} id="hard-title" title={t('title')}>
          {t('lead')}
        </SectionHeading>
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Tile
            title={t('prices.title')}
            visual={
              <FeeVisual
                currency={fee.currency}
                priceMinor={fee.priceMinor}
                schedule={fee.schedule}
              />
            }
          >
            {t('prices.text')}{' '}
            <Link className="font-medium text-foreground text-link" href="/pricing">
              {t('link')}
            </Link>
          </Tile>
          <Tile title={t('capacity.title')} visual={<CapacityVisual />}>
            {t('capacity.text')}
          </Tile>
          <Tile title={t('refunds.title')}>{t('refunds.text')}</Tile>
          <Tile title={t('team.title')}>{t('team.text')}</Tile>
        </ul>
      </Container>
    </section>
  );
}
