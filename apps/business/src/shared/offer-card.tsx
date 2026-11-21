import { Button, Card } from 'heroui-native';
import { View } from 'react-native';

export type OfferCardProps = {
  title: string;
  lead: string;
  turnOn: string;
  notNow: string;
  onTurnOn: () => void;
  onDismiss: () => void;
};

/**
 * Something the app offers once, under Today's header, saying what it is before the phone asks:
 * the app lock (decision 981) and pushes (decision 1001).
 */
export function OfferCard({ title, lead, turnOn, notNow, onTurnOn, onDismiss }: OfferCardProps) {
  return (
    <Card>
      <Card.Body className="gap-3">
        <Card.Title>{title}</Card.Title>
        <Card.Description>{lead}</Card.Description>
        <View className="flex-row gap-3">
          <Button onPress={onTurnOn} size="sm">
            {turnOn}
          </Button>
          <Button onPress={onDismiss} size="sm" variant="tertiary">
            {notNow}
          </Button>
        </View>
      </Card.Body>
    </Card>
  );
}
