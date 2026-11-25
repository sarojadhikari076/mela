'use client';

import { ArrowLeft, CircleExclamation, Pencil } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import {
  attempt,
  occasionsControllerCancel,
  occasionsControllerRead,
  occasionsControllerUpdate,
} from '@mela/api-client';
import { familyFailure } from '@mela/buyer-core';
import { occasionCan, occasionSchema, type Occasion } from '@mela/contracts';
import { ConfirmSheet, EmptyState, FormSheet } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';

import { Link } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { familyHeaders } from '../family/family-session';
import { useFamilyData, type FamilyLoaded } from '../family/use-family-data';

import { CeremonyList } from './ceremony-list';
import { CohostNote } from './cohost-note';
import { FunctionHeading } from './function-card';
import { FunctionForm, type FunctionDetails } from './function-form';
import { FunctionGuests } from './function-guests';
import { useFunctionWords } from './function-words';
import { FunctionsGate, FunctionsLoading, FunctionsUnreachable } from './functions-page';
import { MoneyCard } from './money-card';
import { PeopleCard } from './people-card';
import { PlanCard } from './plan-card';
import { usePlaces } from './use-places';

type CancelSheetProps = {
  occasion: Occasion;
  token: string;
  onClose: () => void;
  onCancelled: () => void;
};

/** The host's alone: asked once, since a cancelled function stays as it ended. */
function CancelSheet({ occasion, token, onClose, onCancelled }: CancelSheetProps) {
  const t = useTranslations('functions.page');
  const words = useFunctionWords();
  const [isCancelling, setCancelling] = useState(false);

  const cancel = async () => {
    setCancelling(true);
    await attempt(() =>
      occasionsControllerCancel({
        client: browserApi,
        headers: familyHeaders(token),
        path: { occasionId: occasion.id },
      }),
    );
    setCancelling(false);
    onCancelled();
  };

  return (
    <ConfirmSheet
      cancel={t('keep')}
      confirm={t('cancelFunction')}
      isPending={isCancelling}
      status="danger"
      title={t('cancelTitle', { name: words.name(occasion) })}
      onClose={onClose}
      onConfirm={() => void cancel()}
    >
      <Paragraph>{t('cancelBody')}</Paragraph>
    </ConfirmSheet>
  );
}

type FunctionViewProps = { occasion: Occasion; token: string; onChanged: () => void };

/** The plan, the ceremonies, the vendors and money, and the people, each for who may see it. */
function FunctionCards({ occasion, token, onChanged }: FunctionViewProps) {
  const canPlan = occasion.status === 'PLANNING' && occasionCan(occasion.access, 'PLAN');
  const seesVendors =
    occasionCan(occasion.access, 'VENDORS') || occasionCan(occasion.access, 'MONEY');

  return (
    <>
      <PlanCard occasion={occasion} token={token} />
      <CeremonyList canEdit={canPlan} occasion={occasion} token={token} onChanged={onChanged} />
      <FunctionGuests occasion={occasion} token={token} />
      {seesVendors && <MoneyCard occasion={occasion} token={token} />}
      <FunctionPeople occasion={occasion} token={token} />
    </>
  );
}

/**
 * The host manages co-hosts; a co-host sees who they are and may leave. A palace booking's
 * function takes its people from the booking's page, where the family trusts them (1113).
 */
function FunctionPeople({ occasion, token }: Pick<FunctionViewProps, 'occasion' | 'token'>) {
  const t = useTranslations('functions.people');

  if (occasion.venueBooked) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Paragraph className="text-muted" size="sm">
          {t('onBooking')}
        </Paragraph>
        <Link className="text-sm" href="/f">
          {t('openBookings')}
        </Link>
      </div>
    );
  }

  return occasion.access.role === 'HOST' ? (
    <PeopleCard occasion={occasion} token={token} />
  ) : (
    <CohostNote occasion={occasion} token={token} />
  );
}

/**
 * Saves a function's details. A palace booking's day and place are the venue's (decision 1112),
 * and the budget is the money's (1113): neither is sent by a member who may not set it.
 */
