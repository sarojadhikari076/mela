import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Label } from 'heroui-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { View } from 'react-native';

type ChoicesFieldProps<Values extends FieldValues, Output> = {
  control: Control<Values, unknown, Output>;
  name: FieldPath<Values>;
  label: string;
  /** Under the list: what choosing none means, such as every ticket or any gate. */
  description?: string;
  options: readonly { value: string; label: string }[];
};

/**
 * Several answers from a list that grows with the event, as iOS ticks them (decision 1015): each a
 * row with a tick at its end once chosen, a tap anywhere on its line to change it, so ten tickets or
 * a hundred read as a list rather than wrapping into rows of pills. The field holds the chosen
 * values, in the options' order.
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
    <View accessibilityLabel={label} className="gap-2">
      <Label>{label}</Label>
      <ListCard look="inset">
        {options.map((option) => {
          const isChosen = chosen.includes(option.value);

          return (
            <ListRow
              isSelected={isChosen}
              key={option.value}
              onPress={() => {
                onChange(
                  options
                    .filter((each) =>
                      each.value === option.value ? !isChosen : chosen.includes(each.value),
                    )
                    .map((each) => each.value),
                );
              }}
              title={option.label}
              trailing={
                isChosen ? (
                  <Icon name="check" size={17} tone="accent" weight="semibold" />
                ) : undefined
              }
            />
          );
        })}
      </ListCard>
      {description !== undefined && <Text className="px-1 text-sm text-muted">{description}</Text>}
    </View>
  );
}
