'use client';

import { ArrowDown, ArrowUp, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, ButtonGroup, Chip, Label, Paragraph } from '@heroui/react';
import {
  organizerPlacesControllerArtists,
  organizerPlacesControllerCities,
  organizerPlacesControllerVenues,
} from '@mela/api-client';
import type { DiscoveryCity } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useController, useFieldArray, type Control } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { FormSelectField, NO_SELECTION } from '../../shared/forms/form-select-field';
import { SearchOrCreate, type SearchOption } from '../../shared/forms/search-or-create';

import type { EventFormValues } from './event-form-values';

export type PlaceFieldsProps = {
  control: Control<EventFormValues>;
  organizationId: string;
  isDisabled?: boolean;
};

/** The cities Mela lists events in, read once when the form opens. */
function useCities(organizationId: string): DiscoveryCity[] {
  const [cities, setCities] = useState<DiscoveryCity[]>([]);

  useEffect(() => {
    void organizerPlacesControllerCities({
      client: browserApi,
      path: { orgId: organizationId },
    })
      .then(({ data }) => {
        setCities(data?.items ?? []);
      })
      // The list is a convenience: without it the event is still placed by its address.
      .catch(() => undefined);
  }, [organizationId]);

  return cities;
}

/**
 * Where buyers browsing Mela find the event (decision 532), and the venue: one Mela knows, picked
 * from a search, or a new one typed, which is made in the chosen city when the event is saved.
 */
export function EventPlaceFields({ control, organizationId, isDisabled }: PlaceFieldsProps) {
  const t = useTranslations('eventForm.fields');
  const language = useLocale();
  const cities = useCities(organizationId);
  const venueName = useController({ control, name: 'venueName' });
  const venueId = useController({ control, name: 'venueId' });
  const venueAddress = useController({ control, name: 'venueAddress' });
  const cityId = useController({ control, name: 'cityId' });
  const town = useController({ control, name: 'city' });

  /**
   * The address's town follows the listing city until the organiser types one of their own, so
   * nobody enters the same place twice. It stays a field: a venue listed under Kathmandu may
   * stand in Lalitpur.
   */
  const followCity = (chosen: string) => {
    const nameOf = (id: string) => cities.find((city) => city.id === id)?.name ?? '';
    const typed = town.field.value.trim();

    if (chosen !== NO_SELECTION && (typed === '' || typed === nameOf(cityId.field.value))) {
      town.field.onChange(nameOf(chosen));
    }
  };

  const searchVenues = async (q: string): Promise<SearchOption[]> => {
    const { data } = await organizerPlacesControllerVenues({
      client: browserApi,
      path: { orgId: organizationId },
      query: { q, ...(cityId.field.value !== NO_SELECTION && { cityId: cityId.field.value }) },
    });

    return (data?.items ?? []).map(({ id, name, address, cityName }) => ({
      id,
      name,
      detail: [address, cityName].filter(Boolean).join(', '),
      address,
    }));
  };

  return (
    <>
      <FormSelectField
        control={control}
        description={t('listCityHint')}
        isDisabled={isDisabled}
        label={t('listCity')}
        name="cityId"
        onValueChange={followCity}
        options={[
          { value: NO_SELECTION, label: t('noCity') },
          ...cities.map(({ id, name, nameNe }) => ({
            value: id,
            label: language === 'ne' ? nameNe : name,
          })),
        ]}
      />
      <SearchOrCreate
        description={t('venueHint')}
        emptyText={t('searchEmpty')}
        errorMessage={venueName.fieldState.error?.message}
        isDisabled={isDisabled}
        isRequired
        label={t('venue')}
        search={searchVenues}
        text={venueName.field.value}
        onPick={(venue) => {
          venueId.field.onChange(venue.id);
          venueName.field.onChange(venue.name);
          venueAddress.field.onChange((venue as SearchOption & { address?: string }).address ?? '');
        }}
        onTextChange={(text) => {
          venueName.field.onChange(text);
          venueId.field.onChange(null);
        }}
      />
    </>
  );
}

