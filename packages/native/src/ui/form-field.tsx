import {
  Alert,
  cn,
  Description,
  FieldError,
  Input,
  InputGroup,
  Label,
  TextField,
  useThemeColor,
} from 'heroui-native';
import { useRef, type ReactNode } from 'react';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import {
  Pressable,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { Text } from '../text';

import { KINDS, returnProps, type ReturnKey } from './field-kinds';
import { FieldRow, useIsInFormGroup } from './form-group';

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
  onReturn?: ReturnKey;
  /**
   * In a group, the answer under its name across the row rather than at its end: a line of
   * words, such as an event's summary, that a row's end would cut short.
   */
  isStacked?: boolean;
};

/** Focus draws a field's edge in the text colour: the accent is a brand's red, and a red ring
 * read as a refusal before anything was typed (decision 1080). A refusal keeps the danger edge. */
const FOCUS_IN_TEXT = 'ios:focus:outline-foreground android:focus:border-foreground';

/**
 * The input's own handle beside the form's, so a tap on the field's label, or anywhere on its
 * row, puts the cursor in it as a web page's `<label for>` does (decision 1082). The form keeps
 * its handle for `setFocus`.
 */
export function useFocusable(attach: (node: TextInputInstance | null) => void) {
  const own = useRef<TextInputInstance | null>(null);

  return {
    ref: (node: TextInputInstance | null) => {
      own.current = node;
      attach(node);
    },
    focus: () => {
      own.current?.focus();
    },
  };
}

/**
 * One field of a form. The input names itself for VoiceOver and TalkBack, which HeroUI
 * Native's `Label` doesn't do for it, and says what the password manager should fill. In a
 * `FormGroup` it is a row of the group's card (decision 1080); elsewhere, a label over a box.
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
  isStacked = false,
}: FormFieldProps<Values, Output>) {
  const isInGroup = useIsInFormGroup();
  // Taken apart, as the React Compiler's rules read the whole of `field` as a ref once its `ref` is used.
  const {
    field: { ref, value, onBlur, onChange },
    fieldState,
  } = useController({ control, name });
  const input: TextInputProps = {
    accessibilityLabel: label,
    autoFocus,
    onBlur,
    onChangeText: onChange,
    placeholder,
    value: typeof value === 'string' ? value : '',
    ...returnProps(onReturn),
    ...KINDS[kind],
  };
  const error = fieldState.error?.message;

  return isInGroup ? (
    <GroupedInput
      description={description}
      error={error}
      input={input}
      inputRef={ref}
      isDisabled={isDisabled}
      isMultiline={kind === 'note' || kind === 'paragraph'}
      isStacked={isStacked}
      label={label}
      prefix={prefix}
    />
  ) : (
    <BoxedInput
      description={description}
      error={error}
      input={input}
      inputRef={ref}
      isDisabled={isDisabled}
      isLabelHidden={isLabelHidden}
      isOnCard={isOnCard}
      label={label}
      prefix={prefix}
    />
  );
}

type InputParts = {
  label: string;
  /** What the text input is given: its words, its keyboard, what Return does. */
  input: TextInputProps;
  /** So the form can focus the field, as the one before it moves on (`setFocus`). */
  inputRef: (node: TextInputInstance | null) => void;
  prefix: string | undefined;
  error: string | undefined;
  description: string | undefined;
  isDisabled: boolean | undefined;
};

type BoxedInputProps = InputParts & { isOnCard: boolean; isLabelHidden: boolean };

/** A label over a boxed input, its explanation or refusal under it, as HeroUI draws a field. */
function BoxedInput({
  label,
  input,
  inputRef,
  prefix,
  error,
  description,
  isDisabled,
  isOnCard,
  isLabelHidden,
}: BoxedInputProps) {
  const isInvalid = error !== undefined;
  const { ref, focus } = useFocusable(inputRef);
  const box = {
    ...input,
    ref,
    variant: isOnCard ? 'secondary' : 'primary',
    className: isInvalid ? undefined : FOCUS_IN_TEXT,
  } as const;

  return (
    <TextField isDisabled={isDisabled} isInvalid={isInvalid}>
      {!isLabelHidden && (
        // The field reads its own label to VoiceOver and TalkBack: this is for a finger only.
        <Pressable accessible={false} onPress={focus}>
          <Label>{label}</Label>
        </Pressable>
      )}
      {prefix === undefined ? (
        <Input {...box} />
      ) : (
        // The currency sits in the field, before the figure, as a till's display shows it.
        <InputGroup>
          <InputGroup.Prefix isDecorative>
            <Text className="text-base text-muted">{prefix}</Text>
          </InputGroup.Prefix>
          <InputGroup.Input {...box} />
        </InputGroup>
      )}
      {description !== undefined && !isInvalid && <Description>{description}</Description>}
      <FieldError>{error}</FieldError>
    </TextField>
  );
}

type GroupedInputProps = InputParts & { isMultiline: boolean; isStacked: boolean };

/**
 * A field as a row of a `FormGroup` (decision 1080): its label at the start and what's typed at
 * the end, in the text colour, with no box of its own; a note, a paragraph or a line of words
 * under its label, across the row. An amount's currency sits just before its figure.
 */
function GroupedInput({
  label,
  input,
  inputRef,
  prefix,
  error,
  description,
  isDisabled,
  isMultiline,
  isStacked,
}: GroupedInputProps) {
  const [placeholder, accent] = useThemeColor(['field-placeholder', 'accent']);
  const { ref, focus } = useFocusable(inputRef);
  const isAcross = isMultiline || isStacked;
  const field = (
    <TextInput
      {...input}
      // A line of words across the row wraps rather than scrolls: Android opens a one-line field
      // scrolled to its cursor, which showed a summary's end and hid its start. Return still
      // moves on or sends, as the form's own `returnProps` say (decision 1081).
      multiline={isMultiline || isStacked}
      className={cn(
        // Inter, as every other word on the row: a bare TextInput draws in the system's font.
        'font-normal text-base text-foreground',
        inputLayout({ isMultiline, isStacked, hasPrefix: prefix !== undefined }),
        isDisabled === true && 'opacity-50',
      )}
      editable={isDisabled !== true}
      placeholderTextColor={placeholder}
      ref={ref}
      selectionColor={accent}
      // A line height lowers a one-line field's text on iOS, off its label's line: left to the
      // field, the text centres on the row as the label does.
      style={isMultiline ? input.style : { lineHeight: undefined }}
      textAlignVertical={isMultiline ? 'top' : 'center'}
    />
  );

  return (
    <FieldRow
      description={description}
      error={error}
      isStacked={isAcross}
      label={label}
      onPress={isDisabled === true ? undefined : focus}
    >
      {prefix === undefined || isAcross ? (
        field
      ) : (
        <View className="flex-1 flex-row items-center justify-end gap-1.5">
          <Text className="text-base text-muted">{prefix}</Text>
          {field}
        </View>
      )}
    </FieldRow>
  );
}

type LayoutArgs = { isMultiline: boolean; isStacked: boolean; hasPrefix: boolean };

/** Where the typed words sit: across the row under the label, or at its end. */
function inputLayout({ isMultiline, isStacked, hasPrefix }: LayoutArgs): string {
  if (isMultiline) {
    return 'min-h-16 py-1';
  }

  if (isStacked) {
    return 'min-h-10 py-1';
  }

  // After a currency the figure sizes to itself, so the two read together at the end.
  return hasPrefix ? 'min-h-12 min-w-16 shrink py-3 text-right' : 'min-h-12 flex-1 py-3 text-right';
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
