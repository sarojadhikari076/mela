import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import type { ReactElement, ReactNode } from 'react';
import type { RefreshControlProps } from 'react-native';
import { useTranslations } from 'use-intl';

import { FunctionLeaf } from '../../shared/family/function-leaf';
import type { ReachedFunction } from '../../shared/family/reach';
import { PageTitle } from '../../shared/page-title';
import { Welcome } from '../../shared/welcome';

import { groupFunctions } from './function-groups';

type FunctionRowsProps = {
  title: string;
  functions: readonly ReachedFunction[];
  onOpen: (fn: ReachedFunction) => void;
};

/** A run of functions, each led by its Bikram Sambat day, with whose it is and where. */
function FunctionRows({ title, functions, onOpen }: FunctionRowsProps) {
  const t = useTranslations('family');

  if (functions.length === 0) {
    return null;
  }

  return (
    <Section title={title}>
      <ListCard inset="leading">
        {functions.map((fn) => (
          <ListRow
            key={fn.id}
            leading={<FunctionLeaf date={fn.date} />}
            onPress={() => {
              onOpen(fn);
            }}
            pressOpens="page"
            subtitle={`${t(`occasion.${fn.occasion}`)} · ${fn.venueName}`}
            title={fn.familyName}
            value={t(`status.${fn.status}`)}
            valueTone={fn.status === 'CANCELLED' ? 'danger' : undefined}
          />
        ))}
      </ListCard>
    </Section>
  );
}

type MoreWaysProps = { hasKept: boolean; onProve: () => void; onForget: () => void };

/** Under the list: a function on another number, and forgetting the numbers kept here. */
function MoreWays({ hasKept, onProve, onForget }: MoreWaysProps) {
  const t = useTranslations('functions');

  return (
    <ListCard inset="leading" look="inset">
      <ListRow
        leading={<IconTile name="add" tone="accent" />}
        onPress={onProve}
        title={t('another')}
      />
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
  /** The household invitations opened on this phone, each a row of its own. */
  invitations?: ReactNode;
  /** Numbers proved by a code on this phone, which can be forgotten here. */
  hasKeptProofs: boolean;
  isReading: boolean;
  isUnreachable: boolean;
  today: string;
  onOpen: (fn: ReachedFunction) => void;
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
  const { functions, isReading, isUnreachable, isSignedIn, hasKeptProofs } = props;
  const hasNumbers = isSignedIn || hasKeptProofs;

  if (functions.length === 0 && isReading) {
    return <RowsSkeleton rows={3} />;
  }

  if (functions.length === 0 && isUnreachable) {
    return <ErrorState onRetry={props.onRetry} retry={words('retry')} title={t('loadFailed')} />;
  }

  if (functions.length === 0 && !hasNumbers) {
    return (
      <>
        {props.invitations}
        <Welcome
          icon="function"
          lead={t('welcomeLead')}
          primary={{ label: t('prove'), onPress: props.onProve }}
          secondary={{ label: t('signIn'), onPress: props.onSignIn }}
          title={t('welcomeTitle')}
        />
      </>
    );
  }

  const { upcoming, past } = groupFunctions(functions, props.today);

  return (
    <>
      {functions.length === 0 && (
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
      <FunctionRows functions={upcoming} onOpen={props.onOpen} title={t('upcoming')} />
      {props.invitations}
      <FunctionRows functions={past} onOpen={props.onOpen} title={t('past')} />
      <MoreWays hasKept={hasKeptProofs} onForget={props.onForget} onProve={props.onProve} />
    </>
  );
}

/**
 * The Functions tab (doc 23's B5): every palace function the phone's numbers reach, at any venue,
 * the soonest first, each a tap from the family's page; the invitations opened here; and the way
 * in for a family with no account, by a code to the mobile the venue has.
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
