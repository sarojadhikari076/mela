import { ArrowUturnCcwLeft, Palette, PersonsLock } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { SUPPORTED_CURRENCIES } from '@mela/contracts';
import type { FeeSchedule } from '@mela/pricing';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Link } from '../../i18n/navigation';

import { SalesPulseVisual } from './dashboard-visuals';
import { EXAMPLE_EVENT } from './example-event';
import { Container, SectionHeading } from './layout';
import { CapacityVisual, FeeVisual } from './product-visuals';

const CHIP =
  'chip inline-flex items-center rounded-full border border-separator bg-surface px-3 py-1 text-sm font-semibold text-surface-foreground';

/**
 * How buyers pay and where an organiser can sell, straight under the hero: the two questions an
 * organiser in Nepal or abroad asks first. Names in text, not the wallets' logos, until there are
 * merchant agreements that allow them (decision 583).
 */
export function PayStrip() {
  const t = useTranslations('marketing.organisers.strip');
  const methods = ['Khalti', 'eSewa', t('cards'), t('cash')];

  return (
    <section aria-label={t('label')} className="border-b border-separator bg-surface-secondary/40">
      <Container className="flex flex-col gap-5 py-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <Paragraph size="sm" className="shrink-0 text-muted">
            {t('payWith')}
          </Paragraph>
          <ul className="flex flex-wrap gap-2">
            {methods.map((method) => (
              <li key={method} className={CHIP}>
                {method}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <Paragraph size="sm" className="shrink-0 text-muted">
            {t('sellIn')}
          </Paragraph>
          <ul className="flex flex-wrap gap-1.5">
            {SUPPORTED_CURRENCIES.map((currency) => (
              <li
                key={currency}
                className="chip rounded-md border border-separator px-2 py-1 font-mono text-xs text-muted"
              >
                {currency}
              </li>
            ))}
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

const SMALL_TILES = [
  { key: 'refunds', icon: ArrowUturnCcwLeft },
  { key: 'team', icon: PersonsLock },
  { key: 'brand', icon: Palette },
] as const;

export type HardPartsProps = {
  /** The rupee fee as staff have set it, so the figure agrees with checkout. */
  rupeeFee: FeeSchedule;
};

/**
 * The depth cheap tools skip, as a grid: three tiles with the product's own figures, then three
 * with a line each. One section rather than six alternating rows, so the page keeps its pace.
 */
export function HardParts({ rupeeFee }: HardPartsProps) {
  const t = useTranslations('marketing.organisers.hard');

  return (
    <section aria-labelledby="hard-title" className="border-y border-separator">
      <Container className="flex flex-col gap-12 py-16 sm:py-24">
        <SectionHeading eyebrow={t('eyebrow')} id="hard-title" title={t('title')}>
          {t('lead')}
        </SectionHeading>
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Tile
            title={t('prices.title')}
            visual={
              <FeeVisual
                currency="NPR"
                priceMinor={EXAMPLE_EVENT.generalMinor}
                schedule={rupeeFee}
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
          <Tile title={t('live.title')} visual={<SalesPulseVisual />}>
            {t('live.text')}
          </Tile>
        </ul>
        <ul className="grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-3">
          {SMALL_TILES.map(({ key, icon: TileIcon }) => (
            <li key={key} className="reveal flex gap-4">
              <TileIcon aria-hidden className="mt-1 size-5 shrink-0 text-accent" />
              <div className="flex flex-col gap-1">
                <Heading level={3} className="font-semibold">
                  {t(`${key}.title`)}
                </Heading>
                <Paragraph size="sm" className="text-pretty text-muted">
                  {t(`${key}.text`)}
                </Paragraph>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
