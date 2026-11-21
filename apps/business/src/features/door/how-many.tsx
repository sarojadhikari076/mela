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
 * admits, before it is sent. Late arrivals on a pass already in are asked the same way.
 */
export function HowMany({ admits, inside, onLetIn, onCancel }: HowManyProps) {
  const t = useTranslations('door.howMany');
  const left = Math.max(1, admits - inside);
  const [count, setCount] = useState(left);

  return (
    <Card>
      <Card.Body className="gap-4">
        <Card.Title>{inside === 0 ? t('title') : t('moreTitle')}</Card.Title>
        <Card.Description>
          {inside === 0 ? t('admits', { admits }) : t('inside', { inside, admits })}
        </Card.Description>
        <View className="items-center">
          <Stepper
            fewerLabel={t('fewer')}
            max={left}
            min={1}
            moreLabel={t('more')}
            onChange={setCount}
            value={count}
          />
        </View>
        <View className="flex-row gap-3">
          <Button
            className="flex-1"
            onPress={() => {
              onLetIn(count);
            }}
          >
            {t('letIn', { count })}
          </Button>
          <Button onPress={onCancel} variant="tertiary">
            {t('cancel')}
          </Button>
        </View>
      </Card.Body>
    </Card>
  );
}
