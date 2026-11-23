import { Label, TagGroup } from 'heroui-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { ScrollView, View } from 'react-native';

import { SelectField } from './select-field';

/** A field and a notice, as both apps' forms have them (`@mela/native`). */
export { FormField, Notice } from '@mela/native/ui/form-field';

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
