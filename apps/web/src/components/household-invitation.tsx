'use client';

import { CircleCheck, CircleExclamation, Clock, MapPin } from '@gravity-ui/icons';
import { Button, Chip, Label, NumberField, Paragraph, Skeleton } from '@heroui/react';
import {
  attempt,
  householdInvitationsControllerAnswer,
  householdInvitationsControllerView,
} from '@mela/api-client';
import {
  INVITE_TOKEN_HEADER,
  householdInvitationSchema,
  languageOf,
  type HouseholdInvitation,
} from '@mela/contracts';
import { EmptyState, Problem, PageTitle } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { browserApi } from '../lib/browser-api';
import { adDay, bsDay, shiftClock } from '../lib/palace-dates';
import { useProblemText } from '../lib/use-problem-text';

import { HouseholdPass } from './household-pass';
import { useFunctionWords } from './me/functions/function-words';
import { usePlaces } from './me/functions/use-places';

/** The link's key, from its fragment, which no server ever sees in a URL. */
const keyHeader = () => ({ [INVITE_TOKEN_HEADER]: window.location.hash.slice(1) });

type Loaded =
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'unreachable' }
  | { state: 'ready'; invitation: HouseholdInvitation };

type WhenProps = { invitation: HouseholdInvitation };

type PlannedPlaceProps = { planned: NonNullable<HouseholdInvitation['planned']> };

/** Where a function at home is (decision 1121): its ward and local level, or its setting. */
function PlannedPlace({ planned }: PlannedPlaceProps) {
  const words = useFunctionWords();
  const book = usePlaces();

  return <>{words.place(planned, book)}</>;
}

/** Where and when, the day in Bikram Sambat with its AD day beside it. */
function WhereAndWhen({ invitation }: WhenProps) {
  const language = languageOf(useLocale());
  const { date, hallName, shiftName, startMinute, endMinute, venueName, planned } = invitation;

  return (
    <div className="flex flex-col gap-1">
      {date && (
        <Paragraph className="text-xl font-semibold">
          {bsDay(date, language)}
          <span className="ms-2 text-base font-normal text-muted">{adDay(date, language)}</span>
        </Paragraph>
      )}
      <Paragraph className="flex flex-wrap items-center gap-x-2 text-muted" size="sm">
        <MapPin aria-hidden />
        {planned ? (
          <PlannedPlace planned={planned} />
        ) : (
          [venueName, hallName].filter(Boolean).join(', ')
        )}
        {shiftName && startMinute !== null && endMinute !== null && (
          <>
            <Clock aria-hidden className="ms-2" />
            {shiftName} ({shiftClock(startMinute, language)}–{shiftClock(endMinute, language)})
          </>
        )}
      </Paragraph>
    </div>
  );
}

type AnswerProps = {
  invitation: HouseholdInvitation;
  onAnswered: (next: HouseholdInvitation) => void;
};

/** How many are coming, from none to all invited, sent with one press; changeable until it closes. */
function Answer({ invitation, onAnswered }: AnswerProps) {
  const t = useTranslations('invitation');
  const language = languageOf(useLocale());
  const problemText = useProblemText();
  const { householdId } = useParams<{ householdId: string }>();
  const [count, setCount] = useState(invitation.rsvp ?? invitation.invited);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);
  const [isSaved, setSaved] = useState(false);

  async function send() {
    setPending(true);
    setProblem(null);

    const result = await attempt(() =>
      householdInvitationsControllerAnswer({
        client: browserApi,
        path: { householdId },
        headers: keyHeader(),
        body: { count },
      }),
    );

    setPending(false);

    if (result.ok) {
      setSaved(true);
      onAnswered(householdInvitationSchema.parse(result.data));
    } else {
      setProblem(problemText(result));
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-separator p-4">
      <NumberField maxValue={invitation.invited} minValue={0} value={count} onChange={setCount}>
        <Label className="text-base font-medium">{t('howMany')}</Label>
        <NumberField.Group>
          <NumberField.DecrementButton />
          <NumberField.Input className="w-20 text-center text-lg" />
          <NumberField.IncrementButton />
        </NumberField.Group>
      </NumberField>
      <Paragraph className="text-muted" size="sm">
        {t('upTo', { invited: invitation.invited })}
      </Paragraph>
      {problem && <Problem message={problem} />}
      {isSaved && (
        <Chip className="self-start" color="success" size="lg" variant="soft">
          <CircleCheck aria-hidden />
          {t('saved', { count: invitation.rsvp ?? count })}
        </Chip>
      )}
      <Button fullWidth isPending={isPending} size="lg" onPress={() => void send()}>
        {t('save')}
      </Button>
      {invitation.guaranteeBy && (
        <Paragraph className="text-center text-muted" size="xs">
          {t('change', { day: bsDay(invitation.guaranteeBy, language) })}
        </Paragraph>
      )}
    </div>
  );
}

