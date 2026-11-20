import { Alert, Description, FieldError, Input, Label, TextField } from 'heroui-native';
import type { ReactNode } from 'react';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import type { TextInputProps } from 'react-native';

/** What each kind of field tells the keyboard and the phone's password manager. */
const KINDS = {
  // No autocorrect or spelling check: an address or a code is never a word to put right.
  email: {
    autoCapitalize: 'none',
    autoComplete: 'email',
    autoCorrect: false,
    spellCheck: false,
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
    autoCorrect: false,
    spellCheck: false,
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
  /**
   * What the keyboard's Return key does: moves on to the next field, which the form focuses, or
   * sends the form. Left out, it only puts the keyboard away, as for a step that can't be undone.
   */
  onReturn?: { next: () => void } | { send: () => void };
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
  onReturn,
}: FormFieldProps<Values, Output>) {
  // Taken apart, as the React Compiler's rules read the whole of `field` as a ref once its `ref` is used.
  const {
    field: { ref, value, onBlur, onChange },
    fieldState,
  } = useController({ control, name });
  const isNext = onReturn !== undefined && 'next' in onReturn;

  return (
    <TextField isInvalid={fieldState.invalid}>
      <Label>{label}</Label>
      <Input
        accessibilityLabel={label}
        autoFocus={autoFocus}
        onBlur={onBlur}
        onChangeText={onChange}
        onSubmitEditing={onReturn && (isNext ? onReturn.next : onReturn.send)}
        // So the form can focus the field, as the one before it moves on (`setFocus`).
        ref={ref}
        returnKeyType={onReturn && (isNext ? 'next' : 'go')}
        // Moving on keeps the keyboard up rather than dropping it between the two fields.
        submitBehavior={isNext ? 'submit' : 'blurAndSubmit'}
        value={typeof value === 'string' ? value : ''}
        {...KINDS[kind]}
      />
      {description !== undefined && !fieldState.invalid && <Description>{description}</Description>}
      <FieldError>{fieldState.error?.message}</FieldError>
    </TextField>
  );
}

type NoticeProps = {
  status: 'danger' | 'success' | 'warning';
  title: string;
  children?: ReactNode;
};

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
