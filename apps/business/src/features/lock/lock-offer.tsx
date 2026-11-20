import { Button, Card } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

export type LockOfferProps = {
  methodName: string;
  onTurnOn: () => void;
  onDismiss: () => void;
};

/** The app lock, offered once after the first sign-in on a phone (decision 981). */
export function LockOffer({ methodName, onTurnOn, onDismiss }: LockOfferProps) {
  const t = useTranslations('lock');

  return (
    <Card>
      <Card.Body className="gap-3">
        <Card.Title>{t('offer', { method: methodName })}</Card.Title>
        <Card.Description>{t('offerLead')}</Card.Description>
        <View className="flex-row gap-3">
          <Button onPress={onTurnOn} size="sm">
            {t('turnOn')}
          </Button>
          <Button onPress={onDismiss} size="sm" variant="tertiary">
            {t('notNow')}
          </Button>
        </View>
      </Card.Body>
    </Card>
  );
}
