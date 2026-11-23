import type { PlatformAuditEntry } from '@mela/contracts';
import { describePlatformDetails, formatDate, PLATFORM_ACTION_LABELS } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ListCard } from '@mela/native/ui/row';
import { View } from 'react-native';

type HistoryEntryProps = { entry: PlatformAuditEntry };

/**
 * One thing Mela's staff did, as the platform log says it (decision 1029): a sentence naming what
 * it was done to, the reason given, its details, and who did it when.
 */
export function HistoryEntry({ entry }: HistoryEntryProps) {
  const details = describePlatformDetails(entry.details);

  return (
    <View className="gap-1 px-4 py-3">
      <Text className="text-[15px] text-foreground">
        {`${PLATFORM_ACTION_LABELS[entry.action]} ${entry.targetLabel}`}
      </Text>
      {entry.reason !== null && (
        <Text className="text-[13px] text-muted">{`“${entry.reason}”`}</Text>
      )}
      {details !== '' && <Text className="text-xs text-muted">{details}</Text>}
      <Text className="text-xs text-muted">
        {`${entry.actorName}, ${formatDate(entry.createdAt)}`}
      </Text>
    </View>
  );
}

type HistoryListProps = { entries: readonly PlatformAuditEntry[] };

/** What staff changed here, newest first, or that nothing has been. */
export function HistoryList({ entries }: HistoryListProps) {
  return (
    <ListCard look="inset">
      {entries.length === 0 ? (
        <View className="px-4 py-3">
          <Text className="text-[15px] text-muted">Nothing yet.</Text>
        </View>
      ) : (
        entries.map((entry) => <HistoryEntry entry={entry} key={entry.id} />)
      )}
    </ListCard>
  );
}
