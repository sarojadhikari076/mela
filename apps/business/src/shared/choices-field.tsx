import { Description, Label, TagGroup } from 'heroui-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

type ChoicesFieldProps<Values extends FieldValues, Output> = {
  control: Control<Values, unknown, Output>;
  name: FieldPath<Values>;
  label: string;
  /** Under the tags: what choosing none means, such as every ticket or any gate. */
  description?: string;
  options: readonly { value: string; label: string }[];
};

/**
 * Several of a few answers, as tags a thumb taps on and off: the tickets a gate lets through, or
 * the gates someone scans at. The field holds the chosen values, in the options' order.
 */
export function ChoicesField<Values extends FieldValues, Output>({
  control,
  name,
  label,
  description,
  options,
}: ChoicesFieldProps<Values, Output>) {
  const {
    field: { value, onChange },
  } = useController({ control, name });
  const chosen: readonly string[] = Array.isArray(value) ? value : [];

  return (
    <TagGroup
      accessibilityLabel={label}
      onSelectionChange={(keys) => {
        onChange(options.filter((option) => keys.has(option.value)).map((option) => option.value));
      }}
      selectedKeys={chosen}
      selectionMode="multiple"
    >
      <Label>{label}</Label>
      <TagGroup.List>
        {options.map((option) => (
          <TagGroup.Item id={option.value} key={option.value}>
            {option.label}
          </TagGroup.Item>
        ))}
      </TagGroup.List>
      {description !== undefined && <Description>{description}</Description>}
    </TagGroup>
  );
}
