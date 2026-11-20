import { Text } from '@mela/native/text';
import { Button, Card } from 'heroui-native';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { TabScroll } from '../../shared/tab-scroll';

export type ComingScreenProps = {
  /** The tab's header. */
  header: ReactNode;
  /** What the tab is called, as its sentence names it. */
  section: string;
  onOpenDashboard: () => void;
};

/**
 * A tab of the palace's day not in the app yet (doc 12's M2): it says so, and opens the same page
 * on the dashboard, so nothing is out of reach while the rest is built.
 */
export function ComingScreen({ header, section, onOpenDashboard }: ComingScreenProps) {
  const t = useTranslations('coming');

  return (
    <TabScroll>
      {header}
      <Card>
        <Card.Body className="gap-4">
          <Text className="text-base text-foreground">{t('body', { section })}</Text>
          <Button className="self-start" onPress={onOpenDashboard} variant="secondary">
            {t('open')}
          </Button>
        </Card.Body>
      </Card>
    </TabScroll>
  );
}
