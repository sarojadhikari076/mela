import { Button, Card } from 'heroui-native';
import { useTranslations } from 'use-intl';

export type DoorCardProps = { onOpen: () => void };

/** The way to the door from home, for anyone who scans (decision 1005). */
export function DoorCard({ onOpen }: DoorCardProps) {
  const t = useTranslations('door.card');

  return (
    <Card>
      <Card.Body className="gap-3">
        <Card.Title>{t('title')}</Card.Title>
        <Card.Description>{t('body')}</Card.Description>
        <Button className="self-start" onPress={onOpen} size="sm">
          {t('open')}
        </Button>
      </Card.Body>
    </Card>
  );
}
