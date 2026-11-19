'use client';

import { Checkbox, FieldError, Form, Label } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, checkoutsControllerSaveDetails } from '@mela/api-client';
import {
  checkoutDetailsSchema,
  checkoutSchema,
  type CheckoutDetails,
  type CheckoutView,
} from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { OptionField } from '../option-field';

import { AcceptanceNote } from './acceptance-note';
import { BuyerContactFields } from './buyer-contact-fields';
import { contactProblemOf, countryFor, phoneCountryFor } from './details-contact';
import { inLanguage } from './details-errors';
import { DetailsSubmit } from './details-submit';
import { MoreOptions } from './more-options';
import { PaymentStartAlert, type PaymentStartFailure } from './payment-start-alert';
import { ticketPlaces } from './ticket-places';

/** The fields behind More options, which a refused submit has to open to show (decision 861). */
const BEHIND_MORE_OPTIONS = ['attendees', 'addressLine1', 'addressLine2', 'city', 'postcode'];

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
  /** What went wrong after saving, such as coming back from a bank that refused. */
  problem?: string | null;
  /** Starting the payment failed after the details saved, with a way to try again (decision 862). */
  paymentFailure?: PaymentStartFailure | null;
  onRetryPayment?: () => Promise<unknown>;
};

export function DetailsForm({
  checkout,
  isFree,
  token,
  onSaved,
  onPromoRemoved,
  problem,
  paymentFailure = null,
  onRetryPayment,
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
  const form = useRef<HTMLFormElement>(null);
  const [isMoreOpen, setIsMoreOpen] = useState(
    checkout.addressLine1 !== '' ||
      places.some(({ attendee }) => attendee.name !== '' || attendee.email !== ''),
  );
  // The number this buyer has proved, which SMS goes to (decision 453).
  const [provedNumber, setProvedNumber] = useState(
    checkout.isPhoneVerified ? checkout.phone : null,
  );
  // What's required depends on what's in this basket, so the shared schema can't know it.
  const schema = useMemo(
    () =>
      checkoutDetailsSchema.superRefine(({ answers, ageConfirmed, ...contact }, context) => {
        const contactProblem = contactProblemOf(contact, provedNumber);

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
    [questions, minimumAge, t, provedNumber],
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
      phoneCountry: phoneCountryFor(checkout),
      phoneChannel: checkout.sms ? checkout.phoneChannel : null,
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

  /** A field closed away can't take focus, so its section opens and the first problem is shown. */
  function showHidden(errors: Partial<Record<string, unknown>>) {
    if (!BEHIND_MORE_OPTIONS.some((field) => errors[field] !== undefined)) {
      return;
    }

    setIsMoreOpen(true);
    requestAnimationFrame(() => {
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    });
  }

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
      ref={form}
      method="post"
      className="flex flex-col gap-8"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(save, showHidden)(event)}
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

      <MoreOptions
        control={control}
        hasAddress={checkout.addressLine1 !== ''}
        isExpanded={isMoreOpen}
        places={places}
        setValue={setValue}
        onExpandedChange={setIsMoreOpen}
      />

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
      {paymentFailure && error === null && onRetryPayment && (
        <PaymentStartAlert
          failure={paymentFailure}
          heldUntil={checkout.expiresAt}
          onRetry={onRetryPayment}
        />
      )}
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
