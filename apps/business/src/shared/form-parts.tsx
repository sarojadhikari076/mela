import { Text } from '@mela/native/text';
import {
  Alert,
  Description,
  FieldError,
  Input,
  InputGroup,
  Label,
  TagGroup,
  TextField,
} from 'heroui-native';
import type { ReactNode } from 'react';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { ScrollView, View, type TextInputProps } from 'react-native';

import { SelectField } from './select-field';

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
  // Someone else's address, such as a buyer's at the box office: not the account's own.
  theirEmail: {
    autoCapitalize: 'none',
    autoComplete: 'off',
    autoCorrect: false,
    spellCheck: false,
    keyboardType: 'email-address',
    textContentType: 'none',
  },
  // The person's own name, which the phone fills in from their card.
  name: { autoCapitalize: 'words', autoComplete: 'name', textContentType: 'name' },
  // An organisation's name, which the phone may know from the person's own card.
  organisation: { autoCapitalize: 'words', autoComplete: 'organization', autoCorrect: false },
  // What a venue calls a hall, a package or a dish: as written, nothing for the phone to fill in.
  itemName: { autoCapitalize: 'sentences', autoComplete: 'off' },
  // Someone else's name and number, taken down from a call: nothing for the phone to fill in.
  familyName: { autoCapitalize: 'words', autoComplete: 'off', autoCorrect: false },
  phone: { autoComplete: 'off', keyboardType: 'phone-pad', textContentType: 'none' },
  // A count already there is selected as the field opens, so typing replaces it.
  count: { autoComplete: 'off', keyboardType: 'number-pad', selectTextOnFocus: true },
  amount: { autoComplete: 'off', keyboardType: 'decimal-pad' },
  share: { autoComplete: 'off', keyboardType: 'decimal-pad' },
  // A wallet's transaction id or a bill number: letters and digits as written, never corrected.
  reference: {
    autoCapitalize: 'characters',
    autoComplete: 'off',
    autoCorrect: false,
    spellCheck: false,
  },
  // A page's address: lower case, never corrected, on the keyboard with a full stop and a slash.
  address: {
    autoCapitalize: 'none',
    autoComplete: 'off',
    autoCorrect: false,
    keyboardType: 'url',
    spellCheck: false,
  },
  note: { autoCapitalize: 'sentences', multiline: true, numberOfLines: 3 },
  // A paragraph, such as an organisation's About or a venue's terms: tall enough to read back.
  paragraph: {
    autoCapitalize: 'sentences',
    multiline: true,
    style: { minHeight: 112, paddingTop: 12 },
    textAlignVertical: 'top',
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
  isDisabled?: boolean;
  /** Before what's typed, such as an amount's currency, "Rs" or "£". */
  prefix?: string;
  /** Inside the empty field, as an example of what goes in it. */
  placeholder?: string;
  /** On a card, the field takes the contrasting fill so it doesn't vanish into it (1015). */
  isOnCard?: boolean;
  /**
   * One of a row of fields under a heading of their own, such as a choice's name, cost and stock:
   * its label goes to VoiceOver and TalkBack alone.
   */
  isLabelHidden?: boolean;
  /**
   * What the keyboard's Return key does: moves on to the next field, which the form focuses, or
   * sends the form. Left out, it only puts the keyboard away, as for a step that can't be undone.
   */
  onReturn?: { next: () => void } | { send: () => void };
};

/**
 * What the keyboard's Return key does: moves on, keeping the keyboard up between the two fields,
 * or sends the form; with neither, it only puts the keyboard away.
 */
function returnProps(onReturn: FormFieldProps<FieldValues, unknown>['onReturn']) {
  if (onReturn === undefined) {
    return { submitBehavior: 'blurAndSubmit' } as const;
  }

  return 'next' in onReturn
    ? ({ onSubmitEditing: onReturn.next, returnKeyType: 'next', submitBehavior: 'submit' } as const)
    : ({
        onSubmitEditing: onReturn.send,
        returnKeyType: 'go',
        submitBehavior: 'blurAndSubmit',
      } as const);
}

