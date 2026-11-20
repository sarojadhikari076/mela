import { Alert, Description, FieldError, Input, Label, TextField } from 'heroui-native';
import type { ReactNode } from 'react';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import type { TextInputProps } from 'react-native';

/** What each kind of field tells the keyboard and the phone's password manager. */
const KINDS = {
  email: {
    autoCapitalize: 'none',
    autoComplete: 'email',
    keyboardType: 'email-address',
    textContentType: 'username',
  },
  password: {
    autoComplete: 'current-password',
    secureTextEntry: true,
    textContentType: 'password',
  },
  newPassword: {
    autoComplete: 'new-password',
    secureTextEntry: true,
    textContentType: 'newPassword',
  },
  code: {
    autoCapitalize: 'none',
    autoComplete: 'one-time-code',
    textContentType: 'oneTimeCode',
  },
} satisfies Record<string, TextInputProps>;

type FormFieldProps<Values extends FieldValues, Output> = {
  control: Control<Values, unknown, Output>;
  name: FieldPath<Values>;
  label: string;
  kind: keyof typeof KINDS;
  /** Under the field, until there's an error to show instead. */
  description?: string;
  autoFocus?: boolean;
};

/**
 * One field of a sign-in form. The input names itself for VoiceOver and TalkBack, which HeroUI
 * Native's `Label` doesn't do for it, and says what the password manager should fill.
 */
export function FormField<Values extends FieldValues, Output>({
  control,
  name,
  label,
  kind,
  description,
  autoFocus,
}: FormFieldProps<Values, Output>) {
  const { field, fieldState } = useController({ control, name });

  return (
    <TextField isInvalid={fieldState.invalid}>
      <Label>{label}</Label>
      <Input
        accessibilityLabel={label}
        autoFocus={autoFocus}
        onBlur={field.onBlur}
        onChangeText={field.onChange}
        value={typeof field.value === 'string' ? field.value : ''}
        {...KINDS[kind]}
      />
      {description !== undefined && !fieldState.invalid && <Description>{description}</Description>}
      <FieldError>{fieldState.error?.message}</FieldError>
    </TextField>
  );
}

type NoticeProps = { status: 'danger' | 'success'; title: string; children?: ReactNode };

/** A problem, or news such as an email being on its way, read out as it appears. */
export function Notice({ status, title, children }: NoticeProps) {
  return (
    // Its own role on React Native, which HeroUI Native's `Alert` leaves unset, and one element,
    // so VoiceOver and TalkBack read the title and the description together.
    <Alert accessibilityLiveRegion="polite" accessibilityRole="alert" accessible status={status}>
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{title}</Alert.Title>
        {children !== undefined && <Alert.Description>{children}</Alert.Description>}
      </Alert.Content>
    </Alert>
  );
}
