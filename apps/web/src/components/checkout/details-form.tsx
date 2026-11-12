'use client';

import { Person } from '@gravity-ui/icons';
import { Button, Checkbox, FieldError, Form, Label, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, checkoutsControllerSaveDetails } from '@mela/api-client';
import {
  checkoutDetailsSchema,
  checkoutSchema,
  type CheckoutDetails,
  type CheckoutView,
} from '@mela/contracts';
import { FormTextField, Problem } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { OptionField } from '../option-field';

import { AcceptanceNote } from './acceptance-note';
import { AttendeeFields } from './attendee-fields';
import { BuyerContactFields } from './buyer-contact-fields';
import { CountryField } from './country-field';
import { contactProblemOf, countryFor } from './details-contact';
import { inLanguage } from './details-errors';
import { DetailsSubmit } from './details-submit';
import { ticketPlaces } from './ticket-places';

export type FormSectionProps = { title: string; children: ReactNode };

function FormSection({ title, children }: FormSectionProps) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="pb-1 text-base font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

export type DetailsFormProps = {
  checkout: CheckoutView;
  isFree: boolean;
  token: string;
  onSaved: (checkout: CheckoutView) => Promise<void>;
  onPromoRemoved: () => Promise<void>;
  /** What went wrong after saving, such as starting a free order, said by the button too. */
  problem?: string | null;
};

