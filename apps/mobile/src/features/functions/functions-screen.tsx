import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import type { ReactElement, ReactNode } from 'react';
import type { RefreshControlProps } from 'react-native';
import { useTranslations } from 'use-intl';

import type { ReachedFunction } from '../../shared/family/reach';
import type { ReachedOccasion } from '../../shared/family/reached-occasions';
import { PageTitle } from '../../shared/page-title';
import { Welcome } from '../../shared/welcome';

import { FunctionRows, useFunctionRows } from './function-rows';

type MoreWaysProps = {
  hasKept: boolean;
  onPlan: () => void;
  onProve: () => void;
  onForget: () => void;
};

/** Under the list: planning another, a function on another number, and forgetting the numbers. */
function MoreWays({ hasKept, onPlan, onProve, onForget }: MoreWaysProps) {
  const t = useTranslations('functions');

  return (
    <ListCard inset="leading" look="inset">
      <ListRow
        leading={<IconTile name="add" tone="accent" />}
        onPress={onPlan}
        pressOpens="page"
        title={t('plan')}
      />
      <ListRow leading={<IconTile name="message" />} onPress={onProve} title={t('another')} />
      {hasKept && (
        <ListRow
          isDestructive
          leading={<IconTile name="signOut" tone="danger" />}
          onPress={onForget}
          pressOpens="action"
          title={t('forget')}
        />
      )}
    </ListCard>
  );
}

export type FunctionsScreenProps = {
  isSignedIn: boolean;
  functions: readonly ReachedFunction[];
  /** The functions the family plans on Mela, which no palace booking stands behind. */
  plans: readonly ReachedOccasion[];
  /** The household invitations opened on this phone, each a row of its own. */
  invitations?: ReactNode;
  /** Numbers proved by a code on this phone, which can be forgotten here. */
  hasKeptProofs: boolean;
  isReading: boolean;
  isUnreachable: boolean;
  today: string;
  onOpen: (fn: ReachedFunction) => void;
  onOpenPlan: (occasion: ReachedOccasion) => void;
  /** Starting a function of the family's own (decision 1115). */
  onPlan: () => void;
  onProve: () => void;
  onSignIn: () => void;
  onAddMobile: () => void;
  onForget: () => void;
  onRetry: () => void;
  refreshControl?: ReactElement<RefreshControlProps>;
};

type BodyProps = Omit<FunctionsScreenProps, 'refreshControl'>;

/** What the tab holds once it knows: the functions, or why there are none. */
function Body(props: BodyProps) {
  const t = useTranslations('functions');
  const words = useTranslations('common');
  const { isReading, isUnreachable, isSignedIn, hasKeptProofs } = props;
  const hasNumbers = isSignedIn || hasKeptProofs;
  const { upcoming, past } = useFunctionRows(props);
  const isEmpty = upcoming.length + past.length === 0;

  if (isEmpty && isReading) {
    return <RowsSkeleton rows={3} />;
  }

  if (isEmpty && isUnreachable) {
    return <ErrorState onRetry={props.onRetry} retry={words('retry')} title={t('loadFailed')} />;
  }

  if (isEmpty && !hasNumbers) {
    return (
      <>
        {props.invitations}
        <Welcome
          icon="function"
          lead={t('welcomeLead')}
          primary={{ label: t('plan'), onPress: props.onPlan }}
          secondary={{ label: t('prove'), onPress: props.onProve }}
          tertiary={{ label: t('signIn'), onPress: props.onSignIn }}
          title={t('welcomeTitle')}
        />
      </>
    );
  }

  return (
    <>
      {isEmpty && (
        <EmptyState
          action={
            isSignedIn
              ? { label: t('addMobile'), onPress: props.onAddMobile, icon: 'add' }
              : { label: t('another'), onPress: props.onProve, icon: 'add' }
          }
          description={t(isSignedIn ? 'noneLead' : 'noneKeptLead')}
          icon="function"
          title={t('noneTitle')}
          isInline
        />
      )}
      <FunctionRows rows={upcoming} title={t('upcoming')} />
      {props.invitations}
      <FunctionRows rows={past} title={t('past')} />
      <MoreWays
        hasKept={hasKeptProofs}
        onForget={props.onForget}
        onPlan={props.onPlan}
        onProve={props.onProve}
      />
    </>
  );
}

/**
 * The Functions tab (doc 23's B5): every palace function the phone's numbers reach, at any venue,
 * and every function they plan on Mela (decision 1114), the soonest first, each a tap from its
 * page; the invitations opened here; and the way in for a family with no account, by a code.
 */
export function FunctionsScreen({ refreshControl, ...props }: FunctionsScreenProps) {
  const t = useTranslations('functions');

  return (
    <TabScroll refreshControl={refreshControl}>
      <PageTitle title={t('title')} />
      <Body {...props} />
    </TabScroll>
  );
}
