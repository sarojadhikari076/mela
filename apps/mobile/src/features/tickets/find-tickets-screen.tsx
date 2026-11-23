import { BELOW_HEADER, SCROLLS_BELOW_HEADER, Screen } from '@mela/native/screen';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Button } from 'heroui-native';
import { ScrollView, View } from 'react-native';
import { useTranslations } from 'use-intl';

import {
  ContactCodeForm,
  type CodeContact,
  type CodeOutcome,
} from '../../shared/contact-code-form';

import type { AccountOrder } from './ticket-groups';
import { OrderRows } from './tickets-screen';

export type FindTicketsScreenProps = {
  /** What the code opened; null before a code has been spent. */
  found: readonly AccountOrder[] | null;
  onSend: (contact: CodeContact) => Promise<CodeOutcome>;
  onVerify: (contact: CodeContact, code: string) => Promise<CodeOutcome>;
  onOpen: (order: AccountOrder) => void;
  onAgain: () => void;
  isSignedIn: boolean;
  onSignIn: () => void;
};

/**
 * Find my tickets without an account (decision 455): the email or the mobile proved at checkout,
 * then the code sent to it, then every order it opens, each a tap from its tickets.
 */
export function FindTicketsScreen({
  found,
  onSend,
  onVerify,
  onOpen,
  onAgain,
  isSignedIn,
  onSignIn,
}: FindTicketsScreenProps) {
  const t = useTranslations('find');

  if (found === null) {
    return (
      <ContactCodeForm
        edges={BELOW_HEADER}
        icon="search"
        lead={t('lead')}
        onSend={onSend}
        onVerify={onVerify}
        sentLead={(how, to) =>
          how === 'email' ? t('sentEmail', { email: to }) : t('sentPhone', { phone: to })
        }
        title={t('title')}
      />
    );
  }

  return (
    <Screen edges={SCROLLS_BELOW_HEADER}>
      <ScrollView
        contentContainerClassName="gap-6 px-5 pb-3 pt-4"
        contentInsetAdjustmentBehavior="automatic"
      >
        {found.length === 0 ? (
          <EmptyState
            action={{ label: t('tryAnother'), onPress: onAgain }}
            description={t('noneLead')}
            icon="search"
            title={t('noneTitle')}
          />
        ) : (
          <>
            <OrderRows onOpen={onOpen} orders={found} title={t('results')} />
            {!isSignedIn && (
              <View className="gap-2">
                <Button onPress={onSignIn} variant="secondary">
                  {t('keep')}
                </Button>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
