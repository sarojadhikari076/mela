import { Calendar, CircleExclamation, MapPin } from '@gravity-ui/icons';
import { Card, Chip, Heading, Paragraph } from '@heroui/react';
import type { Language, PublicInvitation } from '@mela/contracts';
import { PageTitle } from '@mela/ui';
import { getTranslations } from 'next-intl/server';

import { adDay, bsDay } from '../../lib/palace-dates';
import { ButtonLink } from '../me/ui/links';

import { InvitedPlace } from './invited-place';

export type PublicInvitationViewProps = { invitation: PublicInvitation; language: Language };

/** "Ward 4's puja" or the family's own title, as the invitation's heading names it. */
export async function invitationName({ function: invited }: PublicInvitation): Promise<string> {
  const t = await getTranslations('functions');

  return invited.name.trim() === '' ? t(`kind.${invited.kind}`) : invited.name;
}

/**
 * A function's public invitation (ADR 0015), as anyone the family shared it with sees it: what it
 * is, the day and the place, and nothing of its guests, people or money. Beside it, the two ways
 * on from a shared link that make Mela travel: the app that keeps a guest's invitations, and
 * planning one's own function.
 */
export async function PublicInvitationView({ invitation, language }: PublicInvitationViewProps) {
  const t = await getTranslations('invite');
  const kinds = await getTranslations('functions');
  const { function: invited, status } = invitation;
  const name = await invitationName(invitation);
  const isTitled = invited.name.trim() !== '';

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-5 p-6">
        <div className="flex flex-col gap-2">
          <Paragraph className="text-sm font-medium text-muted">{t('eyebrow')}</Paragraph>
          <PageTitle density="public">{name}</PageTitle>
          {isTitled && (
            <div>
              <Chip size="sm" variant="secondary">
                {kinds(`kind.${invited.kind}`)}
              </Chip>
            </div>
          )}
        </div>
        <dl className="flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <dt className="pt-0.5">
              <Calendar aria-hidden className="size-5 text-muted" />
              <span className="sr-only">{t('day')}</span>
            </dt>
            <dd className="flex flex-col">
              {invited.date === null ? (
                <span>{t('dayToCome')}</span>
              ) : (
                <>
                  <span className="text-lg font-semibold">{bsDay(invited.date, language)}</span>
                  <span className="text-sm text-muted">{adDay(invited.date, language)}</span>
                </>
              )}
            </dd>
          </div>
          <div className="flex items-start gap-3">
            <dt className="pt-0.5">
              <MapPin aria-hidden className="size-5 text-muted" />
              <span className="sr-only">{t('place')}</span>
            </dt>
            <dd>{invited.venueName ?? <InvitedPlace invited={invited} />}</dd>
          </div>
        </dl>
        {status === 'PLANNING' ? (
          <Paragraph className="text-muted" size="sm">
            {t('ownLink')}
          </Paragraph>
        ) : (
          <Paragraph className="flex items-start gap-2 text-muted" size="sm">
            <CircleExclamation aria-hidden className="mt-0.5 size-4 shrink-0" />
            {status === 'CANCELLED' ? t('cancelled') : t('done')}
          </Paragraph>
        )}
      </Card>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="gap-3 p-5">
          <Heading className="text-base font-semibold" level={2}>
            {t('appTitle')}
          </Heading>
          <Paragraph className="grow text-muted" size="sm">
            {t('appLead')}
          </Paragraph>
          <ButtonLink className="self-start" href="/app" variant="secondary">
            {t('appAction')}
          </ButtonLink>
        </Card>
        <Card className="gap-3 p-5">
          <Heading className="text-base font-semibold" level={2}>
            {t('planTitle')}
          </Heading>
          <Paragraph className="grow text-muted" size="sm">
            {t('planLead')}
          </Paragraph>
          <ButtonLink className="self-start" href="/me/functions/new" variant="secondary">
            {t('planAction')}
          </ButtonLink>
        </Card>
      </div>
    </div>
  );
}
