'use client';

import {
  Autocomplete,
  Description,
  Label,
  ListBox,
  SearchField,
  Select,
  useFilter,
} from '@heroui/react';
import { OCCASION_SETTINGS, type OccasionSetting, type Place } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { digits } from '../../lib/palace-dates';

import { useFunctionWords } from './function-words';
import type { PlaceBook, PlaceOption } from './use-places';

const ANY_WARD = 'any';

const isSetting = (value: unknown): value is OccasionSetting =>
  (OCCASION_SETTINGS as readonly unknown[]).includes(value);

export type PlaceFieldsProps = {
  setting: OccasionSetting;
  place: Place | null;
  book: PlaceBook | null;
  isPlaceInvalid: boolean;
  onSetting: (setting: OccasionSetting) => void;
  onPlace: (place: Place | null) => void;
};

/**
 * Where the function is (doc 24): at home, by its municipality and ward from MoFAGA's 753 local
 * levels, searched by name rather than scrolled; at a venue; or not decided yet.
 */
export function PlaceFields({
  setting,
  place,
  book,
  isPlaceInvalid,
  onSetting,
  onPlace,
}: PlaceFieldsProps) {
  const t = useTranslations('functions');

  return (
    <div className="flex flex-col gap-4">
      <Select
        fullWidth
        value={setting}
        onChange={(key) => {
          if (isSetting(key)) {
            onSetting(key);
          }
        }}
      >
        <Label>{t('form.setting')}</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {OCCASION_SETTINGS.map((value) => (
              <ListBox.Item key={value} id={value} textValue={t(`setting.${value}`)}>
                {t(`setting.${value}`)}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      {setting === 'HOME' && (
        <HomePlace book={book} isInvalid={isPlaceInvalid} place={place} onPlace={onPlace} />
      )}
    </div>
  );
}

type HomePlaceProps = {
  place: Place | null;
  book: PlaceBook | null;
  isInvalid: boolean;
  onPlace: (place: Place | null) => void;
};

/** The municipality, searched by name with its district beside it, and the ward beside that. */
function HomePlace({ place, book, isInvalid, onPlace }: HomePlaceProps) {
  const t = useTranslations('functions.form');
  const { language } = useFunctionWords();
  const { contains } = useFilter({ sensitivity: 'base' });
  const options = useMemo(() => book?.options(language) ?? [], [book, language]);
  const chosen = place ? options.find(({ id }) => id === place.localLevelId) : undefined;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_9rem]">
      <Autocomplete
        fullWidth
        isDisabled={book === null}
        isInvalid={isInvalid}
        isRequired
        placeholder={t('localLevelPlaceholder')}
        validationBehavior="aria"
        value={place?.localLevelId ?? null}
        onChange={(key) => {
          const id = Number(key);

          onPlace(Number.isInteger(id) && id > 0 ? { localLevelId: id, ward: null } : null);
        }}
      >
        <Label>{t('localLevel')}</Label>
        <Autocomplete.Trigger>
          <Autocomplete.Value />
          <Autocomplete.Indicator />
        </Autocomplete.Trigger>
        <Description>{t('localLevelHint')}</Description>
        <Autocomplete.Popover>
          <Autocomplete.Filter filter={contains}>
            <SearchField aria-label={t('search')} autoFocus>
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input placeholder={t('search')} />
              </SearchField.Group>
            </SearchField>
            <ListBox aria-label={t('localLevel')} items={options}>
              {(option: PlaceOption) => (
                <ListBox.Item id={option.id} textValue={`${option.name} ${option.district}`}>
                  <Label>{option.name}</Label>
                  <Description>{option.district}</Description>
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              )}
            </ListBox>
          </Autocomplete.Filter>
        </Autocomplete.Popover>
      </Autocomplete>
      <Select
        fullWidth
        isDisabled={!chosen}
        value={place?.ward === null || place?.ward === undefined ? ANY_WARD : String(place.ward)}
        onChange={(key) => {
          if (place) {
            onPlace({ ...place, ward: key === ANY_WARD ? null : Number(key) });
          }
        }}
      >
        <Label>{t('ward')}</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            <ListBox.Item id={ANY_WARD} textValue={t('wardNone')}>
              {t('wardNone')}
              <ListBox.ItemIndicator />
            </ListBox.Item>
            {Array.from({ length: chosen?.wards ?? 0 }, (_, index) => index + 1).map((ward) => (
              <ListBox.Item key={ward} id={String(ward)} textValue={digits(ward, language)}>
                {digits(ward, language)}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
    </div>
  );
}