/**
 * One field of a form. The input names itself for VoiceOver and TalkBack, which HeroUI
 * Native's `Label` doesn't do for it, and says what the password manager should fill.
 */
export function FormField<Values extends FieldValues, Output>({
  control,
  name,
  label,
  kind,
  description,
  autoFocus,
  isDisabled,
  prefix,
  placeholder,
  isOnCard = false,
  isLabelHidden = false,
  onReturn,
}: FormFieldProps<Values, Output>) {
  // Taken apart, as the React Compiler's rules read the whole of `field` as a ref once its `ref` is used.
  const {
    field: { ref, value, onBlur, onChange },
    fieldState,
  } = useController({ control, name });
  const input = {
    accessibilityLabel: label,
    autoFocus,
    onBlur,
    onChangeText: onChange,
    placeholder,
    // So the form can focus the field, as the one before it moves on (`setFocus`).
    ref,
    value: typeof value === 'string' ? value : '',
    variant: isOnCard ? 'secondary' : 'primary',
    ...returnProps(onReturn),
    ...KINDS[kind],
  } as const;

  return (
    <TextField isDisabled={isDisabled} isInvalid={fieldState.invalid}>
      {!isLabelHidden && <Label>{label}</Label>}
      {prefix === undefined ? (
        <Input {...input} />
      ) : (
        // The currency sits in the field, before the figure, as a till's display shows it.
        <InputGroup>
          <InputGroup.Prefix isDecorative>
            <Text className="text-base text-muted">{prefix}</Text>
          </InputGroup.Prefix>
          <InputGroup.Input {...input} />
        </InputGroup>
      )}
      {description !== undefined && !fieldState.invalid && <Description>{description}</Description>}
      <FieldError>{fieldState.error?.message}</FieldError>
    </TextField>
  );
}

type ChoiceFieldProps<Values extends FieldValues, Output> = {
  control: Control<Values, unknown, Output>;
  name: FieldPath<Values>;
  label: string;
  options: readonly { value: string; label: string }[];
  /**
   * A list read from data, such as the team or a venue's packages, which can grow without end:
   * always a picker.
   */
  isOpenEnded?: boolean;
};

/** Past this many answers, or with a label this long, pills give way to a picker. */
const PILLS_MOST = 7;
const PILL_LABEL_MOST = 16;

/**
 * One of a few answers, as pills a thumb taps once in a row that scrolls sideways rather than
 * wrapping onto a second line: how a family paid, the occasion. A list read from data, or one whose
 * words run long, is a picker field instead (decision 1015), so the form keeps its shape however
 * the list grows.
 */
export function ChoiceField<Values extends FieldValues, Output>({
  control,
  name,
  label,
  options,
  isOpenEnded = false,
}: ChoiceFieldProps<Values, Output>) {
  const {
    field: { value, onChange },
  } = useController({ control, name });
  const isPicker =
    isOpenEnded ||
    options.length > PILLS_MOST ||
    options.some((option) => option.label.length > PILL_LABEL_MOST);

  if (isPicker) {
    return (
      <SelectField
        label={label}
        onChange={onChange}
        options={options}
        value={typeof value === 'string' ? value : null}
      />
    );
  }

  return (
    <View className="gap-2">
      <Label>{label}</Label>
      <ScrollView
        className="-mx-5"
        contentContainerClassName="px-5"
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
      >
        <TagGroup
          accessibilityLabel={label}
          onSelectionChange={(keys) => {
            const [chosen] = [...keys];

            if (chosen !== undefined) {
              onChange(String(chosen));
            }
          }}
          selectedKeys={typeof value === 'string' ? [value] : []}
          selectionMode="single"
        >
          <TagGroup.List className="flex-nowrap">
            {options.map((option) => (
              <TagGroup.Item key={option.value} id={option.value}>
                {option.label}
              </TagGroup.Item>
            ))}
          </TagGroup.List>
        </TagGroup>
      </ScrollView>
    </View>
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
