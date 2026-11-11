import { Paragraph } from '@heroui/react';
import { LOOKUP_CODE_LENGTH } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { Control, FieldValues, Path } from 'react-hook-form';

export type CodeSentProps = { email: string };

/** Said once, above whichever code field is on screen. */
export function CodeSent({ email }: CodeSentProps) {
  const t = useTranslations('myData');

  return (
    <Paragraph size="sm" className="text-muted">
      {t.rich('codeSent', {
        email,
        strong: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
      })}
    </Paragraph>
  );
}

export type CodeFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: Path<Values>;
};

/** The same field for both halves, which hold the code in forms of different shapes. */
export function CodeField<Values extends FieldValues>({ control, name }: CodeFieldProps<Values>) {
  const t = useTranslations('myData');

  return (
    <FormTextField
      autoComplete="one-time-code"
      control={control}
      description={t('codeHint', { count: LOOKUP_CODE_LENGTH })}
      label={t('code')}
      name={name}
    />
  );
}
