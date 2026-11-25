import { OCCASION_SETTINGS, type Language, type OccasionSetting } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Calendar } from '@mela/native/ui/calendar';
import { FormGroup } from '@mela/native/ui/form-group';
import { Card } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';
import type { PlaceOption } from '../../shared/place-words';
import { SelectField } from '../../shared/select-field';

const OPEN = 'open';
const OTHER = 'other';
const ANY_WARD = 'any';

/** The day as the form holds it: a saait day, any other day, or not fixed yet. */
export type DayChoice = { date: string | null; isOther: boolean };

/** The field's words where it isn't a function's day, such as a task's. */
type DayLabels = { day: string; open: string; other: string };

type WhenGroupProps = {
  language: Language;
  labels?: DayLabels;
  /** The kind's saait days still to come, or none while they load or for a kind with none. */
  saait: readonly string[];
  day: DayChoice;
  onDay: (day: DayChoice) => void;
};

/**
 * The function's day (doc 24), as on the storefront: picked from the kind's saait days, as
 * families pick it, or any other day from a calendar with its Bikram Sambat day under each, or left
 * open. A saait day is said in Bikram Sambat with its AD day under it.
 */
export function WhenGroup({ language, labels, saait, day, onDay }: WhenGroupProps) {
  const t = useTranslations('occasion.start');
  const said = labels ?? { day: t('day'), open: t('dayOpen'), other: t('dayOther') };
  const words = useFunctionWords();
  const today = dateInNepal(new Date());
  // A day off the list, picked on the calendar or a saait day of a kind since changed, is "another".
  const isOther = day.isOther || (day.date !== null && !saait.includes(day.date));
  const selected = isOther ? OTHER : (day.date ?? OPEN);

  return (
    <>
      <FormGroup>
        <SelectField
          label={said.day}
          onChange={(value) => {
            onDay(
              value === OPEN || value === OTHER
                ? { date: value === OTHER ? day.date : null, isOther: value === OTHER }
                : { date: value, isOther: false },
            );
          }}
          options={[
            { value: OPEN, label: said.open },
            ...saait.map((date) => ({
              value: date,
              label: words.bs(date),
              description: words.ad(date),
            })),
            // Once a day is picked off the list, the field says which.
            {
              value: OTHER,
              label: isOther && day.date !== null ? words.bs(day.date) : said.other,
            },
          ]}
          value={selected}
        />
      </FormGroup>
      {isOther && (
        <Card className="p-3">
          <Calendar
            labels={{ previous: t('previousMonth'), next: t('nextMonth') }}
            language={language}
            min={today}
            onChange={(date) => {
              onDay({ date, isOther: true });
            }}
            showsBikramSambat
            today={today}
            value={day.date}
            weekStartsOn={0}
          />
        </Card>
      )}
    </>
  );
}

/** Where, as the form holds it: home, a venue or not decided, and at home its local level. */
export type WhereChoice = {
  setting: OccasionSetting | null;
  localLevelId: number | null;
  ward: number | null;
};

type WhereGroupProps = {
  where: WhereChoice;
  onWhere: (where: WhereChoice) => void;
  /** Nepal's local levels, or null while they load. */
  places: readonly PlaceOption[] | null;
};

/** Home, a venue or not decided yet; a function at home asks its municipality, and its ward. */
export function WhereGroup({ where, onWhere, places }: WhereGroupProps) {
  const t = useTranslations('occasion.start');
  const settings = useTranslations('occasion.setting');
  const { digits } = useFunctionWords();
  const level = places?.find(({ value }) => value === String(where.localLevelId));

  return (
    <FormGroup>
      <SelectField
        label={t('setting')}
        onChange={(value) => {
          const setting = OCCASION_SETTINGS.find((each) => each === value) ?? null;

          onWhere({ ...where, setting });
        }}
        options={OCCASION_SETTINGS.map((value) => ({ value, label: settings(value) }))}
        value={where.setting}
      />
      {where.setting === 'HOME' && (
        <SelectField
          isDisabled={places === null}
          label={t('localLevel')}
          onChange={(value) => {
            onWhere({ ...where, localLevelId: Number(value), ward: null });
          }}
          options={places ?? []}
          value={where.localLevelId === null ? null : String(where.localLevelId)}
        />
      )}
      {where.setting === 'HOME' && level !== undefined && (
        <SelectField
          label={t('ward')}
          onChange={(value) => {
            onWhere({ ...where, ward: value === ANY_WARD ? null : Number(value) });
          }}
          options={[
            { value: ANY_WARD, label: t('wardAny') },
            ...Array.from({ length: level.wards }, (_, index) => ({
              value: String(index + 1),
              label: digits(String(index + 1)),
            })),
          ]}
          value={where.ward === null ? ANY_WARD : String(where.ward)}
        />
      )}
    </FormGroup>
  );
}
