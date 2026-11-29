import type { FamilyBookingSummary, OccasionSummary } from '@mela/contracts';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import type { ReactElement, ReactNode } from 'react';
import type { RefreshControlProps } from 'react-native';
import { useTranslations } from 'use-intl';

import { PageTitle } from '../../shared/page-title';
import { Welcome } from '../../shared/welcome';

import { FunctionRows, useFunctionRows } from './function-rows';

type MoreWaysProps = { onPlan: () => void; onContacts: () => void; onAddMobile?: () => void };

/**
 * Under the list: planning another, the people the account invites (ADR 0015), and a function on
 * a mobile the account doesn't have yet.
 */
function MoreWays({ onPlan, onContacts, onAddMobile }: MoreWaysProps) {
  const t = useTranslations('functions');
  const contacts = useTranslations('contacts');

  return (
    <ListCard inset="leading" look="inset">
      <ListRow
        leading={<IconTile name="add" tone="accent" />}
        onPress={onPlan}
        pressOpens="page"
        title={t('plan')}
      />
      <ListRow
        leading={<IconTile name="guests" />}
        onPress={onContacts}
        pressOpens="page"
        title={contacts('title')}
      />
      {onAddMobile && (
        <ListRow
          leading={<IconTile name="message" />}
          onPress={onAddMobile}
          pressOpens="page"
          title={t('addMobile')}
        />
      )}
    </ListCard>
  );
}

export type FunctionsScreenProps = {
  isSignedIn: boolean;
  /** The palace functions the account's mobiles are on (decision 1127). */
  functions: readonly FamilyBookingSummary[];
  /** The functions the account plans on Mela, which no palace booking stands behind. */
  plans: readonly OccasionSummary[];
  /** The household invitations opened on this phone, each a row of its own. */
  invitations?: ReactNode;
  isReading: boolean;
  isUnreachable: boolean;
  today: string;
  onOpen: (fn: FamilyBookingSummary) => void;
  onOpenPlan: (occasion: OccasionSummary) => void;
  /** Starting a function of the family's own (decision 1115). */
  onPlan: () => void;
  onSignIn: () => void;
  onAddMobile: () => void;
  /** The account's contacts, the people it invites (ADR 0015). */
  onContacts: () => void;
  onRetry: () => void;
  refreshControl?: ReactElement<RefreshControlProps>;
};

type BodyProps = Omit<FunctionsScreenProps, 'refreshControl'>;

/** What the tab holds once it knows: the functions, or why there are none. */
function Body(props: BodyProps) {
  const t = useTranslations('functions');
  const words = useTranslations('common');
  const { isReading, isUnreachable, isSignedIn } = props;
  const { upcoming, past } = useFunctionRows(props);
  const isEmpty = upcoming.length + past.length === 0;

  if (isEmpty && isReading) {
    return <RowsSkeleton rows={3} />;
  }

  if (isEmpty && isUnreachable) {
    return <ErrorState onRetry={props.onRetry} retry={words('retry')} title={t('loadFailed')} />;
  }

  // Functions are the account's (decision 1127): signed out, the way in is signing in.
  if (!isSignedIn) {
    return (
      <>
        {props.invitations}
        <Welcome
          icon="function"
          lead={t('welcomeLead')}
          primary={{ label: t('signIn'), onPress: props.onSignIn }}
          secondary={{ label: t('plan'), onPress: props.onPlan }}
          title={t('welcomeTitle')}
        />
      </>
    );
  }

  return (
    <>
      {isEmpty && (
        <EmptyState
          action={{ label: t('addMobile'), onPress: props.onAddMobile, icon: 'add' }}
          description={t('noneLead')}
          icon="function"
          title={t('noneTitle')}
          isInline
        />
      )}
      <FunctionRows rows={upcoming} title={t('upcoming')} />
      {props.invitations}
      <FunctionRows rows={past} title={t('past')} />
      {/* With none yet, the empty state above already offers adding a mobile. */}
      <MoreWays
        onAddMobile={isEmpty ? undefined : props.onAddMobile}
        onContacts={props.onContacts}
        onPlan={props.onPlan}
      />
    </>
  );
}

/**
 * The Functions tab (doc 23's B5): every palace function the account's mobiles reach, at any
 * venue, and every function it plans on Mela (decisions 1114, 1127), the soonest first, each a tap
 * from its page; the invitations opened here; and, signed out, signing in.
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
