import { FieldRow, useIsInFormGroup } from '@mela/native/ui/form-group';
import { Segment } from '@mela/native/ui/segment';
import { Label, TagGroup } from 'heroui-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { ScrollView, View } from 'react-native';

import { SelectField } from './select-field';

/** A field and a notice, as both apps' forms have them (`@mela/native`). */
export { FormField, Notice } from '@mela/native/ui/form-field';
/** A form's groups and their rows (decision 1080). */
export { FieldRow, FormGroup, SwitchRow, WideRow } from '@mela/native/ui/form-group';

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
const PILLS_MOST = 5;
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
  const isInGroup = useIsInFormGroup();
  const isPicker =
    isOpenEnded ||
    options.length > PILLS_MOST ||
    options.some((option) => option.label.length > PILL_LABEL_MOST);

  const text = typeof value === 'string' ? value : null;

  // On a group's row, two or three short answers are a segmented control under the label, and
  // anything more a menu at the row's end: pills don't fit a row (decision 1080).
  if (isInGroup && !isPicker && options.length <= 3) {
    return <SegmentRow label={label} onChange={onChange} options={options} value={text} />;
  }

  return isPicker || isInGroup ? (
    <SelectField label={label} onChange={onChange} options={options} value={text} />
  ) : (
    <Pills label={label} onChange={onChange} options={options} value={text} />
  );
}

type OneOfProps = {
  label: string;
  options: readonly { value: string; label: string }[];
  value: string | null;
  onChange: (value: string) => void;
};

/** Two or three short answers on a group's row: a segmented control under the label. */
function SegmentRow({ label, options, value, onChange }: OneOfProps) {
  return (
    <FieldRow isStacked label={label}>
      <View className="pb-1 pt-1">
        <Segment
          label={label}
          onChange={(chosen) => {
            onChange(chosen);
          }}
          options={options}
          value={value ?? options[0]?.value ?? ''}
        />
      </View>
    </FieldRow>
  );
}

/** A few short answers outside a group: pills in one row that scrolls sideways. */
function Pills({ label, options, value, onChange }: OneOfProps) {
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
          selectedKeys={value === null ? [] : [value]}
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
