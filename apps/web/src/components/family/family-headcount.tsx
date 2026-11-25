'use client';

import { Paragraph } from '@heroui/react';
import { languageOf, type Headcount } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';

import { bsDay, digits } from '../../lib/palace-dates';

export type FamilyHeadcountProps = { headcount: Headcount };

/**
 * The expected headcount (P2b): the people the households said are coming, of those invited,
 * who is yet to answer, and the day the venue needs the final count; on the night, those the door
 * has let in on the households' passes (P2c). Every reader of the page sees it, and the venue sees
 * the same figures (rule 4).
 */
export function FamilyHeadcount({ headcount }: FamilyHeadcountProps) {
  const t = useTranslations('family.guests');
  const language = languageOf(useLocale());
  const { coming, invited, awaiting, awaitingInvited, guaranteeBy, isOpen, arrived } = headcount;

  return (
    <div className="flex flex-col gap-1">
      <Paragraph>
        <span className="text-2xl font-semibold tabular-nums">
          {t('coming', { coming, shownComing: digits(coming, language) })}
        </span>
        <span className="ms-2 text-muted">
          {t('ofInvited', { invited, shownInvited: digits(invited, language) })}
        </span>
      </Paragraph>
      <Paragraph className="text-muted" size="sm">
        {t('awaiting', {
          awaiting,
          people: awaitingInvited,
          shownAwaiting: digits(awaiting, language),
          shownPeople: digits(awaitingInvited, language),
        })}
      </Paragraph>
      {guaranteeBy && (
        <Paragraph size="sm">
          {t(isOpen ? 'guaranteeBy' : 'closed', { day: bsDay(guaranteeBy, language) })}
        </Paragraph>
      )}
      {arrived !== null && (
        <Paragraph className="font-medium" size="sm">
          {t('arrived', {
            arrived,
            coming,
            shownArrived: digits(arrived, language),
            shownComing: digits(coming, language),
          })}
        </Paragraph>
      )}
    </div>
  );
}
