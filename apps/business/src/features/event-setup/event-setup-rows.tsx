import type { IconName } from '@mela/native/ui/icon';
import { useTranslations } from 'use-intl';

import { RowList, Section } from '../../shared/row-list';

/** The pages that set an event up, in the dashboard's order, and its public page last. */
export const SETUP_PLACES = [
  'tickets',
  'options',
  'capacity',
  'promotions',
  'settings',
  'preview',
] as const;

export type SetupPlace = (typeof SETUP_PLACES)[number];

const SETUP_ICONS: Record<SetupPlace, IconName> = {
  tickets: 'ticket',
  options: 'options',
  capacity: 'capacity',
  promotions: 'promo',
  settings: 'settings',
  preview: 'link',
};

export type EventSetupRowsProps = {
  /** The pages the account's role can open, in order. */
  places: readonly SetupPlace[];
  onPlace: (place: SetupPlace) => void;
};

/**
 * Setting an event up (decision 1023): its tickets, options, shared capacity, promo codes and
 * settings, each on its own page as on the dashboard, and the page buyers see in the browser.
 */
export function EventSetupRows({ places, onPlace }: EventSetupRowsProps) {
  const t = useTranslations('eventSetup');

  return (
    <Section title={t('setupTitle')}>
      <RowList
        look="inset"
        rows={places.map((place) => ({
          key: place,
          icon: SETUP_ICONS[place],
          title: t(place),
          description: t(`${place}Hint`),
          opens: place === 'preview' ? 'browser' : 'page',
          onPress: () => {
            onPlace(place);
          },
        }))}
      />
    </Section>
  );
}
