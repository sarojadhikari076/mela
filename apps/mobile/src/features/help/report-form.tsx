import {
  ISSUE_KINDS,
  ISSUE_TEXT_MAX,
  reportIssueSchema,
  URGENT_KINDS,
  type IssueKind,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import { FormField, Notice as Problem } from '@mela/native/ui/form-field';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Notice } from '@mela/native/ui/notice';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { KIND_ICONS } from './kinds';

/** What the buyer writes: the five fields of the web's form (spec 4.5, decision 870). */
export type ReportFields = {
  kind: IssueKind | null;
  happened: string;
  name: string;
  email: string;
  phone: string;
};

type Checked = Omit<ReportFields, 'kind'> & { kind: IssueKind };

/** The field each failed check belongs to, with the message key it shows. */
type FieldProblem = {
  field: keyof ReportFields;
  key: 'kind' | 'happened' | 'name' | 'email' | 'phone';
};

/** The shared schema's own checks, field by field, so each says what's wrong in the app's words. */
function problemsOf(fields: ReportFields): FieldProblem[] {
  const happened = fields.happened.trim();
  const { name, email, phone } = reportIssueSchema.shape;

  return [
    ...(fields.kind === null ? [{ field: 'kind', key: 'kind' } as const] : []),
    ...(happened === '' || happened.length > ISSUE_TEXT_MAX
      ? [{ field: 'happened', key: 'happened' } as const]
      : []),
    ...(name.safeParse(fields.name).success ? [] : [{ field: 'name', key: 'name' } as const]),
    ...(email.safeParse(fields.email).success ? [] : [{ field: 'email', key: 'email' } as const]),
    ...(phone.safeParse(fields.phone).success ? [] : [{ field: 'phone', key: 'phone' } as const]),
  ];
}

type KindPickerProps = {
  kind: IssueKind | null;
  onChange: (kind: IssueKind) => void;
  error?: string;
};

/** What it is about, one of seven, chosen as iOS's own lists choose: a check at the row's end. */
function KindPicker({ kind, onChange, error }: KindPickerProps) {
  const t = useTranslations('help');

  return (
    <Section footer={error} title={t('aboutTitle')}>
      <ListCard inset="leading" look="inset">
        {ISSUE_KINDS.map((each) => (
          <ListRow
            accessibilityLabel={t(`kinds.${each}`)}
            key={each}
            leading={<IconTile name={KIND_ICONS[each]} />}
            onPress={() => {
              onChange(each);
            }}
            pressOpens="action"
            title={t(`kinds.${each}`)}
            trailing={kind === each ? <Icon name="check" tone="accent" /> : undefined}
          />
        ))}
      </ListCard>
    </Section>
  );
}

export type ReportFormProps = {
  initial: ReportFields;
  organiserName: string;
  /** The number to ring where the event is, or null where Mela can't be sure of it. */
  emergencyNumber: string | null;
  /** Signed out, the address is where the link to follow it goes; signed in, it's the account's. */
  isSignedIn: boolean;
  /** Sends it; a problem to show, or null once it's sent. */
  onSend: (fields: Checked) => Promise<string | null>;
};

/**
 * Reporting a problem from an order (doc 23's B6): what it is about, what happened in the buyer's
 * own words, and how to reach them, as the web's form asks. The emergency line is always above
 * it, and turns red for a safety or a lost-person report, because the form is no help then.
 */
export function ReportForm({
  initial,
  organiserName,
  emergencyNumber,
  isSignedIn,
  onSend,
}: ReportFormProps) {
  const t = useTranslations('help');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, setValue, clearErrors, formState } =
    useForm<ReportFields>({ defaultValues: initial });
  const kind = useWatch({ control, name: 'kind' });
  const isUrgent = kind !== null && URGENT_KINDS.includes(kind);

  const send = handleSubmit(async (fields) => {
    const problems = problemsOf(fields);

    for (const { field, key } of problems) {
      setError(field, { message: t(`errors.${key}`) });
    }

    if (problems.length > 0 || fields.kind === null) {
      return;
    }

    setProblem(await onSend({ ...fields, kind: fields.kind }));
  });

  return (
    <View className="gap-6">
      <Notice
        description={
          emergencyNumber === null
            ? t('emergencyNoNumber')
            : t('emergency', { number: emergencyNumber })
        }
        icon="alert"
        title={t('emergencyTitle')}
        tone={isUrgent ? 'danger' : 'neutral'}
      />
      {problem !== null && <Problem status="danger" title={problem} />}
      <KindPicker
        error={formState.errors.kind?.message}
        kind={kind}
        onChange={(chosen) => {
          setValue('kind', chosen);
          clearErrors('kind');
        }}
      />
      <FormField
        control={control}
        kind="paragraph"
        label={t('happened')}
        name="happened"
        placeholder={t('happenedPlaceholder')}
      />
      <Section footer={t('contactNote', { organiser: organiserName })} title={t('contactTitle')}>
        <View className="gap-4">
          <FormField control={control} kind="name" label={t('name')} name="name" />
          <FormField
            control={control}
            description={isSignedIn ? t('emailSignedIn') : t('emailSignedOut')}
            kind="email"
            label={t('email')}
            name="email"
          />
          <FormField control={control} kind="phone" label={t('phone')} name="phone" />
        </View>
      </Section>
      <Button isDisabled={formState.isSubmitting} onPress={() => void send()} size="lg">
        {t('send')}
      </Button>
      <Text className="text-center text-xs text-muted">{t('privacy')}</Text>
    </View>
  );
}
