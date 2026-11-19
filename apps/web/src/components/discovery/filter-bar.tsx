import { Check } from '@gravity-ui/icons';
import { buttonVariants, Heading } from '@heroui/react';
import { EVENT_TYPES, type Language, type PublicCity } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { getTranslations } from 'next-intl/server';

import { Link } from '../../i18n/navigation';
import { DATE_PRESETS, filtersHref, priceBands, type Filters } from '../../lib/event-filters';

import { FilterMenu } from './filter-menu';
import { FilterSheet } from './filter-sheet';

type Choice = { label: string; change: Partial<Filters>; isActive: boolean };

type Group = { label: string; choices: Choice[] };

type FilterArgs = Group & { filters: Filters; align: 'start' | 'end' };

const ROW =
  'flex min-h-10 items-center justify-between gap-4 rounded-md px-3 text-sm outline-none hover:bg-default focus-visible:ring-2 focus-visible:ring-focus';

/** The choice in force, or null while the first, "any", is. */
const chosenIn = ({ choices }: Group) =>
  choices.slice(1).find(({ isActive }) => isActive)?.label ?? null;

/**
 * One filter: a button, and its choices as links. Links, not controls, so a filter works before any
 * JavaScript has loaded, a filtered list can be shared, and the back button undoes a choice
 * (decision 529). The first choice is "any", which is what the button's own label already says.
 */
function Filter({ label, filters, choices, align }: FilterArgs) {
  return (
    <FilterMenu align={align} chosen={chosenIn({ label, choices })} label={label}>
      <ul aria-label={label} className="flex flex-col">
        {choices.map(({ label: text, change, isActive }) => (
          <li key={text}>
            <Link
              aria-current={isActive ? 'true' : undefined}
              className={`${ROW} ${isActive ? 'font-semibold' : ''}`}
              href={filtersHref(filters, change)}
              scroll={false}
            >
              {text}
              {isActive && <Check aria-hidden className="size-4 shrink-0 text-accent" />}
            </Link>
          </li>
        ))}
      </ul>
    </FilterMenu>
  );
}

type SheetGroupProps = Group & { filters: Filters };

/** The same filter in the phone's sheet: a heading over its choices, the one in force filled in. */
function SheetGroup({ label, filters, choices }: SheetGroupProps) {
  return (
    <section className="flex flex-col gap-2">
      <Heading level={3} className="text-sm font-semibold text-muted">
        {label}
      </Heading>
      <ul aria-label={label} className="flex flex-wrap gap-2">
        {choices.map(({ label: text, change, isActive }, index) => (
          <li key={text}>
            <Link
              aria-current={isActive ? 'true' : undefined}
              className={buttonVariants({
                size: 'sm',
                // "Any" is the first, and in force until something is chosen: filled in, four of
                // them would shout over the one choice that was made.
                variant: isActive && index > 0 ? 'primary' : 'secondary',
              })}
              href={filtersHref(filters, change)}
              scroll={false}
            >
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Target = { href: string; label: string };

type SheetFooterProps = { clear: Target | null; show: Target };

/** Clear them all, or see the results. The second is the page as it is: without a script, that
 * is what shuts the sheet. */
function SheetFooter({ clear, show }: SheetFooterProps) {
  return (
    <>
      {clear ? (
        <Link className={buttonVariants({ variant: 'tertiary' })} href={clear.href} scroll={false}>
          {clear.label}
        </Link>
      ) : (
        <span />
      )}
      <Link className={buttonVariants()} href={show.href} scroll={false}>
        {show.label}
      </Link>
    </>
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
  const isFiltered = Boolean(filters.when ?? filters.city ?? filters.category ?? filters.price);
  const listed = cities.filter(
    ({ upcomingCount, slug }) => upcomingCount > 0 || slug === filters.city,
  );

  const groups: Group[] = [
    {
      label: t('when'),
      choices: [
        { label: t('anyDate'), change: { when: undefined }, isActive: !filters.when },
        ...DATE_PRESETS.map((when) => ({
          label: t(`dates.${when}`),
          change: { when },
          isActive: filters.when === when,
        })),
      ],
    },
    {
      label: t('where'),
      choices: [
        { label: t('anywhere'), change: { city: undefined }, isActive: !filters.city },
        ...listed.map(({ slug, name, nameNe }) => ({
          label: language === 'ne' ? nameNe : name,
          change: { city: slug },
          isActive: filters.city === slug,
        })),
      ],
    },
    {
      label: t('what'),
      choices: [
        { label: t('everything'), change: { category: undefined }, isActive: !filters.category },
        ...EVENT_TYPES.filter((type) => type !== 'OTHER').map((category) => ({
          label: t(`categories.${category}`),
          change: { category },
          isActive: filters.category === category,
        })),
      ],
    },
    {
      label: t('price'),
      choices: [
        { label: t('anyPrice'), change: { price: undefined }, isActive: !filters.price },
        { label: t('free'), change: { price: 'free' }, isActive: filters.price === 'free' },
        ...priceBands(currencies).map(({ value, amountMinor, currency }) => ({
          label: t('under', { price: formatMoney({ amountMinor, currency }) }),
          change: { price: value },
          isActive: filters.price === value,
        })),
      ],
    },
  ];
  const clear = filtersHref({ q: filters.q });

  return (
    <>
      {/* From a tablet up: a button a filter, beside the search where there is room for both. */}
      <nav aria-label={t('filters')} className="hidden flex-wrap items-center gap-2 md:flex">
        {groups.map((group, index) => (
          <Filter
            key={group.label}
            {...group}
            align={index < groups.length / 2 ? 'start' : 'end'}
            filters={filters}
          />
        ))}
        {isFiltered && (
          <Link
            className="flex min-h-10 items-center rounded-md px-3 text-sm font-medium text-muted underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-focus"
            href={clear}
            scroll={false}
          >
            {t('clearFilters')}
          </Link>
        )}
      </nav>
      <FilterSheet
        closeLabel={t('closeFilters')}
        count={groups.filter((group) => chosenIn(group) !== null).length}
        label={t('filters')}
        footer={
          <SheetFooter
            clear={isFiltered ? { href: clear, label: t('clearFilters') } : null}
            show={{ href: filtersHref(filters), label: t('showEvents') }}
          />
        }
      >
        {groups.map((group) => (
          <SheetGroup key={group.label} {...group} filters={filters} />
        ))}
      </FilterSheet>
    </>
  );
}
