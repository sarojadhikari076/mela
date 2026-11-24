import { BELOW_HEADER, SCROLLS_BELOW_HEADER, Screen } from '@mela/native/screen';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import type { IconName } from '@mela/native/ui/icon';
import { DetailSkeleton } from '@mela/native/ui/skeletons';
import type { ReactElement, ReactNode } from 'react';
import { ScrollView, View, type RefreshControlProps } from 'react-native';
import { useTranslations } from 'use-intl';

type PageScrollProps = {
  children: ReactNode;
  /** A page with fields keeps them clear of the keyboard, and lets a drag put it away. */
  hasFields?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
};

/**
 * A pushed page's scroll under the system's bar: its parts 24 points apart, 20 in from the edges,
 * as an order's page has them (decision 1015). It scrolls under the home indicator and ends 12
 * points above it, as Mela Business's pages do, with no empty band below the last card.
 */
export function PageScroll({ children, hasFields = false, refreshControl }: PageScrollProps) {
  return (
    <Screen edges={SCROLLS_BELOW_HEADER}>
      <ScrollView
        automaticallyAdjustKeyboardInsets={hasFields}
        contentContainerClassName="grow gap-5 px-5 pb-3 pt-2"
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode={hasFields ? 'interactive' : 'none'}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </Screen>
  );
}

type CentredProps = { children: ReactNode };

/** A page with one thing to say, in the middle of the screen. */
export function Centred({ children }: CentredProps) {
  return (
    <Screen edges={BELOW_HEADER}>
      <View className="flex-1 justify-center px-5">{children}</View>
    </Screen>
  );
}

/**
 * A page's bones while it's read, from the top where the page will land rather than centred, so
 * nothing jumps as it arrives (decision 1080).
 */
export function Waiting({ children }: CentredProps) {
  return (
    <Screen edges={BELOW_HEADER}>
      <View className="flex-1 px-5 pt-3">{children}</View>
    </Screen>
  );
}

/** Why a page opened by a link has nothing to show: refused, no answer, or still asking. */
export type LinkProblem = 'refused' | 'unreachable' | null;

type LinkPageStateProps = {
  problem: LinkProblem;
  icon: IconName;
  /** What a refused link says, and what to do about it. */
  refusedTitle: string;
  refusedHint: string;
  unreachableTitle: string;
  onRetry: () => void;
};

/**
 * A page opened by its link's key with nothing to show yet: a refused key said plainly with what
 * to ask for, no answer with a way to ask again, or its placeholder while it's asked.
 */
export function LinkPageState(props: LinkPageStateProps) {
  const words = useTranslations('common');

  if (props.problem === null) {
    return (
      <Waiting>
        <DetailSkeleton />
      </Waiting>
    );
  }

  return (
    <Centred>
      {props.problem === 'refused' ? (
        <EmptyState description={props.refusedHint} icon={props.icon} title={props.refusedTitle} />
      ) : (
        <ErrorState onRetry={props.onRetry} retry={words('retry')} title={props.unreachableTitle} />
      )}
    </Centred>
  );
}