function useDetailsSaver(occasion: Occasion, token: string, onSaved: () => void) {
  const problemText = useProblemText();
  const seesMoney = occasionCan(occasion.access, 'MONEY');

  return async ({
    kind: _kind,
    date,
    setting,
    place,
    budgetMinor,
    ...rest
  }: FunctionDetails): Promise<string | null> => {
    const change = {
      ...rest,
      ...(!occasion.venueBooked && { date, setting, place }),
      ...(seesMoney && { budgetMinor }),
    };
    const result = await attempt(() =>
      occasionsControllerUpdate({
        client: browserApi,
        headers: familyHeaders(token),
        path: { occasionId: occasion.id },
        body: change,
      }),
    );

    if (!result.ok) {
      return problemText(result);
    }

    onSaved();

    return null;
  };
}

/** One function: what, when and where, its ceremonies, and for the host, changing or cancelling. */
function FunctionView({ occasion, token, onChanged }: FunctionViewProps) {
  const t = useTranslations('functions');
  const book = usePlaces();
  const [sheet, setSheet] = useState<'details' | 'cancel' | null>(null);
  const isPlanning = occasion.status === 'PLANNING';
  const canPlan = isPlanning && occasionCan(occasion.access, 'PLAN');
  const canCancel = isPlanning && occasionCan(occasion.access, 'MEMBERS');
  const seesMoney = occasionCan(occasion.access, 'MONEY');
  const saveDetails = useDetailsSaver(occasion, token, () => {
    setSheet(null);
    onChanged();
  });

  return (
    <div className="flex flex-col gap-5">
      <Link className="flex items-center gap-1.5 self-start text-sm" href="/functions">
        <ArrowLeft aria-hidden />
        {t('back')}
      </Link>
      <FunctionHeading book={book} occasion={occasion}>
        <div className="flex flex-wrap items-center gap-3">
          {occasion.access.role === 'HOST' && (
            <Paragraph className="text-muted" size="sm">
              {t('page.host')}
            </Paragraph>
          )}
          {canPlan && (
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                setSheet('details');
              }}
            >
              <Pencil aria-hidden />
              {t('page.edit')}
            </Button>
          )}
        </div>
      </FunctionHeading>
      <FunctionCards occasion={occasion} token={token} onChanged={onChanged} />
      {canCancel && (
        <Button
          className="self-start"
          size="sm"
          variant="tertiary"
          onPress={() => {
            setSheet('cancel');
          }}
        >
          {t('page.cancelFunction')}
        </Button>
      )}
      {sheet === 'details' && (
        <FormSheet
          title={t('page.edit')}
          onClose={() => {
            setSheet(null);
          }}
        >
          <FunctionForm
            initial={occasion}
            isKindFixed
            isVenueBooked={occasion.venueBooked}
            seesMoney={seesMoney}
            submitLabel={t('form.save')}
            onSubmit={saveDetails}
          />
        </FormSheet>
      )}
      {sheet === 'cancel' && (
        <CancelSheet
          occasion={occasion}
          token={token}
          onClose={() => {
            setSheet(null);
          }}
          onCancelled={() => {
            setSheet(null);
            onChanged();
          }}
        />
      )}
    </div>
  );
}

/**
 * `/ne/functions/<id>`: one function, opened by the number's proof on this phone; a function the
 * number doesn't belong to looks like one that isn't there (ADR 0013).
 */
export function FunctionPage() {
  const t = useTranslations('functions');
  const { occasionId } = useParams<{ occasionId: string }>();
  const load = useCallback(
    async (token: string): Promise<FamilyLoaded<Occasion>> => {
      const result = await attempt(() =>
        occasionsControllerRead({
          client: browserApi,
          path: { occasionId },
          headers: familyHeaders(token),
        }),
      );

      return result.ok
        ? { state: 'ready', data: occasionSchema.parse(result.data) }
        : { state: familyFailure(result.status) };
    },
    [occasionId],
  );
  const { token, loaded, proved, reload, signOut } = useFamilyData(load);

  switch (loaded.state) {
    case 'loading':
      return <FunctionsLoading />;
    case 'gate':
      return <FunctionsGate title={t('gate.title')} onProved={proved} />;
    case 'unreachable':
      return <FunctionsUnreachable onRetry={reload} />;
    case 'missing':
      return (
        <EmptyState
          action={
            <Button variant="secondary" onPress={signOut}>
              <ArrowLeft aria-hidden />
              {t('gate.back')}
            </Button>
          }
          icon={CircleExclamation}
          title={t('missing')}
        />
      );
    case 'ready':
      return <FunctionView occasion={loaded.data} token={token ?? ''} onChanged={reload} />;
  }
}
