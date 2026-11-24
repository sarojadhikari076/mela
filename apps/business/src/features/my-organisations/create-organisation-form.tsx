import { zodResolver } from '@hookform/resolvers/zod';
import {
  countryForTimeZone,
  countryOf,
  createOrganizationSchema,
  ORGANIZATION_COUNTRIES,
  ORGANIZATION_OFFERS,
  ORGANIZATION_SLUG_MAX_LENGTH,
  organizationCountrySchema,
  organizationOffersSchema,
  timeZoneLabel,
  toSlug,
  type OrganizationOffers,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Button, PressableFeedback } from 'heroui-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useController, useForm, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import type { z } from 'zod';

import { ChoiceField, FormField, FormGroup, Notice } from '../../shared/form-parts';
import { SelectField } from '../../shared/select-field';

/** The country sets the currency and home zone on the API (decision 763), so neither is asked. */
const createFormSchema = createOrganizationSchema.omit({ currency: true }).extend({
  offers: organizationOffersSchema,
  country: organizationCountrySchema,
});

const RESOLVER = zodResolver(createFormSchema);

export type CreateOrganisationValues = z.input<typeof createFormSchema>;

/** Why it wasn't made: the page address taken, shown on its field, or anything else, over the form. */
export type CreateProblem = { slugTaken: true } | { message: string };

export type CreateOrganisationFormProps = {
  /** The storefront's host, so the page address reads as it will be typed. */
  pageHost: string;
  /** The phone's zone, which picks the country it starts on; Nepal for any zone Mela isn't in. */
  timeZone: string;
  /** Null once made. */
  onCreate: (values: CreateOrganisationValues) => Promise<CreateProblem | null>;
  /** The organiser terms or the privacy notice, on the web. */
  onOpenTerms: (page: 'organiser-terms' | 'privacy') => void;
};

type FieldProps = { control: Control<CreateOrganisationValues> };

/** What the organisation runs: three answers under their name, what each means under the group. */
function OffersField({ control }: FieldProps) {
  const t = useTranslations('offers');

  return (
    <ChoiceField
      control={control}
      label={t('question')}
      name="offers"
      options={ORGANIZATION_OFFERS.map((each) => ({ value: each, label: t(`options.${each}`) }))}
    />
  );
}

/**
 * Where it is, which sets what its tickets sell in and the zone its days are read in: Nepal first
 * (decision 426), the rest by name in the reader's language, as the dashboard lists them.
 */
function CountryField({ control }: FieldProps) {
  const t = useTranslations('createOrganisation');
  const names = useTranslations('countryNames');
  const locale = useLocale();
  const {
    field: { value, onChange },
  } = useController({ control, name: 'country' });
  const options = useMemo(() => {
    const [first, ...rest] = ORGANIZATION_COUNTRIES.map(({ code }) => ({
      value: code,
      label: names(code),
    }));

    return [first, ...rest.sort((a, b) => a.label.localeCompare(b.label, locale))].filter(
      (option) => option !== undefined,
    );
  }, [names, locale]);

  return <SelectField label={t('country')} onChange={onChange} options={options} value={value} />;
}

/** What the country sets: its currency and zone, and that rupees are coming, as the group's footnote. */
function useCountryNote(country: string, offers: OrganizationOffers): string | undefined {
  const t = useTranslations('createOrganisation');
  const currencies = useTranslations('currencies');
  const place = countryOf(country);
  // Halls take no money through Mela (decision 427), so the note is for a seller of tickets alone.
  const note = country === 'NP' && offers !== 'VENUE' ? t('rupeesComingSoon') : null;

  return place
    ? [
        t('countryHint', {
          currency: currencies(place.currency),
          zone: timeZoneLabel(place.timeZone),
        }),
        note,
      ]
        .filter((line) => line !== null)
        .join('\n')
    : undefined;
}

type AddressLineProps = { address: string; onChange: () => void };

