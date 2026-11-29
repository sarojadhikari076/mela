'use client';

import { ArrowRight, Gift, Persons, Ticket } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { occasionsControllerList } from '@mela/api-client';
import { occasionListSchema, type OccasionSummary } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import type { ComponentType, ReactNode, SVGProps } from 'react';

import { browserApi } from '../../../lib/browser-api';
import { AppLink } from '../../app-link';
import { FUNCTION_CARD, ROW_LINK, ROW_LIST } from '../functions/function-card-class';
import { useFunctionWords } from '../functions/function-words';
import { InvitationRow } from '../invitations/invitation-row';
import { isAwaiting, useInvitations } from '../invitations/use-invitations';
import { useMe } from '../shell/me-session';
import { ButtonLink, TextLink } from '../ui/links';
import { PageHeader } from '../ui/page-header';
import { useRead } from '../use-read';

import { NameStep } from './name-step';

/** How many of each Home lists before "See all". */
const SHOWN = 3;

type SectionProps = { title: string; all: { href: string; label: string }; children: ReactNode };

/** A titled list on Home with the way to the whole of it. */
function Section({ title, all, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Heading className="text-lg font-semibold" level={2}>
          {title}
        </Heading>
        <TextLink className="text-sm" href={all.href}>
          {all.label}
        </TextLink>
      </div>
      {children}
    </section>
  );
}

type ComingUpProps = { functions: readonly OccasionSummary[] };

/** The next functions in planning, each opening its console. */
function ComingUp({ functions }: ComingUpProps) {
  const t = useTranslations('me.home');
  const words = useFunctionWords();
  const names = useTranslations('functions');

  return (
    <Section all={{ href: '/me/functions', label: t('allFunctions') }} title={t('comingUp')}>
      <ul className={ROW_LIST}>
        {functions.map((occasion) => (
          <li key={occasion.id}>
            <AppLink className={ROW_LINK} href={`/me/functions/${occasion.id}`}>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold">{words.name(occasion)}</span>
                <span className="text-sm text-muted">
                  {occasion.date === null
                    ? names('list.noDay')
                    : `${words.bsDay(occasion.date)} · ${words.adDay(occasion.date)}`}
                </span>
              </span>
              <ArrowRight aria-hidden className="shrink-0 text-muted" />
            </AppLink>
          </li>
        ))}
      </ul>
    </Section>
  );
}

type StartCardProps = {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  lead: string;
  action: ReactNode;
};

/** One thing a person comes to Mela to do, with the way to start it. */
function StartCard({ icon: Icon, title, lead, action }: StartCardProps) {
  return (
    <li className={`${FUNCTION_CARD} flex flex-col`}>
      <Icon aria-hidden className="size-6 text-muted" />
      <div className="flex grow flex-col gap-1">
        <Heading className="text-base font-semibold" level={3}>
          {title}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {lead}
        </Paragraph>
      </div>
      <div>{action}</div>
    </li>
  );
}

/**
 * `/me`'s Home (ADR 0015): where a signed-in person lands. It asks a new account its name, then
 * shows what is next, the invitations waiting for an answer and the functions coming up, and the
 * ways to start: planning a function, the contacts to invite, something to go to.
 */
export function MeHome() {
  const t = useTranslations('me.home');
  const { session } = useMe();
  const name = session.user.name.trim();
  const invitations = useInvitations();
  const functions = useRead(
    'functions',
    () => occasionsControllerList({ client: browserApi }),
    (data) => occasionListSchema.parse(data).occasions,
  );
  const awaiting = (invitations.data ?? []).filter(isAwaiting).slice(0, SHOWN);
  const comingUp = (functions.data ?? [])
    .filter(({ status }) => status === 'PLANNING')
    .slice(0, SHOWN);

  return (
    <>
      <PageHeader
        description={t('lead')}
        title={name === '' ? t('welcome') : t('namaste', { name: name.split(' ')[0] ?? name })}
      />
      {name === '' && <NameStep />}
      {awaiting.length > 0 && (
        <Section
          all={{ href: '/me/invitations', label: t('allInvitations') }}
          title={t('awaiting')}
        >
          <ul className={ROW_LIST}>
            {awaiting.map((invitation) => (
              <InvitationRow key={invitation.householdId} invitation={invitation} />
            ))}
          </ul>
        </Section>
      )}
      {comingUp.length > 0 && <ComingUp functions={comingUp} />}
      <section aria-labelledby="me-start" className="flex flex-col gap-3">
        <Heading className="text-lg font-semibold" id="me-start" level={2}>
          {t('start')}
        </Heading>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StartCard
            action={<ButtonLink href="/me/functions/new">{t('plan')}</ButtonLink>}
            icon={Gift}
            lead={t('planLead')}
            title={t('planTitle')}
          />
          <StartCard
            action={
              <ButtonLink href="/me/contacts" variant="secondary">
                {t('contacts')}
              </ButtonLink>
            }
            icon={Persons}
            lead={t('contactsLead')}
            title={t('contactsTitle')}
          />
          <StartCard
            action={
              <ButtonLink href="/events" variant="secondary">
                {t('events')}
              </ButtonLink>
            }
            icon={Ticket}
            lead={t('eventsLead')}
            title={t('eventsTitle')}
          />
        </ul>
      </section>
    </>
  );
}
