'use client';

import { Clock, MapPin, Plus } from '@gravity-ui/icons';
import { Button, Heading } from '@heroui/react';
import {
  attempt,
  occasionsControllerAddCeremony,
  occasionsControllerChangeCeremony,
  occasionsControllerRemoveCeremony,
} from '@mela/api-client';
import type { Ceremony, CeremonyInput, Occasion } from '@mela/contracts';
import { FormSheet } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { familyHeaders } from '../family/family-session';

import { CeremonyForm } from './ceremony-form';
import { useFunctionWords } from './function-words';
import { ROW_BUTTON } from './plan-task-row';

type CeremonyRowProps = { ceremony: Ceremony; canEdit: boolean; onEdit: () => void };

/** A ceremony's day in Bikram Sambat, its time and place, each line only when there is one. */
function CeremonyRow({ ceremony, canEdit, onEdit }: CeremonyRowProps) {
  const t = useTranslations('functions.page');
  const words = useFunctionWords();
  const { date, startMinute, endMinute, place } = ceremony;
  const name = words.ceremonyName(ceremony);
  const time =
    startMinute === null
      ? null
      : endMinute === null
        ? words.clock(startMinute)
        : `${words.clock(startMinute)}–${words.clock(endMinute)}`;

  const body = (
    <>
      <span className="block text-base font-semibold">{name}</span>
      <span className={`block text-sm ${date ? '' : 'text-muted'}`}>
        {date ? (
          <>
            {words.bsDay(date)}
            <span className="ms-2 text-muted">{words.adDay(date)}</span>
          </>
        ) : (
          t('noCeremonyDay')
        )}
      </span>
      {(time ?? place) && (
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted">
          {time && (
            <span className="flex items-baseline gap-1.5 whitespace-nowrap">
              <Clock aria-hidden className="size-3.5 translate-y-0.5" />
              {time}
            </span>
          )}
          {place && (
            <span className="flex min-w-0 items-baseline gap-1.5">
              <MapPin aria-hidden className="size-3.5 shrink-0 translate-y-0.5" />
              {place}
            </span>
          )}
        </span>
      )}
    </>
  );

  return (
    <li className="flex py-3.5 first:pt-0 last:pb-0">
      {canEdit ? (
        <button
          aria-label={t('editCeremony', { name })}
          className={ROW_BUTTON}
          type="button"
          onClick={onEdit}
        >
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col gap-1">{body}</div>
      )}
    </li>
  );
}

type Editing = { ceremony: Ceremony | null } | null;

export type CeremonyListProps = {
  occasion: Occasion;
  token: string;
  canEdit: boolean;
  onChanged: () => void;
};

/** The function's ceremonies, in order, each opening its own short form to change or remove it. */
export function CeremonyList({ occasion, token, canEdit, onChanged }: CeremonyListProps) {
  const t = useTranslations('functions');
  const words = useFunctionWords();
  const problemText = useProblemText();
  const [editing, setEditing] = useState<Editing>(null);
  const path = { occasionId: occasion.id };
  const headers = familyHeaders(token);

  const finished = (result: Awaited<ReturnType<typeof attempt>>) => {
    if (!result.ok) {
      return problemText(result);
    }

    setEditing(null);
    onChanged();

    return null;
  };

  const save = async (input: CeremonyInput, ceremony: Ceremony | null) =>
    finished(
      await attempt(() =>
        ceremony
          ? occasionsControllerChangeCeremony({
              client: browserApi,
              headers,
              path: { ...path, ceremonyId: ceremony.id },
              body: input,
            })
          : occasionsControllerAddCeremony({ client: browserApi, headers, path, body: input }),
      ),
    );

  const remove = async (ceremony: Ceremony) => {
    finished(
      await attempt(() =>
        occasionsControllerRemoveCeremony({
          client: browserApi,
          headers,
          path: { ...path, ceremonyId: ceremony.id },
        }),
      ),
    );
  };

  return (
    <section
      aria-labelledby="ceremonies-title"
      className="flex flex-col gap-4 rounded-2xl border border-separator bg-surface p-5 text-surface-foreground sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <Heading className="text-lg font-semibold" id="ceremonies-title" level={2}>
          {t('page.ceremonies')}
        </Heading>
        {canEdit && (
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setEditing({ ceremony: null });
            }}
          >
            <Plus aria-hidden />
            {t('page.addCeremony')}
          </Button>
        )}
      </div>
      <ul className="flex flex-col divide-y divide-separator">
        {occasion.ceremonies.map((ceremony) => (
          <CeremonyRow
            key={ceremony.id}
            canEdit={canEdit}
            ceremony={ceremony}
            onEdit={() => {
              setEditing({ ceremony });
            }}
          />
        ))}
      </ul>
      {editing && (
        <FormSheet
          title={
            editing.ceremony
              ? t('page.editCeremony', { name: words.ceremonyName(editing.ceremony) })
              : t('page.addCeremony')
          }
          onClose={() => {
            setEditing(null);
          }}
        >
          <CeremonyForm
            ceremony={editing.ceremony ?? undefined}
            submitLabel={t('form.save')}
            onRemove={
              editing.ceremony ? () => void remove(editing.ceremony as Ceremony) : undefined
            }
            onSubmit={(input) => save(input, editing.ceremony)}
          />
        </FormSheet>
      )}
    </section>
  );
}
