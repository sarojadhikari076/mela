import { Paragraph } from '@heroui/react';
import { LOOKUP_CODE_LENGTH, type LookupContactInput } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { Control, FieldValues, Path } from 'react-hook-form';

import { contactShown } from './lookup-contact';

export type CodeSentProps = { contact: LookupContactInput };

/** Said once, above whichever code field is on screen. */
export function CodeSent({ contact }: CodeSentProps) {
  const t = useTranslations('myData');
  const strong = (chunks: React.ReactNode) => (
    <span className="font-medium text-foreground">{chunks}</span>
  );

  return (
    <Paragraph size="sm" className="text-muted">
      {'phone' in contact
        ? t.rich('codeSentSms', { phone: contactShown(contact), strong })
        : t.rich('codeSent', { email: contactShown(contact), strong })}
    </Paragraph>
  );
}

export type CodeFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: Path<Values>;
  /** A texted code is digits, which a phone's number pad types (decision 455). */
  isTexted: boolean;
};

/** The same field for both halves, which hold the code in forms of different shapes. */
export function CodeField<Values extends FieldValues>({
  control,
  name,
  isTexted,
}: CodeFieldProps<Values>) {
  const t = useTranslations('myData');

  return (
    <FormTextField
      autoComplete="one-time-code"
      control={control}
      description={t(isTexted ? 'codeHintSms' : 'codeHint', { count: LOOKUP_CODE_LENGTH })}
      inputMode={isTexted ? 'numeric' : 'text'}
      label={t('code')}
      name={name}
    />
  );
}
