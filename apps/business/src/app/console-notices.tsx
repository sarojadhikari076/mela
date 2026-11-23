import { formatDate } from '@mela/i18n';
import { showMenu } from '@mela/native/action-menu';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { Button, Chip } from 'heroui-native';

import { noticesQuery } from '../features/console/platform-queries';
import { useConsoleAction } from '../features/console/use-console-action';
import { useCurrentSession } from '../shared/session';

const STATE_COLORS = { SHOWING: 'success', SCHEDULED: 'warning', ENDED: 'default' } as const;
const STATE_LABELS = { SHOWING: 'Showing', SCHEDULED: 'Waiting to show', ENDED: 'Ended' } as const;

/**
 * Notices to organisers (decision 1032): what shows on their dashboards and in Mela Business now,
 * what's waiting, and what has ended, each opening its words and, for an admin, ending it. An
 * admin publishes a new one.
 */
export default function ConsoleNoticesRoute() {
  const router = useRouter();
  const { user } = useCurrentSession();
  const notices = useQuery(noticesQuery);
  const { item } = useConsoleAction();
  const isAdmin = user?.platformRole === 'ADMIN';

  return (
    <>
      <Stack.Screen options={{ title: 'Notices' }} />
      <SettingsPage>
        {isAdmin && (
          <Button
            onPress={() => {
              router.push('/console-notice');
            }}
          >
            <Icon name="add" size={17} tone="accent-foreground" />
            <Button.Label>New notice</Button.Label>
          </Button>
        )}
        {notices.data === undefined ? (
          notices.isError ? (
            <ErrorState
              onRetry={() => {
                void notices.refetch();
              }}
              retry="Try again"
              title="The notices couldn’t be read."
            />
          ) : (
            <RowsSkeleton rows={4} />
          )
        ) : notices.data.items.length === 0 ? (
          <EmptyState
            description="A notice shows on every organiser’s dashboard until it ends."
            icon="megaphone"
            title="No notices yet"
          />
        ) : (
          <ListCard look="inset">
            {notices.data.items.map((notice) => (
              <ListRow
                key={notice.id}
                onPress={() => {
                  showMenu({
                    title: notice.titleEn,
                    message: `${notice.bodyEn}\n\n${String(notice.dismissals)} closed it`,
                    cancel: 'Close',
                    actions:
                      isAdmin && notice.state !== 'ENDED'
                        ? [item('noticeEnd', { id: notice.id, subject: notice.titleEn })]
                        : [],
                  });
                }}
                pressOpens="menu"
                subtitle={`${formatDate(notice.startsAt)} to ${formatDate(notice.endsAt)} · ${notice.audience === 'CURRENCY' ? (notice.currency ?? '') : notice.audience === 'EVERYONE' ? 'Everyone' : 'Some organisations'}`}
                title={notice.titleEn}
                titleLines={2}
                trailing={
                  <Chip color={STATE_COLORS[notice.state]} size="sm" variant="soft">
                    {STATE_LABELS[notice.state]}
                  </Chip>
                }
              />
            ))}
          </ListCard>
        )}
      </SettingsPage>
    </>
  );
}
