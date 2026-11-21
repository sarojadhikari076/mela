import { Text } from '@mela/native/text';
import { ListGroup, Separator } from 'heroui-native';
import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

/** One line of a list: what it is, a line under it, and what a tap opens, if anything. */
export type Row = {
  key: string;
  title: string;
  description?: string;
  /** Beside it, such as a count or a chip. A row that opens something ends in a chevron too. */
  suffix?: ReactNode;
  onPress?: () => void;
  /** What VoiceOver and TalkBack say for a row that opens something, where its title isn't enough. */
  accessibilityLabel?: string;
};

type RowListProps = { rows: readonly Row[] };

/**
 * A short list in the system's grouped style: an event's gates and team, its sellers, the pages
 * that run it. A row that opens something ends in the chevron iOS draws for one.
 */
export function RowList({ rows }: RowListProps) {
  return (
    <ListGroup>
      {rows.map((row, index) => (
        <Fragment key={row.key}>
          {index > 0 && <Separator className="mx-4" />}
          <ListGroup.Item
            accessibilityLabel={row.accessibilityLabel}
            accessibilityRole={row.onPress ? 'button' : undefined}
            disabled={row.onPress === undefined}
            onPress={row.onPress}
          >
            <ListGroup.ItemContent>
              <ListGroup.ItemTitle numberOfLines={2}>{row.title}</ListGroup.ItemTitle>
              {row.description !== undefined && row.description !== '' && (
                <ListGroup.ItemDescription>{row.description}</ListGroup.ItemDescription>
              )}
            </ListGroup.ItemContent>
            {(row.suffix !== undefined || row.onPress !== undefined) && (
              <View className="flex-row items-center gap-2">
                {row.suffix}
                {row.onPress && <ListGroup.ItemSuffix />}
              </View>
            )}
          </ListGroup.Item>
        </Fragment>
      ))}
    </ListGroup>
  );
}

type SectionProps = {
  title: string;
  /** Under the title: what the section is for. */
  description?: string;
  /** Beside the title, such as "Add gate". */
  action?: ReactNode;
  children: ReactNode;
};

/** A page's titled part, with what it is for and its one action beside the title. */
export function Section({ title, description, action, children }: SectionProps) {
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-0.5">
          <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
            {title}
          </Text>
          {description !== undefined && <Text className="text-sm text-muted">{description}</Text>}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

type EmptyLineProps = { title: string; hint: string };

/** What an empty section says: what it would hold, and how to add the first. */
export function EmptyLine({ title, hint }: EmptyLineProps) {
  return (
    <View accessible className="gap-1 rounded-2xl bg-surface p-4">
      <Text className="text-base font-medium text-foreground">{title}</Text>
      <Text className="text-sm text-muted">{hint}</Text>
    </View>
  );
}