type LineupRowProps = {
  entry: EventFormValues['lineup'][number];
  index: number;
  isLast: boolean;
  isDisabled?: boolean;
  onMove: (to: number) => void;
  onRemove: () => void;
};

/** One artist on the bill, with its place and the buttons that move or remove it. */
function LineupRow({ entry, index, isLast, isDisabled, onMove, onRemove }: LineupRowProps) {
  const t = useTranslations('eventForm.fields');

  return (
    <li className="flex items-center gap-2 px-3 py-2">
      <span className="w-6 text-sm text-muted tabular-nums">{index + 1}</span>
      <span className="flex-1 font-medium">{entry.name}</span>
      {entry.artistId === null && (
        <Chip size="sm" variant="soft">
          {t('newArtist')}
        </Chip>
      )}
      <ButtonGroup size="sm" variant="tertiary">
        <Button
          isIconOnly
          aria-label={t('moveUp', { name: entry.name })}
          isDisabled={isDisabled || index === 0}
          onPress={() => {
            onMove(index - 1);
          }}
        >
          <ArrowUp aria-hidden />
        </Button>
        <Button
          isIconOnly
          aria-label={t('moveDown', { name: entry.name })}
          isDisabled={isDisabled || isLast}
          onPress={() => {
            onMove(index + 1);
          }}
        >
          <ButtonGroup.Separator />
          <ArrowDown aria-hidden />
        </Button>
        <Button
          isIconOnly
          aria-label={t('removeArtist', { name: entry.name })}
          isDisabled={isDisabled}
          onPress={onRemove}
        >
          <ButtonGroup.Separator />
          <TrashBin aria-hidden />
        </Button>
      </ButtonGroup>
    </li>
  );
}

/** The lineup, in billing order: artists Mela knows, or new names, moved up and down. */
export function LineupField({ control, organizationId, isDisabled }: PlaceFieldsProps) {
  const t = useTranslations('eventForm.fields');
  const { fields, append, remove, swap } = useFieldArray({
    control,
    name: 'lineup',
    keyName: 'key',
  });
  const [text, setText] = useState('');

  const searchArtists = async (q: string): Promise<SearchOption[]> => {
    const { data } = await organizerPlacesControllerArtists({
      client: browserApi,
      path: { orgId: organizationId },
      query: { q },
    });

    return data?.items ?? [];
  };

  const add = (artistId: string | null, name: string) => {
    if (
      name.trim() &&
      !fields.some((entry) => entry.name.toLowerCase() === name.trim().toLowerCase())
    ) {
      append({ artistId, name: name.trim() });
    }

    setText('');
  };

  return (
    <div className="flex flex-col gap-3">
      <Label>{t('lineup')}</Label>
      {fields.length === 0 ? (
        <Paragraph size="sm" className="text-muted">
          {t('noArtists')}
        </Paragraph>
      ) : (
        <ol
          aria-label={t('lineup')}
          className="flex flex-col divide-y divide-separator rounded-lg border border-separator"
        >
          {fields.map((entry, index) => (
            <LineupRow
              key={entry.key}
              entry={entry}
              index={index}
              isDisabled={isDisabled}
              isLast={index === fields.length - 1}
              onMove={(to) => {
                swap(index, to);
              }}
              onRemove={() => {
                remove(index);
              }}
            />
          ))}
        </ol>
      )}
      <div className="flex items-end gap-2">
        <SearchOrCreate
          description={t('lineupHint')}
          emptyText={t('searchEmpty')}
          isDisabled={isDisabled}
          label={t('artistSearch')}
          search={searchArtists}
          text={text}
          onPick={({ id, name }) => {
            add(id, name);
          }}
          onTextChange={setText}
        />
        <Button
          className="mb-6 shrink-0"
          isDisabled={isDisabled || text.trim() === ''}
          variant="secondary"
          onPress={() => {
            add(null, text);
          }}
        >
          <Plus aria-hidden />
          {t('addArtist')}
        </Button>
      </div>
    </div>
  );
}
