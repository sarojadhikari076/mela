import { EmptyState } from '@mela/native/ui/empty-state';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile, type TileTone } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow, type ListLook } from '@mela/native/ui/row';
import type { ReactNode } from 'react';

export { Section } from '@mela/native/ui/section';

/** One line of a list: what it is, a line under it, and what a tap opens, if anything. */
export type Row = {
  key: string;
  title: string;
  description?: string;
  /** Leading the row on a soft tile, where the list's rows are of different kinds. */
  icon?: IconName;
  iconTone?: TileTone;
  /** Its figure at the end, such as a count or an amount. */
  value?: string;
  /** Beside it, such as a chip. A row that opens something ends in a chevron too. */
  suffix?: ReactNode;
  onPress?: () => void;
  /** Where a press goes, which the row's end shows: a page of the app, or the browser. */
  opens?: 'page' | 'browser';
  /** What VoiceOver and TalkBack say for a row that opens something, where its title isn't enough. */
  accessibilityLabel?: string;
};

type RowListProps = {
  rows: readonly Row[];
  /** Plain for a list of things, such as gates; inset for the pages a screen opens. */
  look?: ListLook;
};

/**
 * A short list: an event's gates and team plain, or the pages that run it as an inset group. A
 * row that opens something ends in the chevron iOS draws for one.
 */
export function RowList({ rows, look = 'plain' }: RowListProps) {
  const hasIcons = rows.some((row) => row.icon !== undefined);

  return (
    <ListCard inset={hasIcons ? 'leading' : 'text'} look={look}>
      {rows.map((row) => (
        <ListRow
          accessibilityLabel={row.accessibilityLabel}
          key={row.key}
          leading={row.icon && <IconTile name={row.icon} tone={row.iconTone} />}
          onPress={row.onPress}
          pressOpens={row.opens}
          subtitle={row.description}
          title={row.title}
          trailing={row.suffix}
          value={row.value}
        />
      ))}
    </ListCard>
  );
}

type EmptyLineProps = { title: string; hint: string; icon?: IconName };

/** What an empty section says, on the card its rows would take: what it would hold, and how to add the first. */
export function EmptyLine({ title, hint, icon = 'inbox' }: EmptyLineProps) {
  return <EmptyState description={hint} icon={icon} isInline title={title} />;
}
