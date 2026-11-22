import { ActionTile } from '@mela/native/ui/action-tile';
import type { IconName } from '@mela/native/ui/icon';
import type { ReactNode } from 'react';
import { View } from 'react-native';

export type WayInCardProps = {
  icon: IconName;
  title: string;
  body: string;
  onOpen: () => void;
};

/** A way from home into work the account's role does: the door (1005), or the box office (M4). */
export function WayInCard({ icon, title, body, onOpen }: WayInCardProps) {
  return <ActionTile description={body} icon={icon} onPress={onOpen} title={title} />;
}

type WaysRowProps = { children: ReactNode };

/** The ways in, two to a row, so each mode of work is one tap from home without a wall of cards. */
export function WaysRow({ children }: WaysRowProps) {
  return <View className="flex-row flex-wrap gap-3">{children}</View>;
}
