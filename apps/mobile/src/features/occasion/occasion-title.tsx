import type { Occasion } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { ScreenTitle } from '@mela/native/ui/screen-title';
import { Chip } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useOccasionWords } from '../../shared/family/occasion-words';

type OccasionTitleProps = {
  occasion: Pick<Occasion, 'title' | 'kind' | 'date'>;
  /** What the page is, such as the guests, over the function's name. */
  eyebrow: string;
};

/**
 * A function's own page's header (decision 1121), as a palace family's pages have theirs: what the
 * page is, the function's name, large, and its kind and day.
 */
export function OccasionTitle({ occasion, eyebrow }: OccasionTitleProps) {
  const t = useTranslations('occasion');
  const words = useOccasionWords();

  return (
    <View className="gap-2">
      <Text className="text-sm text-muted">{eyebrow}</Text>
      <ScreenTitle variant="page">{words.name(occasion)}</ScreenTitle>
      <View className="flex-row flex-wrap gap-2">
        <Chip color="default" size="sm" variant="soft">
          {t(`kind.${occasion.kind}`)}
        </Chip>
        {occasion.date !== null && (
          <Chip color="default" size="sm" variant="soft">
            {words.bs(occasion.date)}
          </Chip>
        )}
      </View>
    </View>
  );
}
