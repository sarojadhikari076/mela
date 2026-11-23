'use client';

import { Plus } from '@gravity-ui/icons';
import { Form } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerCreate } from '@mela/api-client';
import {
  countryForTimeZone,
  createOrganizationSchema,
  ORGANIZATION_SLUG_MAX_LENGTH,
  organizationCountrySchema,
  organizationOffersSchema,
  toSlug,
  type OrganizationOffers,
} from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';

import { authClient } from '../../lib/browser/auth-client';
import { browserApi } from '../../lib/browser/browser-api';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { useFirstPasswordStep } from '../../shared/first-password-step';
import { CountryField } from '../../shared/forms/country-field';
import { OffersField } from '../../shared/forms/offers-field';

import { PageAddressLine } from './page-address-line';

/** The country sets the currency and home zone on the API (decision 763), so neither is asked. */
const createFormSchema = createOrganizationSchema.omit({ currency: true }).extend({
  offers: organizationOffersSchema,
  country: organizationCountrySchema,
});

const RESOLVER = zodResolver(createFormSchema);

type CreateFormValues = z.input<typeof createFormSchema>;

/** Where each kind of organisation goes first: its first event, its halls, or home for both. */
const NEXT_PAGE: Record<OrganizationOffers, Route> = {
  TICKETS: '/events/new',
  VENUE: '/venue?tab=halls&setup=1',
  BOTH: '/',
};

export type CreateOrganizationFormProps = {
  /** Preselected from the marketing site's link (`?offers=VENUE`), else nothing is. */
  offers?: OrganizationOffers;
  /** The storefront's host, so the page address reads as it will be typed. */
  pageHost: string;
};

type FormEffectsArgs = Pick<
  UseFormReturn<CreateFormValues>,
  'getFieldState' | 'setFocus' | 'setValue'
> & { isEditingAddress: boolean };

function useFormEffects({ getFieldState, isEditingAddress, setFocus, setValue }: FormEffectsArgs) {
  // After hydration, as the server can't know the browser's zone. A choice already made stays.
  useEffect(() => {
    if (!getFieldState('country').isDirty) {
      setValue('country', countryForTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone));
    }
  }, [getFieldState, setValue]);

  // The field appears on request, so it takes the focus the request was for.
  useEffect(() => {
    if (isEditingAddress) {
      setFocus('slug');
    }
  }, [isEditingAddress, setFocus]);
}

export function CreateOrganizationForm({ offers, pageHost }: CreateOrganizationFormProps) {
  const t = useTranslations('organisation');
  const offerWords = useTranslations('offers');
  const currencies = useTranslations('currencies');
  const sayProblem = useProblem();
  const { runAuthCall } = useAuthCalls();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  // An account made by a code sets a password before it owns anything (decision 1058).
  const firstPassword = useFirstPasswordStep();
  const { control, handleSubmit, formState, getFieldState, setError, setFocus, setValue } =
    useForm<CreateFormValues>({
      resolver: useResolver(RESOLVER),
      // Nepal until the browser says otherwise (decision 426).
      defaultValues: { name: '', slug: '', offers, country: 'NP' },
      mode: 'onTouched',
    });
  const slug = useWatch({ control, name: 'slug' });
  const country = useWatch({ control, name: 'country' });
  const chosenOffers = useWatch({ control, name: 'offers' });

  useFormEffects({ getFieldState, isEditingAddress, setFocus, setValue });

  async function create(values: CreateFormValues) {
    setFormError(null);

    const result = await attempt(() =>
      organizationsControllerCreate({ client: browserApi, body: values }),
    );

    if (!result.ok && result.status === 409) {
      setIsEditingAddress(true);
      setError('slug', { message: t('slugTaken') }, { shouldFocus: true });
      return;
    }

    if (!result.ok && firstPassword.meets(result)) {
      return;
    }

    if (!result.ok || !result.data) {
      setFormError(result.ok ? null : sayProblem(result));
      return;
    }

    const organizationId = result.data.id;

    // The dashboard falls back to the first organization, so a failure here can't strand anyone.
    await runAuthCall(() => authClient.organization.setActive({ organizationId }));

    router.replace(NEXT_PAGE[result.data.offers]);
    router.refresh();
  }

  const showAddressField = isEditingAddress || Boolean(formState.errors.slug);

  // On with what they asked for once it's set: the organisation, then two-step as for any owner.
  const step = firstPassword.step(() => void handleSubmit(create)());

  if (step !== null) {
    return step;
  }

  return (
    <Form
      className="flex flex-col gap-5"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(create)(event)}
    >
      {formError && <Problem message={formError} />}

      <div className="flex flex-col gap-2">
        <FormTextField
          autoComplete="organization"
          control={control}
          label={t('name')}
          name="name"
          onValueChange={(name) => {
            // Follows the name until the organiser edits the address themselves.
            if (!formState.dirtyFields.slug) {
              setValue('slug', toSlug(name, ORGANIZATION_SLUG_MAX_LENGTH), {
                shouldValidate: formState.isSubmitted,
              });
            }
          }}
        />
        {showAddressField ? (
          <FormTextField
            autoComplete="off"
            control={control}
            label={t('pageAddress')}
            name="slug"
            prefix={`${pageHost}/o/`}
          />
        ) : (
          <PageAddressLine
            host={pageHost}
            slug={slug}
            onChange={() => {
              setIsEditingAddress(true);
            }}
          />
        )}
      </div>

      <OffersField control={control} label={offerWords('question')} name="offers" />
      <CountryField
        control={control}
        currencyName={(code) => currencies(code)}
        name="country"
        // Wallets wait on Nepal's merchant agreements, so rupee tickets sell at the door for now.
        note={country === 'NP' && chosenOffers !== 'VENUE' ? t('rupeesComingSoon') : undefined}
        value={country}
      />

      <PendingButton fullWidth icon={Plus} isPending={formState.isSubmitting} type="submit">
        {t('submit')}
      </PendingButton>
    </Form>
  );
}
