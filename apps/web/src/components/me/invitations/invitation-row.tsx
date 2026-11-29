'use client';

import { ChevronRight } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type { AccountInvitation } from '@mela/contracts';
import { digitsIn } from '@mela/i18n';
import { useTranslations } from 'next-intl';

import { ROW_LINK } from '../functions/function-card-class';
import { useFunctionWords } from '../functions/function-words';
import { usePlaces } from '../functions/use-places';

export type InvitationRowProps = { invitation: AccountInvitation };

/**
 * One invitation: the function, its day in Bikram Sambat and AD, where, and the household's
 * answer so far. It opens the household's own invitation page, as the link the family sent would,
 * where the answer is given and the pass is kept.
 */
export function InvitationRow({ invitation }: InvitationRowProps) {
  const t = useTranslations('me.invitations');
  const functions = useTranslations('functions');
  const words = useFunctionWords();
  const book = usePlaces();
  const { function: invited, rsvp, link } = invitation;
  const name = invited.name || functions(`kind.${invited.kind}`);
  const day =
    invited.date === null
      ? functions('list.noDay')
      : `${words.bsDay(invited.date)} · ${words.adDay(invited.date)}`;
  const where = invited.venueName ?? words.place(invited, book);

  return (
    <li>
      {/* A plain link: its key is in the fragment, which never reaches a server. */}
      <a className={ROW_LINK} href={link}>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold">{name}</span>
          <span className="text-sm text-muted">{`${day} · ${where}`}</span>
          <span className="pt-1">
            <Chip size="sm" variant={rsvp === null ? 'primary' : 'soft'}>
              {rsvp === null
                ? t('awaiting')
                : rsvp === 0
                  ? t('notComing')
                  : t('coming', { count: rsvp, shown: digitsIn(rsvp, words.language) })}
            </Chip>
          </span>
        </span>
        <ChevronRight aria-hidden className="shrink-0 text-muted" />
      </a>
    </li>
  );
}
