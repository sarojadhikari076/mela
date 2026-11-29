import { Text } from '@mela/native/text';
import { PressableFeedback } from 'heroui-native';
import { ScrollView, View } from 'react-native';
import { useTranslations } from 'use-intl';

type TagChipsProps = {
  tags: readonly string[];
  /** The tag chosen, or null for all. */
  value: string | null;
  onChange: (tag: string | null) => void;
};

/** The account's own tags, a thumb's tap each, scrolling sideways past the page's margins. */
export function TagChips({ tags, value, onChange }: TagChipsProps) {
  const t = useTranslations('contacts');
  const chips = [
    { id: null, label: t('allTags') },
    ...tags.map((tag) => ({ id: tag, label: tag })),
  ];

  return (
    <ScrollView
      className="-mx-5"
      contentContainerClassName="gap-2 px-5"
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
    >
      {chips.map(({ id, label }) => {
        const isChosen = id === value;

        return (
          <PressableFeedback
            accessibilityRole="button"
            accessibilityState={{ selected: isChosen }}
            animation={{ scale: { value: 0.96 } }}
            key={id ?? ''}
            onPress={() => {
              onChange(id);
            }}
          >
            <View
              className={`h-9 flex-row items-center rounded-full px-4 ${isChosen ? 'bg-accent' : 'bg-surface'}`}
              style={{ borderCurve: 'continuous' }}
            >
              <Text
                className={`text-sm font-medium ${isChosen ? 'text-accent-foreground' : 'text-foreground'}`}
              >
                {label}
              </Text>
            </View>
          </PressableFeedback>
        );
      })}
    </ScrollView>
  );
}