/** The page address the name makes, under it, with Change for anyone who wants another. */
function AddressLine({ address, onChange }: AddressLineProps) {
  const t = useTranslations('createOrganisation');

  return (
    <View className="flex-row items-center gap-2">
      <Text className="shrink text-sm text-muted" numberOfLines={1}>
        {address}
      </Text>
      <PressableFeedback
        accessibilityLabel={t('changeAddressLabel')}
        accessibilityRole="button"
        hitSlop={12}
        onPress={onChange}
      >
        <Text className="text-sm font-medium text-accent">{t('changeAddress')}</Text>
      </PressableFeedback>
    </View>
  );
}

type TermsLineProps = { onOpen: CreateOrganisationFormProps['onOpenTerms'] };

/** What creating one agrees to, each page a link to the web's copy. */
function TermsLine({ onOpen }: TermsLineProps) {
  const t = useTranslations('createOrganisation');
  const link = (page: 'organiser-terms' | 'privacy') =>
    function TermsLink(words: ReactNode) {
      return (
        <Text
          accessibilityRole="link"
          className="text-xs font-medium text-foreground underline"
          onPress={() => {
            onOpen(page);
          }}
        >
          {words}
        </Text>
      );
    };

  return (
    <Text className="text-center text-xs text-muted">
      {t.rich('terms', { terms: link('organiser-terms'), privacy: link('privacy') })}
    </Text>
  );
}

/**
 * A new organisation (decision 1017), as the dashboard's Set up your organisation: its name, the
 * page address following it until changed, what it runs, and its country. Made, the app works in
 * it straight away.
 */
export function CreateOrganisationForm({
  pageHost,
  timeZone,
  onCreate,
  onOpenTerms,
}: CreateOrganisationFormProps) {
  const t = useTranslations('createOrganisation');
  const [problem, setProblem] = useState<string | null>(null);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const { control, handleSubmit, formState, setError, setValue, getFieldState } =
    useForm<CreateOrganisationValues>({
      resolver: RESOLVER,
      defaultValues: {
        name: '',
        slug: '',
        offers: 'TICKETS',
        country: countryForTimeZone(timeZone),
      },
    });
  const [name, slug, offers, country] = useWatch({
    control,
    name: ['name', 'slug', 'offers', 'country'],
  });

  // The address follows the name until the organiser changes it themselves.
  useEffect(() => {
    if (!getFieldState('slug').isDirty) {
      setValue('slug', toSlug(name, ORGANIZATION_SLUG_MAX_LENGTH));
    }
  }, [name, getFieldState, setValue]);

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    const answer = await onCreate(values);

    if (answer === null) {
      return;
    }

    if ('slugTaken' in answer) {
      setIsEditingAddress(true);
      setError('slug', { message: t('slugTaken') }, { shouldFocus: true });
    } else {
      setProblem(answer.message);
    }
  });
  const words = useTranslations('offers');
  // What the answer to "What do you run?" means, then what the country sets (decision 1080).
  const footnote = [words(`hints.${offers}`), useCountryNote(country, offers)]
    .filter((line) => line !== undefined)
    .join('\n');
  const showsAddressField = isEditingAddress || formState.errors.slug !== undefined;

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={footnote}>
        <FormField autoFocus control={control} kind="organisation" label={t('name')} name="name" />
        {showsAddressField ? (
          <FormField
            autoFocus={isEditingAddress}
            control={control}
            kind="address"
            label={t('pageAddress')}
            name="slug"
            prefix={`${pageHost}/o/`}
          />
        ) : (
          <View className="px-4 py-3">
            <AddressLine
              address={`${pageHost}/o/${slug === '' ? '…' : slug}`}
              onChange={() => {
                setIsEditingAddress(true);
              }}
            />
          </View>
        )}
        <OffersField control={control} />
        <CountryField control={control} />
      </FormGroup>
      <View className="gap-3">
        <Button
          isDisabled={formState.isSubmitting}
          onPress={() => {
            void submit();
          }}
        >
          {t('submit')}
        </Button>
        <TermsLine onOpen={onOpenTerms} />
      </View>
    </View>
  );
}
