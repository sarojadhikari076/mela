import { bikramSambatMonth, bikramSambatOfDate, dateInNepal } from '@mela/i18n';
import { DateTile } from '@mela/native/ui/date-tile';
import { IconTile } from '@mela/native/ui/icon-tile';

import { useFunctionWords } from './function-words';

type FunctionLeafProps = { date: string | null };

/**
 * A function's day as a calendar leaf, in Bikram Sambat as the family's patro has it: the month
 * small over the day large, today's in the accent. A function with no day yet shows its kind.
 */
export function FunctionLeaf({ date }: FunctionLeafProps) {
  const { language, digits } = useFunctionWords();
  const day = date === null ? null : bikramSambatOfDate(date);

  if (date === null || day === null) {
    return <IconTile name="function" />;
  }

  const month = bikramSambatMonth(day.month, language);

  return (
    <DateTile
      day={digits(String(day.day))}
      isHighlighted={date === dateInNepal(new Date())}
      // "Man" for Mangsir, as a leaf has room for three letters; Nepali's months already fit.
      month={language === 'en' ? month.slice(0, 3) : month}
    />
  );
}
