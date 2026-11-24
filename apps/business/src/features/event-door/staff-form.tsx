import type { EventStaffList, GateView } from '@mela/contracts';
import { Icon } from '@mela/native/ui/icon';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { ChoicesField } from '../../shared/choices-field';
import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormGroup, Notice } from '../../shared/form-parts';

import type { TeamMember } from './door-screen';

type Candidate = EventStaffList['candidates'][number];

type StaffValues = { userId: string; gateIds: string[] };

export type StaffFormProps = {
  /** The person whose gates change, or null to add someone. */
  person: TeamMember | null;
  /** Who could be added: members not on the event yet whose place is the account's to give. */
  candidates: readonly Candidate[];
  gates: readonly GateView[];
  /** Null once saved, else why not. */
  onSave: (userId: string, gateIds: string[]) => Promise<string | null>;
  /** Asks first, then takes them off the event; only for someone on it. */
  onRemove: () => void;
  isBusy: boolean;
};

type WhoProps = {
  control: Control<StaffValues>;
  candidates: readonly Candidate[];
};

/** Who to add, by name, as a row of the group. */
function Who({ control, candidates }: WhoProps) {
  const t = useTranslations('eventDoor.staffForm');

  return (
    <ChoiceField
      control={control}
      isOpenEnded
      label={t('who')}
      name="userId"
      options={candidates.map(({ userId, name }) => ({ value: userId, label: name }))}
    />
  );
}

type WhoAndGatesProps = WhoProps & {
  isNew: boolean;
  /** The gates to choose from; none where the role isn't limited by gates. */
  gates: readonly GateView[];
  role: Candidate['role'] | undefined;
};

/** The one group: who to add, if new, and which gates, if door staff; the role under it. */
function WhoAndGates({ control, candidates, isNew, gates, role }: WhoAndGatesProps) {
  const t = useTranslations('eventDoor.staffForm');
  const roles = useTranslations('roles');
  const team = useTranslations('eventDoor.team');

  if (!isNew && gates.length === 0) {
    return null;
  }

  return (
    <FormGroup footer={role === undefined ? undefined : roles(role)}>
      {isNew && <Who candidates={candidates} control={control} />}
      {gates.length > 0 && (
        <ChoicesField
          control={control}
          description={t('gatesHint')}
          label={t('gates')}
          name="gateIds"
          noneLabel={team('anyGate')}
          options={gates.map(({ id, name }) => ({ value: id, label: name }))}
        />
      )}
    </FormGroup>
  );
}

/**
 * Puts an event manager on the event, or door staff at chosen gates or any, as the dashboard's
 * drawer; and for someone on it, changes their gates or takes them off. Who and which gates are
 * rows of one group, the role they'd have said under it (decision 1080).
 */
export function StaffForm({ person, candidates, gates, onSave, onRemove, isBusy }: StaffFormProps) {
  const t = useTranslations('eventDoor.staffForm');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<StaffValues>({
    defaultValues: person
      ? { userId: person.userId, gateIds: person.gateIds }
      : { userId: '', gateIds: [] },
  });
  useDiscardGuard(formState);
  const chosen = useWatch({ control, name: 'userId' });
  const role = person ? person.role : candidates.find(({ userId }) => userId === chosen)?.role;
  // Gates only limit door staff: managers run the whole event, and sellers never scan.
  const hasGates = role === 'door_staff' && gates.length > 0;
  const hasNobody = person === null && candidates.length === 0;
  const save = handleSubmit(async ({ userId, gateIds }) => {
    if (userId === '') {
      setProblem(t('chooseWho'));
      return;
    }

    setProblem(null);
    setProblem(await onSave(userId, hasGates ? gateIds : []));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      {hasNobody ? (
        <Notice status="warning" title={t('nobodyToAdd')}>
          {t('whoHint')}
        </Notice>
      ) : (
        <WhoAndGates
          candidates={candidates}
          control={control}
          gates={hasGates ? gates : []}
          isNew={person === null}
          role={role}
        />
      )}
      <StaffButtons
        canSave={person === null ? candidates.length > 0 : hasGates}
        isBusy={formState.isSubmitting || isBusy}
        isNew={person === null}
        onRemove={onRemove}
        onSave={() => void save()}
      />
    </View>
  );
}

type StaffButtonsProps = {
  canSave: boolean;
  isNew: boolean;
  isBusy: boolean;
  onSave: () => void;
  onRemove: () => void;
};

/** Saving, where there's something to save, and taking someone already on it off the event. */
function StaffButtons({ canSave, isNew, isBusy, onSave, onRemove }: StaffButtonsProps) {
  const t = useTranslations('eventDoor.staffForm');

  return (
    <>
      {canSave && (
        <Button isDisabled={isBusy} onPress={onSave}>
          {isNew ? t('add') : t('save')}
        </Button>
      )}
      {!isNew && (
        <Button isDisabled={isBusy} onPress={onRemove} variant="danger-soft">
          <Icon name="signOut" size={16} tone="danger-soft-foreground" />
          <Button.Label>{t('remove')}</Button.Label>
        </Button>
      )}
    </>
  );
}
