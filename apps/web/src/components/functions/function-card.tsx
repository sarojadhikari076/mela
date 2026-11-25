'use client';

import { Calendar, MapPin, Persons } from '@gravity-ui/icons';
import { Chip, Heading, Paragraph } from '@heroui/react';
import type { OccasionStatus, OccasionSummary } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { useFunctionWords } from './function-words';
import type { PlaceBook } from './use-places';

/** Planning is the ordinary state, so it is quiet; red is kept for a cancelled one. */
const STATUS_COLORS: Readonly<Record<OccasionStatus, 'default' | 'success' | 'danger'>> = {
  PLANNING: 'default',
  DONE: 'success',
  CANCELLED: 'danger',
};

export type FunctionHeadingProps = {
  occasion: OccasionSummary;
  book: PlaceBook | null;
  /** 1 on the function's own page; 2 for each function in the list. */
  level?: 1 | 2;
  children?: ReactNode;
};

/** What and whose, when in Bikram Sambat with the AD day beside it, where, and how big. */
export function FunctionHeading({ occasion, book, level = 1, children }: FunctionHeadingProps) {
  const t = useTranslations('functions');
  const words = useFunctionWords();
  const { date, guestEstimate, budgetMinor } = occasion;
  const size = [
    guestEstimate === null ? null : words.guests(guestEstimate),
    budgetMinor === null ? null : t('page.budget', { amount: words.budget(budgetMinor) }),
  ].filter((part) => part !== null);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Chip size="sm" variant="soft">
            {t(`kind.${occasion.kind}`)}
          </Chip>
          <Chip color={STATUS_COLORS[occasion.status]} size="sm" variant="soft">
            {t(`status.${occasion.status}`)}
          </Chip>
        </div>
        <Heading
          className={level === 1 ? 'text-2xl text-balance sm:text-3xl' : 'text-lg font-semibold'}
          level={level}
        >
          {words.name(occasion)}
        </Heading>
      </div>
      <div className="flex flex-col gap-1.5">
        <Paragraph className="flex items-baseline gap-2">
          <Calendar aria-hidden className="size-4 shrink-0 translate-y-0.5 text-muted" />
          {date === null ? (
            <span className="text-muted">{t('page.noDay')}</span>
          ) : (
            <span className={level === 1 ? 'text-lg font-semibold' : 'font-semibold'}>
              {words.bsDay(date)}
              <span className="ms-2 text-sm font-normal text-muted">{words.adDay(date)}</span>
            </span>
          )}
        </Paragraph>
        <Paragraph className="flex items-baseline gap-2 text-muted" size="sm">
          <MapPin aria-hidden className="size-4 shrink-0 translate-y-0.5" />
          {words.place(occasion, book)}
        </Paragraph>
        {size.length > 0 && (
          <Paragraph className="flex items-baseline gap-2 text-muted" size="sm">
            <Persons aria-hidden className="size-4 shrink-0 translate-y-0.5" />
            {size.join(' · ')}
          </Paragraph>
        )}
      </div>
      {children}
    </div>
  );
}
