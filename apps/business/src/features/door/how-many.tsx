import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Button, Card } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Stepper } from '../../shared/stepper';

export type HowManyProps = {
  /** What the pass lets in, and how many are in on it already. */
  admits: number;
  inside: number;
  onLetIn: (people: number) => void;
  onCancel: () => void;
};

/**
 * A household's pass (doc 22, P2c; decision 930): how many are coming in now, up to what it still
 * admits, before it is sent. Late arrivals on a pass already in are asked the same way. In the
 * reader's place, the count large in the middle and the button that lets them in under the thumb.
 */
export function HowMany({ admits, inside, onLetIn, onCancel }: HowManyProps) {
  const t = useTranslations('door.howMany');
  const left = Math.max(1, admits - inside);
  const [count, setCount] = useState(left);

  return (
    <Card className="flex-1 justify-between gap-6 p-5">
      <View className="flex-1 items-center justify-center gap-6">
        <IconTile name="guests" size="lg" />
        <View className="items-center gap-1">
          <Text
            accessibilityRole="header"
            className="text-center text-xl font-semibold text-foreground"
          >
            {inside === 0 ? t('title') : t('moreTitle')}
          </Text>
          <Text className="text-center text-sm text-muted">
            {inside === 0 ? t('admits', { admits }) : t('inside', { inside, admits })}
          </Text>
        </View>
        <Stepper
          fewerLabel={t('fewer')}
          max={left}
          min={1}
          moreLabel={t('more')}
          onChange={setCount}
          value={count}
        />
      </View>
      <View className="gap-2">
        <Button
          onPress={() => {
            onLetIn(count);
          }}
          size="lg"
        >
          <Icon name="arrival" size={18} tone="accent-foreground" />
          <Button.Label>{t('letIn', { count })}</Button.Label>
        </Button>
        <Button onPress={onCancel} size="lg" variant="ghost">
          {t('cancel')}
        </Button>
      </View>
    </Card>
  );
}
