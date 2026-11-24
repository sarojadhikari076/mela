import { zodResolver } from '@hookform/resolvers/zod';
import {
  BOOKING_OCCASIONS,
  BOOKING_SOURCES,
  enquiryFormSchema,
  NEW_ENQUIRY,
  type EnquiryValues,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useDiscardGuard } from './discard-guard';
import { ChoiceField, FormField, FormGroup, Notice } from './form-parts';

export type EnquiryFormProps = {
  /** Over the fields, such as "Hold this slot"; left out where the sheet's bar says it. */
  title?: string;
  /** The button's word, such as "Log and hold". */
  send: string;
  /** Null once it's done, else why not, which the form says over its fields. */
  onSend: (values: EnquiryValues) => Promise<string | null>;
  /** A booking's details as they stand, to change; a new family starts on the commonest answers. */
  initial?: EnquiryValues;
  /** A booking's details are changed without saying again how they first got in touch. */
  withSource?: boolean;
};

/**
 * The family as a manager takes it down from a call (doc 22, P1d): a name, the number if they gave
 * one, the occasion, roughly how many guests, how they got in touch and notes. The dashboard's
 * rules (`enquiryFormSchema`), so both check alike (decision 996). Who they are is one card and
 * what they want another, the occasion a menu row rather than pills that ran off the screen
 * (decision 1080).
 */
export function EnquiryForm({
  title,
  send,
  onSend,
  initial = NEW_ENQUIRY,
  withSource = true,
}: EnquiryFormProps) {
  const t = useTranslations('slot');
  const words = useTranslations('enquiry');
  const booking = useTranslations('booking');
  const schema = useMemo(() => enquiryFormSchema(words), [words]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setFocus } = useForm({
    resolver: zodResolver(schema),
    defaultValues: initial,
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSend(values));
  });

  return (
    <View className="gap-5">
      {title !== undefined && (
        <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
          {title}
        </Text>
      )}
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <FormField
          // A new family starts on their name; changing a booking's details leaves the keyboard down.
          autoFocus={initial === NEW_ENQUIRY}
          control={control}
          description={words('familyNameHint')}
          kind="familyName"
          label={words('familyName')}
          name="familyName"
          onReturn={{
            next: () => {
              setFocus('phone');
            },
          }}
        />
        <FormField
          control={control}
          description={words('phoneHint')}
          kind="phone"
          label={words('phone')}
          name="phone"
          placeholder="98XXXXXXXX"
        />
      </FormGroup>
      <FormGroup>
        <ChoiceField
          control={control}
          label={words('occasion')}
          name="occasion"
          options={BOOKING_OCCASIONS.map((value) => ({
            value,
            label: booking(`occasion.${value}`),
          }))}
        />
        <FormField
          control={control}
          kind="count"
          label={words('guests')}
          name="guests"
          placeholder="300"
        />
        {withSource && (
          <ChoiceField
            control={control}
            label={words('source')}
            name="source"
            options={BOOKING_SOURCES.map((value) => ({
              value,
              label: booking(`source.${value}`),
            }))}
          />
        )}
        <FormField control={control} kind="note" label={words('notes')} name="notes" />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
      >
        {formState.isSubmitting ? t('sending') : send}
      </Button>
    </View>
  );
}
