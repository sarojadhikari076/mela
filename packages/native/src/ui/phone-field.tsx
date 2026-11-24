import { Description, FieldError, InputGroup, Label, Select, TextField } from 'heroui-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Pressable, View } from 'react-native';

import { Text } from '../text';

import { useFocusable } from './form-field';
import { Icon } from './icon';

export type DialCode = { value: string; label: string; dial: string };

type PhoneFieldProps<Values extends FieldValues, Output> = {
  control: Control<Values, unknown, Output>;
  name: FieldPath<Values>;
  /** The field holding the country, where there's more than one to choose. */
  countryName: FieldPath<Values>;
  countries: readonly DialCode[];
  label: string;
  description?: string;
  /** On a card, the field takes the contrasting fill (decision 1015). */
  isOnCard?: boolean;
};

/**
 * A mobile number with its country code inside the field, before the number, as iOS's own phone
 * fields write it (decision 1015): "+44 ⌄" a tap away from the other countries Mela can text, so
 * however many there are, the form keeps one line for it. With one country, its code alone.
 */
export function PhoneField<Values extends FieldValues, Output>({
  control,
  name,
  countryName,
  countries,
  label,
  description,
  isOnCard = false,
}: PhoneFieldProps<Values, Output>) {
  const {
    field: { ref: attach, value, onBlur, onChange },
    fieldState,
  } = useController({ control, name });
  const {
    field: { value: country, onChange: onCountry },
  } = useController({ control, name: countryName });
  const chosen = countries.find((each) => each.value === country) ?? countries[0];
  const { ref: inputRef, focus } = useFocusable(attach);

  return (
    <TextField isInvalid={fieldState.invalid}>
      {/* A tap on the label puts the cursor in the number, as a web form's label does (1082). */}
      <Pressable accessible={false} onPress={focus}>
        <Label>{label}</Label>
      </Pressable>
      <InputGroup>
        <InputGroup.Prefix>
          {countries.length > 1 && chosen ? (
            <Select
              onValueChange={(option) => {
                if (option) {
                  onCountry(option.value);
                }
              }}
              value={{ value: chosen.value, label: chosen.label }}
            >
              <Select.Trigger accessibilityLabel={chosen.label} variant="unstyled">
                <View className="h-full flex-row items-center gap-1 pr-1">
                  <Text className="text-base text-foreground tabular-nums">{`+${chosen.dial}`}</Text>
                  <Icon name="chevronDown" size={11} tone="muted" weight="bold" />
                </View>
              </Select.Trigger>
              <Select.Portal>
                <Select.Overlay />
                <Select.Content placement="bottom" presentation="popover" width={240}>
                  {countries.map((each) => (
                    <Select.Item
                      key={each.value}
                      label={`${each.label} +${each.dial}`}
                      value={each.value}
                    />
                  ))}
                </Select.Content>
              </Select.Portal>
            </Select>
          ) : (
            <Text className="text-base text-muted tabular-nums">{`+${chosen?.dial ?? ''}`}</Text>
          )}
        </InputGroup.Prefix>
        <InputGroup.Input
          accessibilityLabel={label}
          autoComplete="off"
          keyboardType="phone-pad"
          onBlur={onBlur}
          onChangeText={onChange}
          ref={inputRef}
          textContentType="telephoneNumber"
          value={typeof value === 'string' ? value : ''}
          variant={isOnCard ? 'secondary' : 'primary'}
        />
      </InputGroup>
      {description !== undefined && !fieldState.invalid && <Description>{description}</Description>}
      <FieldError>{fieldState.error?.message}</FieldError>
    </TextField>
  );
}