export function DetailsForm({
  checkout,
  isFree,
  token,
  onSaved,
  onPromoRemoved,
  problem,
}: DetailsFormProps) {
  const t = useTranslations('checkout');
  const locale = useLocale();
  const problemText = useProblemText();
  const [error, setError] = useState<string | null>(null);
  const { questions, minimumAge } = checkout;
  const places = useMemo(
    () => ticketPlaces(checkout, (name, number) => t('form.place', { name, number })),
    [checkout, t],
  );
  const [showAttendees, setShowAttendees] = useState(
    places.length > 1 || places.some(({ attendee }) => attendee.name || attendee.email),
  );
  // How the organiser lets tickets go (decision 447), and the number this buyer has proved.
  const offersEmail = checkout.ticketChannels.includes('EMAIL');
  const [provedNumber, setProvedNumber] = useState(
    checkout.isPhoneVerified ? checkout.phone : null,
  );
  // What's required depends on what's in this basket, so the shared schema can't know it.
  const schema = useMemo(
    () =>
      checkoutDetailsSchema.superRefine(({ answers, ageConfirmed, ...contact }, context) => {
        const contactProblem = contactProblemOf(contact, { offersEmail, provedNumber });

        if (contactProblem) {
          context.addIssue({
            code: 'custom',
            path: [contactProblem.field],
            message: t(contactProblem.key),
          });
        }

        if (minimumAge !== null && !ageConfirmed) {
          context.addIssue({
            code: 'custom',
            path: ['ageConfirmed'],
            message: t('form.confirmAge', { age: minimumAge }),
          });
        }

        questions.forEach(({ isRequired }, index) => {
          const given = answers[index];

          if (isRequired && !given?.text && !given?.choiceIds.length) {
            context.addIssue({
              code: 'custom',
              path: ['answers', index],
              message: t('form.needed'),
            });
          }
        });
      }),
    [questions, minimumAge, t, offersEmail, provedNumber],
  );
  // The schema's messages are English, so a Nepali page says its own (decision 440).
  const resolver = useMemo(
    () => inLanguage(zodResolver(schema), locale, (key) => t(`errors.${key}`)),
    [schema, locale, t],
  );
  const { control, handleSubmit, formState, setValue, clearErrors } = useForm<CheckoutDetails>({
    resolver,
    defaultValues: {
      firstName: checkout.firstName,
      lastName: checkout.lastName,
      email: checkout.email,
      phone: checkout.phone,
      phoneChannel: checkout.phoneChannel ?? (offersEmail ? null : 'SMS'),
      addressLine1: checkout.addressLine1,
      addressLine2: checkout.addressLine2,
      city: checkout.city,
      postcode: checkout.postcode,
      country: countryFor(checkout),
      ageConfirmed: checkout.ageConfirmed,
      answers: questions.map(({ id, choiceIds, text }) => ({
        optionGroupId: id,
        choiceIds,
        text,
      })),
      attendees: places.map(({ attendee }) => attendee),
    },
    mode: 'onTouched',
  });
  const country = useWatch({ control, name: 'country' });

  async function save(body: CheckoutDetails) {
    setError(null);

    const result = await attempt(
      () =>
        checkoutsControllerSaveDetails({
          client: browserApi,
          path: { id: checkout.id },
          headers: { 'x-checkout-token': token },
          body: { ...body, attendees: body.attendees.filter(({ name, email }) => name || email) },
        }),
      t('form.unreachable'),
    );

    if (result.ok) {
      await onSaved(checkoutSchema.parse(result.data));
    } else if (result.code === 'PROMO_CODE_NOT_VALID') {
      setError(t('form.promoRemoved'));
      await onPromoRemoved();
    } else {
      setError(problemText(result));
    }
  }

  return (
    <Form
      method="post"
      className="flex flex-col gap-8"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(save)(event)}
    >
      <FormSection title={t('form.whoIsGoing')}>
        <BuyerContactFields
          checkout={checkout}
          control={control}
          provedNumber={provedNumber}
          setValue={setValue}
          token={token}
          onProved={(number) => {
            setProvedNumber(number);
            clearErrors('phoneChannel');
          }}
        />
      </FormSection>

      {places.length > 0 &&
        (showAttendees ? (
          <FormSection title={t('form.whoFor')}>
            <Paragraph size="sm" className="text-muted">
              {t('form.whoForHint')}
            </Paragraph>
            {places.map(({ label, attendee }, index) => (
              <AttendeeFields
                key={`${attendee.checkoutItemId}:${String(attendee.position)}`}
                control={control}
                index={index}
                label={label}
              />
            ))}
          </FormSection>
        ) : (
          <Button
            className="self-start"
            variant="ghost"
            onPress={() => {
              setShowAttendees(true);
            }}
          >
            <Person aria-hidden />
            {t('form.forSomeoneElse')}
          </Button>
        ))}

      <FormSection title={t('form.billing')}>
        <CountryField control={control} name="country" />
        <FormTextField
          autoComplete="address-line1"
          control={control}
          label={t('form.address')}
          name="addressLine1"
        />
        <FormTextField
          autoComplete="address-line2"
          control={control}
          isRequired={false}
          label={t('form.addressLine2')}
          name="addressLine2"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormTextField
            autoComplete="address-level2"
            control={control}
            label={t('form.city')}
            name="city"
          />
          <FormTextField
            autoComplete="postal-code"
            control={control}
            isRequired={country === 'GB'}
            label={t('form.postcode')}
            name="postcode"
          />
        </div>
      </FormSection>

      {questions.length > 0 && (
        <FormSection title={t('form.questions')}>
          {questions.map((question, index) => (
            <Controller
              key={question.id}
              control={control}
              name={`answers.${index}`}
              render={({ field, fieldState }) => (
                <OptionField
                  answer={field.value}
                  error={fieldState.error?.message}
                  question={question}
                  onChange={(answer) => {
                    field.onChange({ ...field.value, ...answer });
                  }}
                />
              )}
            />
          ))}
        </FormSection>
      )}

      {minimumAge !== null && (
        <Controller
          control={control}
          name="ageConfirmed"
          render={({ field, fieldState }) => (
            <Checkbox
              inputRef={field.ref}
              isInvalid={fieldState.invalid}
              isSelected={field.value}
              validationBehavior="aria"
              onChange={field.onChange}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>{t('form.ageCheck', { age: minimumAge })}</Label>
              </Checkbox.Content>
              <FieldError>{fieldState.error?.message}</FieldError>
            </Checkbox>
          )}
        />
      )}

      {isFree && <AcceptanceNote />}
      {/* Beside the button that caused it, where the buyer is looking, not at the top of a long form. */}
      <Problems messages={[error, problem]} />
      <DetailsSubmit isFree={isFree} isSubmitting={formState.isSubmitting} />
    </Form>
  );
}

type ProblemsProps = { messages: readonly (string | null | undefined)[] };

/** The first thing that went wrong, if anything did. */
function Problems({ messages }: ProblemsProps) {
  const message = messages.find(
    (given): given is string => typeof given === 'string' && given !== '',
  );

  return message === undefined ? null : <Problem message={message} />;
}
