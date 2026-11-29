'use client';

import { Paragraph } from '@heroui/react';
import { languageOf, type Headcount } from '@mela/contracts';
import { bsDate, digitsIn } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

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
          {t('coming', { coming, shownComing: digitsIn(coming, language) })}
        </span>
        <span className="ms-2 text-muted">
          {t('ofInvited', { invited, shownInvited: digitsIn(invited, language) })}
        </span>
      </Paragraph>
      <Paragraph className="text-muted" size="sm">
        {t('awaiting', {
          awaiting,
          people: awaitingInvited,
          shownAwaiting: digitsIn(awaiting, language),
          shownPeople: digitsIn(awaitingInvited, language),
        })}
      </Paragraph>
      {guaranteeBy && (
        <Paragraph size="sm">
          {t(isOpen ? 'guaranteeBy' : 'closed', { day: bsDate(guaranteeBy, language) })}
        </Paragraph>
      )}
      {arrived !== null && (
        <Paragraph className="font-medium" size="sm">
          {t('arrived', {
            arrived,
            coming,
            shownArrived: digitsIn(arrived, language),
            shownComing: digitsIn(coming, language),
          })}
        </Paragraph>
      )}
    </div>
  );
}
