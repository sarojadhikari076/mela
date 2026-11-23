import { View } from 'react-native';

import type { IconName } from './icon';
import { IconTile } from './icon-tile';
import { ListRow } from './row';
import { Segment } from './segment';

type ChoiceRowProps<T extends string> = {
  icon: IconName;
  title: string;
  /** Under its title: where it's kept, or what it changes. */
  note?: string;
  choices: readonly T[];
  value: T;
  label: (choice: T) => string;
  onChange: (choice: T) => void;
};

/**
 * A setting with a few answers (decision 1015): its row, led by its icon, saying where it's kept,
 * and its answers as a segmented control under it on the same card, a thumb's tap each. The one
 * in use is chosen already, so tapping it again saves nothing.
 */
export function ChoiceRow<T extends string>({
  icon,
  title,
  note,
  choices,
  value,
  label,
  onChange,
}: ChoiceRowProps<T>) {
  return (
    <View>
      <ListRow leading={<IconTile name={icon} />} subtitle={note} title={title} />
      <View className="px-4 pb-4">
        <Segment
          label={title}
          onChange={onChange}
          options={choices.map((choice) => ({ value: choice, label: label(choice) }))}
          value={value}
        />
      </View>
    </View>
  );
}
