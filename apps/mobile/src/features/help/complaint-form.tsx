import {
  COMPLAINT_CATEGORIES,
  createComplaintSchema,
  type ComplaintCategory,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { FormField, Notice as Problem } from '@mela/native/ui/form-field';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

/** Each category's mark. */
const CATEGORY_ICONS = {
  TICKETS: 'ticket',
  REFUND: 'refund',
  EVENT: 'calendar',
  PAYMENT: 'card',
  PRIVACY: 'shield',
  OTHER: 'more',
} as const satisfies Record<ComplaintCategory, IconName>;

/** What a buyer writes to Mela itself, as the storefront's complaints page asks (decision 501). */
export type ComplaintFields = {
  category: ComplaintCategory | null;
  message: string;
  name: string;
  email: string;
  orderCode: string;
};

type Checked = Omit<ComplaintFields, 'category'> & { category: ComplaintCategory };

type FieldKey = keyof ComplaintFields;

/** The shared schema's own checks, field by field, each in the app's words. */
function failingFields(fields: ComplaintFields): FieldKey[] {
  const { shape } = createComplaintSchema;
  const checks: [FieldKey, boolean][] = [
    ['category', fields.category !== null],
    ['message', shape.message.safeParse(fields.message).success],
    ['name', shape.name.safeParse(fields.name).success],
    ['email', shape.email.safeParse(fields.email).success],
    ['orderCode', shape.orderCode.safeParse(fields.orderCode).success],
  ];

  return checks.filter(([, isFine]) => !isFine).map(([field]) => field);
}

export type ComplaintFormProps = {
  initial: ComplaintFields;
  /** Sent: its reference and when Mela answers by. */
  sent: { reference: string; dueBy: string } | null;
  /** Sends it; a problem to show, or null once it's sent. */
  onSend: (fields: Checked) => Promise<string | null>;
  onDone: () => void;
};

/**
 * A complaint to Mela itself (doc 23's B6; decision 501), for when the organiser hasn't put it
 * right: what it's about, what happened, and how to reach the buyer, answered within 15 days as
 * Nepal's E-commerce Act asks. A problem at an event goes to its organiser instead.
 */
export function ComplaintForm({ initial, sent, onSend, onDone }: ComplaintFormProps) {
  const t = useTranslations('complaints');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, setValue, clearErrors, formState } =
    useForm<ComplaintFields>({ defaultValues: initial });
  const category = useWatch({ control, name: 'category' });

  if (sent !== null) {
    return (
      <View className="gap-6 pt-10">
        <EmptyState
          description={t('sentBody', { date: sent.dueBy })}
          icon="send"
          title={t('sentTitle', { reference: sent.reference })}
        />
        <Button onPress={onDone} size="lg" variant="secondary">
          {t('done')}
        </Button>
      </View>
    );
  }

  const send = handleSubmit(async (fields) => {
    const failing = failingFields(fields);

    for (const field of failing) {
      setError(field, { message: t(`errors.${field}`) });
    }

    if (failing.length > 0 || fields.category === null) {
      return;
    }

    setProblem(await onSend({ ...fields, category: fields.category }));
  });

  return (
    <View className="gap-6">
      <Text className="text-base text-muted">{t('lead')}</Text>
      {problem !== null && <Problem status="danger" title={problem} />}
      <Section footer={formState.errors.category?.message} title={t('aboutTitle')}>
        <ListCard inset="leading" look="inset">
          {COMPLAINT_CATEGORIES.map((each) => (
            <ListRow
              key={each}
              leading={<IconTile name={CATEGORY_ICONS[each]} />}
              onPress={() => {
                setValue('category', each);
                clearErrors('category');
              }}
              pressOpens="action"
              title={t(`categories.${each}`)}
              trailing={category === each ? <Icon name="check" tone="accent" /> : undefined}
            />
          ))}
        </ListCard>
      </Section>
      <FormField control={control} kind="paragraph" label={t('message')} name="message" />
      <Section title={t('contactTitle')}>
        <View className="gap-4">
          <FormField control={control} kind="name" label={t('name')} name="name" />
          <FormField control={control} kind="email" label={t('email')} name="email" />
          <FormField
            control={control}
            description={t('orderCodeHint')}
            kind="reference"
            label={t('orderCode')}
            name="orderCode"
            placeholder="ML-7K3M9Q"
          />
        </View>
      </Section>
      <Button isDisabled={formState.isSubmitting} onPress={() => void send()} size="lg">
        {t('send')}
      </Button>
    </View>
  );
}
