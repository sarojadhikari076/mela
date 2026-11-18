import { languageOf, type Language } from '@mela/contracts';
import { bikramSambatMonth, bikramSambatMonthDays, inNepaliDigits } from '@mela/i18n';
import { arriveAfter } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';

import { money } from './money';
import { Frame, PhoneFrame } from './visual-frame';

/**
 * The palace pages' figures, drawn from Utsav Party Palace's seed (decision 583): its halls and
 * shifts, Mangsir 2083's saait days and the families in its book. Invented, like the venue.
 */

const YEAR = 2083;
const MANGSIR = 8;
const SAAIT_DAYS: ReadonlySet<number> = new Set([9, 10, 16, 17, 23, 24, 27]);
const OPEN_DAY = 16;

const WEEKDAYS: Record<Language, readonly string[]> = {
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  ne: ['आ', 'सो', 'मं', 'बु', 'बि', 'शु', 'श'],
};

type Slot = 'booked' | 'hold' | 'free';

const OPEN_DAY_SLOTS: readonly { hall: string; morning: Slot | null; evening: Slot }[] = [
  { hall: 'Shubha Hall', morning: 'booked', evening: 'hold' },
  { hall: 'Mangal Hall', morning: 'free', evening: 'booked' },
  { hall: 'Grand Hall', morning: null, evening: 'free' },
];

const SLOT_STYLE: Record<Slot, string> = {
  booked: 'bg-default font-semibold text-foreground',
  hold: 'border border-dashed border-warning text-warning',
  free: 'text-muted',
};

/** A number as the page's language writes it: Devanagari digits on `/ne`. */
export function digitsIn(language: Language, value: number | string): string {
  return language === 'ne' ? inNepaliDigits(value) : String(value);
}

/** Saait days carry a marigold dot, which doc 04 allows on dark only; light uses the warning ink. */
const SAAIT_DOT = 'size-1 rounded-full bg-warning dark:bg-(--brand-marigold)';

export type SaaitCalendarVisualProps = { className?: string };

/** Mangsir on a phone: saait days marked, one open on its halls and shifts. */
export function SaaitCalendarVisual({ className = '' }: SaaitCalendarVisualProps) {
  const t = useTranslations('marketing.palaces.calendar');
  const language = languageOf(useLocale());
  const days = bikramSambatMonthDays(YEAR, MANGSIR);
  const offset = new Date(`${days[0] ?? ''}T00:00:00Z`).getUTCDay();
  const month = bikramSambatMonth(MANGSIR, language);

  return (
    <PhoneFrame className={className} label={t('label')}>
      <div className="flex items-baseline justify-between border-b border-separator px-5 pt-6 pb-3">
        <span className="text-sm font-semibold">
          {month} {digitsIn(language, YEAR)}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <span aria-hidden className={SAAIT_DOT} />
          {t('saait')}
        </span>
      </div>
      <div className="grid grid-cols-7 gap-y-1 px-3 pt-3 text-center text-[0.65rem] tabular-nums">
        {WEEKDAYS[language].map((day, index) => (
          <span key={`${day}-${String(index)}`} className="pb-1 font-semibold text-muted">
            {day}
          </span>
        ))}
        {Array.from({ length: offset }, (_, index) => (
          <span key={`blank-${String(index)}`} />
        ))}
        {days.map((_, index) => {
          const day = index + 1;
          const isOpen = day === OPEN_DAY;

          return (
            <span
              key={day}
              className={`mx-auto flex size-7 flex-col items-center justify-center rounded-full ${isOpen ? 'bg-accent font-semibold text-accent-foreground' : ''}`}
            >
              {digitsIn(language, day)}
              {SAAIT_DAYS.has(day) && !isOpen && <span aria-hidden className={SAAIT_DOT} />}
            </span>
          );
        })}
      </div>
      <div className="mt-auto flex flex-col gap-2 border-t border-separator px-4 py-4">
        <span className="text-xs font-semibold">
          {digitsIn(language, OPEN_DAY)} {month}
        </span>
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-2 gap-y-1.5 text-[0.65rem]">
          <span />
          <span className="w-14 text-center text-muted">{t('morning')}</span>
          <span className="w-14 text-center text-muted">{t('evening')}</span>
          {OPEN_DAY_SLOTS.map(({ hall, morning, evening }, index) => (
            <div key={hall} className="arrive contents" style={arriveAfter(250 + index * 120)}>
              <span className="truncate text-xs font-medium">{hall}</span>
              {[morning, evening].map((slot, column) => (
                <span
                  key={column}
                  className={`w-14 rounded-md py-1 text-center whitespace-nowrap ${slot ? SLOT_STYLE[slot] : ''}`}
                >
                  {slot === null ? '' : t(slot)}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </PhoneFrame>
  );
}

const ROWS = [
  { day: 9, family: 'Shrestha family', occasion: 'wedding', hall: 'Grand Hall', due: 420_000 },
  { day: 10, family: 'Karki family', occasion: 'reception', hall: 'Shubha Hall', due: 0 },
  {
    day: 16,
    family: 'Bhattarai family',
    occasion: 'bratabandha',
    hall: 'Mangal Hall',
    due: 185_000,
  },
  { day: 17, family: 'Gurung family', occasion: 'wedding', hall: 'Shubha Hall', due: 360_000 },
] as const;

export type ForwardBookVisualProps = { className?: string };

/** The dashboard's forward book, redrawn: three figures over the next functions in the book. */
export function ForwardBookVisual({ className = '' }: ForwardBookVisualProps) {
  const t = useTranslations('marketing.palaces.book');
  const language = languageOf(useLocale());
  const month = bikramSambatMonth(MANGSIR, language);
  const rupees = (amount: number) => money(amount * 100, 'NPR');
  const figures = [
    { label: t('advances'), value: rupees(1_840_000) },
    { label: t('balance'), value: rupees(6_215_000) },
    { label: t('unsold'), value: digitsIn(language, 23) },
  ];

  return (
    <Frame className={className} title={t('eyebrow')}>
      <div aria-label={t('label')} role="group">
        <dl className="grid grid-cols-1 divide-y divide-separator border-b border-separator sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {figures.map(({ label, value }) => (
            <div key={label} className="flex flex-col gap-1 px-4 py-3">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-lg font-semibold whitespace-nowrap tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <ol className="divide-y divide-separator">
          {ROWS.map(({ day, family, occasion, hall, due }, index) => (
            <li
              key={family}
              className={`arrive grid grid-cols-[3.5rem_1fr_auto] items-baseline gap-3 px-4 py-2.5 text-sm ${index === 3 ? 'hidden sm:grid' : ''}`}
              style={arriveAfter(index * 110)}
            >
              <span className="text-xs text-muted tabular-nums">
                {digitsIn(language, day)} {month}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{family}</span>
                <span className="truncate text-xs text-muted">
                  {t(occasion)} · {hall}
                </span>
              </span>
              <span className="text-right text-xs whitespace-nowrap tabular-nums">
                {due === 0 ? t('held') : rupees(due)}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </Frame>
  );
}
