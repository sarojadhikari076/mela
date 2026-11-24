import { zodResolver } from '@hookform/resolvers/zod';
import {
  BUYER_NAME_MAX_LENGTH,
  GUEST_FORBIDDEN_START,
  GUEST_MAX_QUANTITY,
  GUEST_NOTE_MAX_LENGTH,
  type GuestInput,
  type GuestUpdate,
  type GuestView,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import { FieldRow } from '@mela/native/ui/form-group';
import { Icon } from '@mela/native/ui/icon';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, FormGroup, Notice } from '../../shared/form-parts';
import { Stepper } from '../../shared/stepper';
import { SwitchField } from '../../shared/switch-field';

type FormWords = ReturnType<typeof useTranslations<'guests.form'>>;

/** An entry ticket a guest can be given, even one that isn't on sale. */
export type GuestTicket = { id: string; name: string };

const isEmail = (email: string) => email === '' || z.email().safeParse(email).success;

/** The API's rules for a guest (doc 08), in the account's words. */
const guestSchema = (t: FormWords) => {
  const text = (max: number, tooLong: string) =>
    z
      .string()
      .trim()
      .max(max, tooLong)
      .refine((value) => !GUEST_FORBIDDEN_START.test(value), t('noFormula'));

  return z
    .object({
      firstName: text(BUYER_NAME_MAX_LENGTH, t('tooLong')).refine(
        (value) => value !== '',
        t('firstNameNeeded'),
      ),
      lastName: text(BUYER_NAME_MAX_LENGTH, t('tooLong')),
      email: z.string().trim().refine(isEmail, t('badEmail')),
      note: text(GUEST_NOTE_MAX_LENGTH, t('noteTooLong', { max: GUEST_NOTE_MAX_LENGTH })),
      ticketTypeId: z.string().min(1, t('ticketNeeded')),
      quantity: z.number().int().min(1).max(GUEST_MAX_QUANTITY),
      sendEmail: z.boolean(),
    })
    .refine(({ sendEmail, email }) => !sendEmail || email !== '', {
      path: ['email'],
      message: t('emailNeeded'),
    });
};

type GuestValues = z.infer<ReturnType<typeof guestSchema>>;

type FieldsProps = { control: Control<GuestValues> };

/** How many tickets the guest gets, each a place from the ticket's capacity, stepped on a row. */
function Quantity({ control }: FieldsProps) {
  const t = useTranslations('guests.form');
  const {
    field: { value, onChange },
  } = useController({ control, name: 'quantity' });

  return (
    <FieldRow description={t('quantityHint')} label={t('quantity')}>
      <Stepper
        fewerLabel={t('fewer')}
        max={GUEST_MAX_QUANTITY}
        min={1}
        moreLabel={t('more')}
        onChange={onChange}
        size="line"
        value={value}
      />
    </FieldRow>
  );
}

type TicketsProps = FieldsProps & { tickets: readonly GuestTicket[] };

