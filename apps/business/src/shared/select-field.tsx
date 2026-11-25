import {
  SelectField as NativeSelectField,
  type SelectFieldProps,
} from '@mela/native/ui/select-field';
import { useTranslations } from 'use-intl';

export type { SelectOptionItem } from '@mela/native/ui/select-field';

/** The phone's picker field (decision 1015) in Mela Business's own words. */
export function SelectField(props: Omit<SelectFieldProps, 'words'>) {
  const t = useTranslations('picker');

  return (
    <NativeSelectField
      {...props}
      words={{ choose: t('choose'), none: t('none'), search: t('search') }}
    />
  );
}
