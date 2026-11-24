import { Card, cn, PressableFeedback, Separator, Switch } from 'heroui-native';
import {
  Children,
  createContext,
  Fragment,
  isValidElement,
  useContext,
  type ReactNode,
} from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Text } from '../text';

import { Icon, type IconName } from './icon';

/*
 * A form on a phone, grouped (decision 1080). A form was a column of fields, each a label over a
 * boxed input, 93 points a field, so a ticket's form ran five screens and a field on a card
 * vanished into it. Inside a `FormGroup`, every field is a row of one card instead, as iOS's own
 * Settings, Calendar and Contacts lay a form out and HeroUI's ListGroup draws one: its name at the
 * start, the answer at the end, a hairline between rows, 48 points a field. The card is what
 * stands out from the page, in both themes, so nothing needs a box of its own. A field outside a
 * group (sign-in, a one-field sheet) keeps the label over a boxed input.
 */

const InGroup = createContext(false);

/** Whether a field is a row of a `FormGroup`'s card, which draws it inline. */
export function useIsInFormGroup(): boolean {
  return useContext(InGroup);
}

type FormGroupProps = {
  /** A few words over the card, such as "Price" or "On sale". */
  title?: string;
  /** Under the card: what the group does, or what leaving it empty means. */
  footer?: ReactNode;
  /** The title's line's own end, such as "Add a payer". */
  action?: ReactNode;
  children: ReactNode;
};

/**
 * Fields that belong together on one card, each a row with a hairline between, the group's few
 * words over it and its explanation under it, as iOS's grouped forms are. Rows that render nothing
 * take no line.
 */
export function FormGroup({ title, footer, action, children }: FormGroupProps) {
  const rows = Children.toArray(children).filter(isValidElement);

  return (
    <View className="gap-1.5">
      {(title !== undefined || action !== undefined) && (
        <View className="min-h-6 flex-row items-end justify-between gap-3 px-1">
          {title !== undefined && (
            <Text
              accessibilityRole="header"
              className="flex-1 text-sm font-semibold text-muted"
              numberOfLines={1}
            >
              {title}
            </Text>
          )}
          {action}
        </View>
      )}
      <Card className="overflow-hidden p-0">
        <InGroup value>
          {rows.map((row, index) => (
            <Fragment key={row.key ?? index}>
              {index > 0 && <Separator className="ml-4" />}
              {row}
            </Fragment>
          ))}
        </InGroup>
      </Card>
      {footer !== undefined && footer !== null && (
        <Text className="px-1 text-sm text-muted">{footer}</Text>
      )}
    </View>
  );
}

type RowNoteProps = { error: string | undefined; description: string | undefined };

/** Under a row: what's wrong in the danger colour, read out as it appears, or its explanation. */
function RowNote({ error, description }: RowNoteProps) {
  const isInvalid = error !== undefined && error !== '';
  const note = isInvalid ? error : description;

  if (note === undefined || note === '') {
    return null;
  }

  return (
    <Text
      accessibilityLiveRegion={isInvalid ? 'polite' : undefined}
      className={cn('-mt-1 pb-2.5 text-sm', isInvalid ? 'text-danger' : 'text-muted')}
    >
      {note}
    </Text>
  );
}

type RowLabelProps = { label: string; isInvalid: boolean };

/** A row's name at its start, red with a refusal. */
function RowLabel({ label, isInvalid }: RowLabelProps) {
  return (
    <Text
      className={cn(
        'max-w-[48%] shrink-0 py-2 text-base',
        isInvalid ? 'text-danger' : 'text-foreground',
      )}
      numberOfLines={2}
    >
      {label}
    </Text>
  );
}

type FieldRowProps = {
  label: string;
  /** The answer, at the row's end, or under the label for a paragraph. */
  children: ReactNode;
  /** A refusal, said under the row in the danger colour, the label turning red with it. */
  error?: string;
  /** Under the row, until there's an error to show instead. */
  description?: string;
  /** The label over the answer, for a paragraph or a control as wide as the row. */
  isStacked?: boolean;
  /**
   * A tap anywhere on the row that isn't its control, such as on the label: a field's focus
   * (decision 1082). For a finger only, since the control reads its own label out.
   */
  onPress?: () => void;
};

/**
 * One row of a group: its label at the start and its answer at the end, or the label over a
 * paragraph; a line under it to explain, or to say what's wrong.
 */
