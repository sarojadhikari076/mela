import type { IconName } from '@mela/native/ui/icon';
import { Notice } from '@mela/native/ui/notice';

export type OfferCardProps = {
  icon: IconName;
  title: string;
  lead: string;
  turnOn: string;
  notNow: string;
  onTurnOn: () => void;
  onDismiss: () => void;
};

/**
 * Something the app offers once, under the header, saying what it is before the phone asks: the
 * app lock (decision 981) and pushes (decision 1001). Its icon says what it's about at a glance;
 * "Not now" is the close mark at its corner, the way to turn it on the link under its words.
 */
export function OfferCard({
  icon,
  title,
  lead,
  turnOn,
  notNow,
  onTurnOn,
  onDismiss,
}: OfferCardProps) {
  return (
    <Notice
      action={{ label: turnOn, onPress: onTurnOn }}
      description={lead}
      dismiss={{ label: notNow, onPress: onDismiss }}
      icon={icon}
      title={title}
      tone="accent"
    />
  );
}
