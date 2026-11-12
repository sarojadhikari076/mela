import { chipVariants, Paragraph } from '@heroui/react';
import { EVENT_TYPES, type Language, type PublicCity } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { getTranslations } from 'next-intl/server';

import { Link } from '../../i18n/navigation';
import { DATE_PRESETS, filtersHref, priceBands, type Filters } from '../../lib/event-filters';

type Choice = { label: string; change: Partial<Filters>; isActive: boolean };

type RowArgs = { label: string; filters: Filters; choices: Choice[] };

/**
 * One filter as a row of links, sideways-scrolling on a phone. A link, not a control, so the
 * filters work before any JavaScript has loaded, a filtered list can be shared, and the back
 * button undoes a choice (decision 529).
 */
function FilterRow({ label, filters, choices }: RowArgs) {
  // The chosen one comes straight after "any", so a phone shows it without scrolling the row.
  const [any, ...rest] = choices;
  const ordered = any?.isActive
    ? choices
    : [
        any,
        ...rest.filter(({ isActive }) => isActive),
        ...rest.filter(({ isActive }) => !isActive),
      ];

  return (
    <div className="flex items-center gap-3">
      <Paragraph size="sm" className="w-14 shrink-0 font-medium text-muted">
        {label}
      </Paragraph>
      <ul
        aria-label={label}
        className="-mr-4 flex gap-2 overflow-x-auto pr-4 pb-1 [scrollbar-width:none] sm:mr-0 sm:flex-wrap sm:pr-0"
      >
        {ordered
          .flatMap((choice) => (choice ? [choice] : []))
          .map(({ label: text, change, isActive }) => {
            const chip = chipVariants({
              size: 'lg',
              variant: isActive ? 'primary' : 'secondary',
              color: isActive ? 'accent' : 'default',
            });

            return (
              <li key={text} className="shrink-0">
                <Link
                  aria-current={isActive ? 'true' : undefined}
                  className={`${chip.base()} min-h-9 outline-none focus-visible:ring-2 focus-visible:ring-focus`}
                  href={filtersHref(filters, change)}
                  scroll={false}
                >
                  <span className={chip.label()}>{text}</span>
                </Link>
              </li>
            );
          })}
      </ul>
    </div>
  );
}

export type FilterBarProps = {
  filters: Filters;
  cities: PublicCity[];
  /** The currencies of the events on show, which decide the price bands offered. */
  currencies: string[];
  language: Language;
};

export async function FilterBar({ filters, cities, currencies, language }: FilterBarProps) {
  const t = await getTranslations('discovery');
  const listed = cities.filter(
    ({ upcomingCount, slug }) => upcomingCount > 0 || slug === filters.city,
  );

  return (
    <nav aria-label={t('filters')} className="flex flex-col gap-3">
      <FilterRow
        filters={filters}
        label={t('when')}
        choices={[
          { label: t('anyDate'), change: { when: undefined }, isActive: !filters.when },
          ...DATE_PRESETS.map((when) => ({
            label: t(`dates.${when}`),
            change: { when },
            isActive: filters.when === when,
          })),
        ]}
      />
      <FilterRow
        filters={filters}
        label={t('where')}
        choices={[
          { label: t('anywhere'), change: { city: undefined }, isActive: !filters.city },
          ...listed.map(({ slug, name, nameNe }) => ({
            label: language === 'ne' ? nameNe : name,
            change: { city: slug },
            isActive: filters.city === slug,
          })),
        ]}
      />
      <FilterRow
        filters={filters}
        label={t('what')}
        choices={[
          { label: t('everything'), change: { category: undefined }, isActive: !filters.category },
          ...EVENT_TYPES.filter((type) => type !== 'OTHER').map((category) => ({
            label: t(`categories.${category}`),
            change: { category },
            isActive: filters.category === category,
          })),
        ]}
      />
      <FilterRow
        filters={filters}
        label={t('price')}
        choices={[
          { label: t('anyPrice'), change: { price: undefined }, isActive: !filters.price },
          { label: t('free'), change: { price: 'free' }, isActive: filters.price === 'free' },
          ...priceBands(currencies).map(({ value, amountMinor, currency }) => ({
            label: t('under', { price: formatMoney({ amountMinor, currency }) }),
            change: { price: value },
            isActive: filters.price === value,
          })),
        ]}
      />
    </nav>
  );
}
