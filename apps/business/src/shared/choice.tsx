import { Label, TagGroup } from 'heroui-native';

type ChoiceProps<Value extends string | number> = {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  /** Its label shown above the tags, where the screen doesn't already say what they choose. */
  isLabelShown?: boolean;
};

/**
 * A few answers as tags a thumb taps once, held by the screen rather than a form: the Home's range
 * and currency, or what a refund takes back.
 */
export function Choice<Value extends string | number>({
  label,
  value,
  options,
  onChange,
  isLabelShown = false,
}: ChoiceProps<Value>) {
  return (
    <TagGroup
      accessibilityLabel={label}
      onSelectionChange={(keys) => {
        const chosen = options.find((option) => keys.has(String(option.value)));

        if (chosen) {
          onChange(chosen.value);
        }
      }}
      selectedKeys={[String(value)]}
      selectionMode="single"
    >
      <Label className={isLabelShown ? undefined : 'sr-only'}>{label}</Label>
      <TagGroup.List>
        {options.map((option) => (
          <TagGroup.Item id={String(option.value)} key={String(option.value)}>
            {option.label}
          </TagGroup.Item>
        ))}
      </TagGroup.List>
    </TagGroup>
  );
}
