import type { PoolView } from '@mela/contracts';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useTranslations } from 'use-intl';

import { HeaderActions } from '../../shared/header-actions';

export type PoolsScreenProps = {
  /** Undefined until the API has answered. */
  pools: readonly PoolView[] | undefined;
  failed: boolean;
  onRetry: () => void;
  onAdd: () => void;
  onOpen: (pool: PoolView) => void;
};

/**
 * An event's shared capacity (decision 1023): the limits several tickets draw on, each with what's
 * sold and what's left, opened to change; and a new one. Most events need none, which its empty
 * state says. Adding one is the "+" in the page's bar (decision 1080).
 */
export function PoolsScreen({ pools, failed, onRetry, onAdd, onOpen }: PoolsScreenProps) {
  const t = useTranslations('capacity');
  const words = useTranslations('eventSetup');

  if (pools === undefined) {
    return (
      <SettingsPage>
        {failed ? (
          <ErrorState onRetry={onRetry} retry={words('retry')} title={words('failed')} />
        ) : (
          <RowsSkeleton rows={3} />
        )}
      </SettingsPage>
    );
  }

  return (
    <SettingsPage>
      {pools.length === 0 ? (
        <EmptyState
          action={{ label: t('addPool'), onPress: onAdd, icon: 'add' }}
          description={t('emptyHint')}
          icon="capacity"
          title={t('empty')}
        />
      ) : (
        <>
          <HeaderActions primary={{ label: t('addPool'), icon: 'add', onPress: onAdd }} />
          <ListCard look="inset">
            {pools.map((pool) => (
              <ListRow
                accessibilityLabel={t('edit', { name: pool.name })}
                key={pool.id}
                onPress={() => {
                  onOpen(pool);
                }}
                subtitle={`${String(pool.sold)}${t('soldSuffix')} · ${words('left', {
                  available: pool.available,
                  capacity: pool.capacity,
                })}`}
                subtitleTone={pool.available === 0 ? 'danger' : 'muted'}
                title={pool.name}
              />
            ))}
          </ListCard>
        </>
      )}
    </SettingsPage>
  );
}
