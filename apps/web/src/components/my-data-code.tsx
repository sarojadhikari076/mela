import { Paragraph } from '@heroui/react';
import { LOOKUP_CODE_LENGTH } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import type { Control, FieldValues, Path } from 'react-hook-form';

export const UNREACHABLE = "We couldn't reach the server. Try again in a moment.";

export type CodeSentProps = { email: string };

/** Said once, above whichever code field is on screen. */
export function CodeSent({ email }: CodeSentProps) {
  return (
    <Paragraph size="sm" className="text-muted">
      We’ve emailed a code to <span className="font-medium text-foreground">{email}</span>, if we
      hold anything about that address. It works once.
    </Paragraph>
  );
}

export type CodeFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: Path<Values>;
};

/** The same field for both halves, which hold the code in forms of different shapes. */
export function CodeField<Values extends FieldValues>({ control, name }: CodeFieldProps<Values>) {
  return (
    <FormTextField
      autoComplete="one-time-code"
      control={control}
      description={`The ${String(LOOKUP_CODE_LENGTH)} characters in the email.`}
      label="Your code"
      name={name}
    />
  );
}