/** A new guest's ticket and how many, as one group: an edit can't change these. */
function NewTickets({ control, tickets }: TicketsProps) {
  const t = useTranslations('guests.form');

  return (
    <FormGroup>
      <ChoiceField
        control={control}
        isOpenEnded
        label={t('ticket')}
        name="ticketTypeId"
        options={tickets.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <Quantity control={control} />
    </FormGroup>
  );
}

/**
 * Who the guest is, which every guest has and an edit changes, as one group of rows (decision
 * 1080); a new one starts on the name.
 */
function Details({ control, isNew }: FieldsProps & { isNew: boolean }) {
  const t = useTranslations('guests.form');

  return (
    <FormGroup>
      <FormField
        autoFocus={isNew}
        control={control}
        kind="familyName"
        label={t('firstName')}
        name="firstName"
      />
      <FormField
        control={control}
        description={t('lastNameHint')}
        kind="familyName"
        label={t('lastName')}
        name="lastName"
      />
      <FormField
        control={control}
        description={t('emailHint')}
        kind="theirEmail"
        label={t('email')}
        name="email"
      />
    </FormGroup>
  );
}

type NoteProps = FieldsProps & { isNew: boolean };

/** The team's note on the guest, and for a new one whether their tickets are emailed. */
function NoteAndSend({ control, isNew }: NoteProps) {
  const t = useTranslations('guests.form');

  return (
    <FormGroup>
      <FormField
        control={control}
        description={t('noteHint')}
        kind="note"
        label={t('note')}
        name="note"
      />
      {isNew && (
        <SwitchField
          control={control}
          description={t('sendHint')}
          label={t('send')}
          name="sendEmail"
        />
      )}
    </FormGroup>
  );
}

type GuestActionsProps = Pick<GuestFormProps, 'onOpenOrder' | 'onRevoke' | 'isBusy'> & {
  guest: GuestView;
};

/** A guest's order, and taking them off the list while none of their tickets has been used. */
function GuestActions({ guest, onOpenOrder, onRevoke, isBusy }: GuestActionsProps) {
  const t = useTranslations('guests.form');
  const isLive = guest.status === 'ACTIVE';

  return (
    <>
      <Button isDisabled={isBusy} onPress={onOpenOrder} variant="secondary">
        <Icon name="order" size={16} tone="accent-soft-foreground" />
        <Button.Label>{t('openOrder', { code: guest.orderCode })}</Button.Label>
      </Button>
      {isLive && (
        <Button isDisabled={isBusy || guest.checkedIn > 0} onPress={onRevoke} variant="danger-soft">
          <Icon name="delete" size={16} tone="danger-soft-foreground" />
          <Button.Label>{t('revoke')}</Button.Label>
        </Button>
      )}
      {isLive && guest.checkedIn > 0 && (
        <Text className="text-sm text-muted">{t('cantRevoke')}</Text>
      )}
    </>
  );
}

export type GuestFormProps = {
  /** The guest to change, or null to add one. */
  guest: GuestView | null;
  tickets: readonly GuestTicket[];
  /** Null once added or saved, else why not. */
  onAdd: (guest: GuestInput) => Promise<string | null>;
  onSave: (details: GuestUpdate) => Promise<string | null>;
  onOpenOrder: () => void;
  /** Asks first, then takes them off the list. */
  onRevoke: () => void;
  isBusy: boolean;
};

/** The form's first values: the guest's own, or a blank guest on the first ticket. */
function startingValues(guest: GuestView | null, tickets: readonly GuestTicket[]): GuestValues {
  if (guest) {
    const { firstName, lastName, email, note, ticketTypeId, quantity } = guest;

    return { firstName, lastName, email, note, ticketTypeId, quantity, sendEmail: false };
  }

  return {
    firstName: '',
    lastName: '',
    email: '',
    note: '',
    ticketTypeId: tickets[0]?.id ?? '',
    quantity: 1,
    sendEmail: false,
  };
}

type HeadProps = { guest: GuestView; problem: string | null };

/** What an existing guest's sheet says first: a refusal, that they're off, and their tickets. */
function GuestHead({ guest, problem }: HeadProps) {
  const t = useTranslations('guests.form');

  return (
    <>
      {problem !== null && <Notice status="danger" title={problem} />}
      {guest.status !== 'ACTIVE' && <Notice status="warning" title={t('revokedNotice')} />}
      <Text className="text-base text-foreground">
        {t('fixedTickets', { count: guest.quantity, ticket: guest.ticketName })}
      </Text>
    </>
  );
}

/**
 * A guest, as the dashboard's drawer: who, the team's note, and for a new one which entry ticket,
 * how many and whether they're emailed. A different ticket or number is a new guest, so places
 * given always match tickets issued; an edit changes the name, email and note.
 */
export function GuestForm(props: GuestFormProps) {
  const { guest, tickets } = props;
  const t = useTranslations('guests.form');
  const schema = useMemo(() => guestSchema(t), [t]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: startingValues(guest, tickets),
  });
  useDiscardGuard(formState);
  const canSave = guest === null || guest.status === 'ACTIVE';
  const save = handleSubmit(async ({ ticketTypeId, quantity, sendEmail, ...details }) => {
    setProblem(null);
    setProblem(
      guest
        ? await props.onSave(details)
        : await props.onAdd({ ...details, ticketTypeId, quantity, sendEmail }),
    );
  });

  return (
    <View className="gap-5">
      {guest ? (
        <GuestHead guest={guest} problem={problem} />
      ) : (
        problem !== null && <Notice status="danger" title={problem} />
      )}
      <Details control={control} isNew={guest === null} />
      {!guest && <NewTickets control={control} tickets={tickets} />}
      <NoteAndSend control={control} isNew={guest === null} />
      {canSave && (
        <Button
          isDisabled={formState.isSubmitting || props.isBusy}
          onPress={() => {
            void save();
          }}
        >
          {guest ? t('save') : t('add')}
        </Button>
      )}
      {guest && <GuestActions {...props} guest={guest} />}
    </View>
  );
}
