import { Text } from '@mela/native/text';
import { ListSearch } from '@mela/native/ui/paged-list';
import { View } from 'react-native';

type SearchHeaderProps = {
  title: string;
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
};

/**
 * Search's head on Android (decision 1053). Android's toolbar has no large title and keeps its
 * search behind an icon, a tap before every search, so the page draws Mela's own large title, as
 * Discover's place is, with the field always there under it. iOS keeps its own search bar.
 */
export function SearchHeader({ title, placeholder, value, onChange }: SearchHeaderProps) {
  return (
    <View className="gap-3 px-5 pb-2 pt-3">
      <Text
        accessibilityRole="header"
        className="text-[34px] font-bold leading-[41px] text-foreground"
      >
        {title}
      </Text>
      <ListSearch label={placeholder} onChange={onChange} value={value} />
    </View>
  );
}
