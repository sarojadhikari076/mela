import type { Language, Place, Places } from '@mela/contracts';

/** A local level as a picker lists it: its name, the district under it, and how many wards. */
export type PlaceOption = { value: string; label: string; description: string; wards: number };

/** Every local level, by name in the reader's language, with its district to tell twins apart. */
export function placeOptions(places: Places, language: Language): PlaceOption[] {
  const districts = new Map(places.districts.map((district) => [district.id, district]));

  return places.localLevels
    .map((level) => {
      const district = districts.get(level.districtId);

      return {
        value: String(level.id),
        label: language === 'ne' ? level.nameNe : level.nameEn,
        description: (language === 'ne' ? district?.nameNe : district?.nameEn) ?? '',
        wards: level.wards,
      };
    })
    .sort((first, second) => first.label.localeCompare(second.label, language));
}

/** "Budhanilkantha, Kathmandu" with its ward before it when there is one; null if not on the list. */
export function placeName(
  places: Places,
  { localLevelId, ward }: Place,
  language: Language,
  wardWord: (ward: number) => string,
): string | null {
  const level = places.localLevels.find(({ id }) => id === localLevelId);
  const district = level && places.districts.find(({ id }) => id === level.districtId);

  if (!level || !district) {
    return null;
  }

  const parts = [
    language === 'ne' ? level.nameNe : level.nameEn,
    language === 'ne' ? district.nameNe : district.nameEn,
  ];

  return (ward === null ? parts : [wardWord(ward), ...parts]).join(', ');
}
