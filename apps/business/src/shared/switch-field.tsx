import { Description, Label, Surface, Switch } from 'heroui-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { View } from 'react-native';

type SwitchFieldProps<Values extends FieldValues, Output> = {
  control: Control<Values, unknown, Output>;
  name: FieldPath<Values>;
  label: string;
  /** What turning it on does, such as what an email carries. */
  description: string;
};

/** A yes or no a form asks, such as emailing the tickets, with what saying yes does. */
export function SwitchField<Values extends FieldValues, Output>({
  control,
  name,
  label,
  description,
}: SwitchFieldProps<Values, Output>) {
  const {
    field: { value, onChange },
  } = useController({ control, name });

  return (
    <Surface className="flex-row items-center gap-4">
      <View className="flex-1 gap-1">
        <Label>{label}</Label>
        <Description>{description}</Description>
      </View>
      <Switch accessibilityLabel={label} isSelected={value === true} onSelectedChange={onChange} />
    </Surface>
  );
}
