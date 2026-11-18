'use client';

import { Button, Paragraph } from '@heroui/react';
import { organizerPlacesControllerVenues } from '@mela/api-client';
import { timeZoneLabel, type DiscoveryCity } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useController, useWatch, type Control } from 'react-hook-form';

import { browserApi } from '../../../lib/browser/browser-api';
import { DateTimeField } from '../../../shared/forms/date-time-field';
import { NO_SELECTION } from '../../../shared/forms/form-select-field';
import { SearchOrCreate, type SearchOption } from '../../../shared/forms/search-or-create';
import { TimezoneField } from '../../../shared/forms/timezone-field';
import type { EventFormValues } from '../event-form-values';
import { useCities } from '../use-cities';

type VenueOption = SearchOption & { address: string; cityId: string; cityName: string };

type WhereStepProps = {
  control: Control<EventFormValues>;
  organizationId: string;
  homeTimeZone: string;
};

type CityFieldProps = { control: Control<EventFormValues>; cities: DiscoveryCity[] };

/** A city Mela lists, or the words typed for one it doesn't yet, which sets the event's zone. */
function CityField({ control, cities }: CityFieldProps) {
  const t = useTranslations('eventForm.fields');
  const words = useTranslations('newEvent');
  const language = useLocale();
  const city = useController({ control, name: 'city' });
  const cityId = useController({ control, name: 'cityId' });
  const timezone = useController({ control, name: 'timezone' });
  const nameOf = (option: DiscoveryCity) => (language === 'ne' ? option.nameNe : option.name);

  return (
    <SearchOrCreate
      description={words('cityHint')}
      emptyText={t('searchEmpty')}
      errorMessage={city.fieldState.error?.message}
      isRequired
      label={t('city')}
      search={(q) => {
        const query = q.toLocaleLowerCase();

        return Promise.resolve(
          cities
            .filter((option) =>
              `${option.name} ${option.nameNe}`.toLocaleLowerCase().includes(query),
            )
            .map((option) => ({ id: option.id, name: nameOf(option) })),
        );
      }}
      text={city.field.value}
      onPick={({ id, name }) => {
        city.field.onChange(name);
        cityId.field.onChange(id);
        timezone.field.onChange(
          cities.find((option) => option.id === id)?.timezone ?? timezone.field.value,
        );
      }}
      onTextChange={(text) => {
        city.field.onChange(text);
        cityId.field.onChange(NO_SELECTION);
      }}
    />
  );
}

/**
 * When and where (UX-17): the dates, then one venue field. A venue Mela knows fills its address,
 * city and zone, shown as a line; a new name asks its address and one city, which is also where
 * Mela lists it. The zone is derived, and changed only on request.
 */
export function WhereStep({ control, organizationId, homeTimeZone }: WhereStepProps) {
  const t = useTranslations('eventForm.fields');
  const words = useTranslations('newEvent');
  const cities = useCities(organizationId);
  const [isChangingZone, setIsChangingZone] = useState(false);
  const venueName = useController({ control, name: 'venueName' });
  const venueId = useController({ control, name: 'venueId' });
  const venueAddress = useController({ control, name: 'venueAddress' });
  const city = useController({ control, name: 'city' });
  const cityId = useController({ control, name: 'cityId' });
  const timezone = useWatch({ control, name: 'timezone' });
  const setZone = useController({ control, name: 'timezone' }).field.onChange;

  const searchVenues = async (q: string): Promise<VenueOption[]> => {
    const { data } = await organizerPlacesControllerVenues({
      client: browserApi,
      path: { orgId: organizationId },
      query: { q },
    });

    return (data?.items ?? []).map((venue) => ({
      ...venue,
      detail: [venue.address, venue.cityName].filter(Boolean).join(', '),
    }));
  };

  const isKnownVenue = venueId.field.value !== null;
  const isNewVenue = !isKnownVenue && venueName.field.value.trim() !== '';

  return (
    <>
      <div className="@container/dates">
        <div className="grid gap-4 @medium/dates:grid-cols-2">
          <DateTimeField control={control} label={t('starts')} name="startsAt" />
          <DateTimeField control={control} label={t('ends')} name="endsAt" />
        </div>
      </div>
      {isChangingZone ? (
        <TimezoneField control={control} homeTimeZone={homeTimeZone} name="timezone" />
      ) : (
        <Paragraph className="-mt-2 flex min-w-0 items-center gap-1 text-xs text-muted">
          <span className="truncate">{timeZoneLabel(timezone)}</span>
          <span aria-hidden>·</span>
          <Button
            aria-label={words('changeZoneLabel')}
            className="h-auto min-w-0 shrink-0 px-0 text-xs"
            size="sm"
            variant="ghost"
            onPress={() => {
              setIsChangingZone(true);
            }}
          >
            {words('changeZone')}
          </Button>
        </Paragraph>
      )}
      <SearchOrCreate
        description={
          isKnownVenue
            ? words('venueAt', { address: venueAddress.field.value, city: city.field.value })
            : t('venueHint')
        }
        emptyText={t('searchEmpty')}
        errorMessage={venueName.fieldState.error?.message}
        isRequired
        label={t('venue')}
        search={searchVenues}
        text={venueName.field.value}
        onPick={(picked) => {
          const venue = picked as VenueOption;

          venueId.field.onChange(venue.id);
          venueName.field.onChange(venue.name);
          venueAddress.field.onChange(venue.address);
          city.field.onChange(venue.cityName);
          cityId.field.onChange(venue.cityId);
          setZone(cities.find((option) => option.id === venue.cityId)?.timezone ?? timezone);
        }}
        onTextChange={(text) => {
          venueName.field.onChange(text);

          // A different name is a different place: what the known venue filled goes with it.
          if (isKnownVenue) {
            venueId.field.onChange(null);
            venueAddress.field.onChange('');
            city.field.onChange('');
            cityId.field.onChange(NO_SELECTION);
          }
        }}
      />
      {isNewVenue && (
        <>
          <FormTextField
            autoComplete="street-address"
            control={control}
            label={t('address')}
            name="venueAddress"
          />
          <CityField cities={cities} control={control} />
        </>
      )}
    </>
  );
}