export function FieldRow({
  label,
  children,
  error,
  description,
  isStacked = false,
  onPress,
}: FieldRowProps) {
  const isInvalid = error !== undefined && error !== '';

  return (
    <Pressable
      accessible={false}
      className={cn('px-4', isStacked ? 'gap-1 pb-2 pt-3' : '')}
      disabled={onPress === undefined}
      onPress={onPress}
    >
      {isStacked ? (
        <>
          <Text
            className={cn('text-sm font-medium', isInvalid ? 'text-danger' : 'text-muted')}
            numberOfLines={1}
          >
            {label}
          </Text>
          {children}
        </>
      ) : (
        <View className="min-h-12 flex-row items-center gap-3">
          <RowLabel isInvalid={isInvalid} label={label} />
          <View className="min-w-0 flex-1 flex-row items-center justify-end">{children}</View>
        </View>
      )}
      <RowNote description={description} error={error} />
    </Pressable>
  );
}

type SwitchRowProps = {
  label: string;
  /** What turning it on does, in a line or two under the label. */
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  isDisabled?: boolean;
  /** A leading symbol, for a list of settings that each have one. */
  icon?: IconName;
};

/** A yes or no on a row of a group: its label, what it does under it, and the switch at its end. */
export function SwitchRow({
  label,
  description,
  value,
  onChange,
  isDisabled = false,
  icon,
}: SwitchRowProps) {
  return (
    // A tap on its words flips it too, as iOS's Settings rows do (decision 1082). For a finger
    // only: the switch reads its own label out.
    <Pressable
      accessible={false}
      className={cn('min-h-12 flex-row items-center gap-3 px-4 py-2.5', isDisabled && 'opacity-50')}
      disabled={isDisabled}
      onPress={() => {
        onChange(!value);
      }}
    >
      {icon !== undefined && <Icon name={icon} size={18} tone="muted" />}
      <View className="flex-1 gap-0.5">
        <Text className="text-base text-foreground">{label}</Text>
        {description !== undefined && <Text className="text-sm text-muted">{description}</Text>}
      </View>
      <Switch
        accessibilityHint={description}
        accessibilityLabel={label}
        isDisabled={isDisabled}
        isSelected={value}
        onSelectedChange={onChange}
      />
    </Pressable>
  );
}

type ValueRowProps = {
  label: string;
  /** What's chosen, or what an empty one means, muted at the row's end. */
  value: string;
  /** The value in the placeholder's colour, as nothing chosen yet. */
  isEmpty?: boolean;
  onPress: () => void;
  /** A menu by the row (up and down), or a sheet or page (onwards). */
  opens?: 'menu' | 'sheet';
  isDisabled?: boolean;
  error?: string;
  description?: string;
  accessibilityHint?: string;
};

/**
 * A choice on a row of a group: its label, the answer at the end in the muted colour with the
 * mark iOS gives a menu (up and down) or a page (onwards), lit on press as a list row is.
 */
export function ValueRow({
  label,
  value,
  isEmpty = false,
  onPress,
  opens = 'sheet',
  isDisabled = false,
  error,
  description,
  accessibilityHint,
}: ValueRowProps) {
  return (
    <PressableFeedback
      accessibilityHint={accessibilityHint}
      accessibilityLabel={`${label}, ${value}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      animation={false}
      className={cn(isDisabled && 'opacity-50')}
      isDisabled={isDisabled}
      onPress={onPress}
    >
      {Platform.OS === 'ios' ? <PressableFeedback.Highlight /> : <PressableFeedback.Ripple />}
      <View className="px-4">
        <View className="min-h-12 flex-row items-center gap-3">
          <RowLabel isInvalid={error !== undefined && error !== ''} label={label} />
          <Text
            className={cn(
              'flex-1 text-right text-base',
              isEmpty ? 'text-field-placeholder' : 'text-muted',
            )}
            numberOfLines={1}
          >
            {value}
          </Text>
          <Icon
            name={opens === 'menu' ? 'chevronUpDown' : 'chevronRight'}
            size={opens === 'menu' ? 13 : 12}
            tone="muted"
            weight="semibold"
          />
        </View>
        <RowNote description={description} error={error} />
      </View>
    </PressableFeedback>
  );
}

type WideRowProps = { children: ReactNode };

/** A control as wide as the row, such as a segmented choice, with the row's padding. */
export function WideRow({ children }: WideRowProps) {
  return <View className="px-3 py-2.5">{children}</View>;
}