/**
 * A household's invitation (doc 22, P2b; decision 927), opened from the link the family sent in
 * Viber, WhatsApp or an SMS, in Nepali: whose function, where and when, and how many of them are
 * coming. No account and no code: the link's key opens this one household's answer and nothing
 * else of the family's.
 */
export function HouseholdInvitationView() {
  const t = useTranslations('invitation');
  const occasions = useTranslations('family.occasion');
  const kinds = useTranslations('functions.kind');
  const { householdId } = useParams<{ householdId: string }>();
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    void attempt(() =>
      householdInvitationsControllerView({
        client: browserApi,
        path: { householdId },
        headers: keyHeader(),
      }),
    ).then((result) => {
      if (result.ok) {
        setLoaded({ state: 'ready', invitation: householdInvitationSchema.parse(result.data) });

        return;
      }

      const isRefused = result.status !== null && result.status < 500;

      setLoaded({ state: isRefused ? 'missing' : 'unreachable' });
    });
  }, [householdId, tries]);

  if (loaded.state === 'loading') {
    return <Skeleton aria-label={t('loading')} className="h-96 w-full rounded-2xl" />;
  }

  if (loaded.state !== 'ready') {
    return (
      <EmptyState
        action={
          loaded.state === 'unreachable' && (
            <Button
              variant="secondary"
              onPress={() => {
                setTries((count) => count + 1);
              }}
            >
              {t('retry')}
            </Button>
          )
        }
        icon={CircleExclamation}
        title={t(loaded.state === 'missing' ? 'missing' : 'unreachable')}
      >
        {loaded.state === 'missing' && t('missingHint')}
      </EmptyState>
    );
  }

  const { invitation } = loaded;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Paragraph className="text-muted" size="sm">
          {t('dear', { household: invitation.householdName })}
        </Paragraph>
        <PageTitle density="public">
          {invitation.planned
            ? t('toFunction', { function: invitation.familyName || kinds(invitation.planned.kind) })
            : t('from', { family: invitation.familyName })}
        </PageTitle>
        <Chip className="self-start" size="sm" variant="soft">
          {invitation.planned ? kinds(invitation.planned.kind) : occasions(invitation.occasion)}
        </Chip>
      </div>
      <WhereAndWhen invitation={invitation} />
      {invitation.pass && (
        <HouseholdPass householdName={invitation.householdName} pass={invitation.pass} />
      )}
      {invitation.isOpen ? (
        <Answer
          invitation={invitation}
          onAnswered={(next) => {
            setLoaded({ state: 'ready', invitation: next });
          }}
        />
      ) : (
        <div className="flex flex-col gap-2 rounded-2xl border border-separator p-4">
          {invitation.rsvp !== null && (
            <Paragraph className="font-medium">
              {t('yourAnswer', { count: invitation.rsvp })}
            </Paragraph>
          )}
          <Paragraph className="text-muted" size="sm">
            {t('closed')}
          </Paragraph>
        </div>
      )}
    </div>
  );
}
