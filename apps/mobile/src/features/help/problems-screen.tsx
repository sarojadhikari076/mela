import type { AccountIssue } from '@mela/contracts';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { Chip } from 'heroui-native';
import type { ReactElement } from 'react';
import type { RefreshControlProps } from 'react-native';
import { useTranslations } from 'use-intl';

import { Centred, PageScroll } from '../../shared/page-frame';

import { KIND_ICONS } from './kinds';

export type ProblemsScreenProps = {
  problems: readonly AccountIssue[] | undefined;
  isUnreachable: boolean;
  onRetry: () => void;
  onOpen: (problem: AccountIssue) => void;
  refreshControl: ReactElement<RefreshControlProps>;
};

/**
 * Account › Problems you reported (doc 23's B6; decision 1049): each report the account follows,
 * newest activity first, with a reply waiting marked as one. A report opens its thread.
 */
export function ProblemsScreen({
  problems,
  isUnreachable,
  onRetry,
  onOpen,
  refreshControl,
}: ProblemsScreenProps) {
  const t = useTranslations('help');
  const common = useTranslations('common');

  if (problems === undefined) {
    return (
      <Centred>
        {isUnreachable ? (
          <ErrorState onRetry={onRetry} retry={common('retry')} title={t('unreachable')} />
        ) : (
          <RowsSkeleton rows={3} />
        )}
      </Centred>
    );
  }

  if (problems.length === 0) {
    return (
      <Centred>
        <EmptyState description={t('noneBody')} icon="issue" title={t('noneTitle')} />
      </Centred>
    );
  }

  return (
    <PageScroll refreshControl={refreshControl}>
      <ListCard inset="leading" look="inset">
        {problems.map((problem) => (
          <ListRow
            key={problem.reference}
            leading={<IconTile name={KIND_ICONS[problem.kind]} />}
            onPress={() => {
              onOpen(problem);
            }}
            // Where it stands and where it was, so a long summary keeps its two lines.
            subtitle={`${t(`statuses.${problem.status}`)} · ${problem.eventName}`}
            title={problem.summary}
            titleLines={2}
            trailing={
              problem.hasReply ? (
                <Chip color="accent" size="sm" variant="soft">
                  {t('newReply')}
                </Chip>
              ) : undefined
            }
          />
        ))}
      </ListCard>
    </PageScroll>
  );
}
