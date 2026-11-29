'use client';

import { Link as LinkIcon, TrashBin } from '@gravity-ui/icons';
import { Button, Spinner, toast } from '@heroui/react';
import { SOCIAL_PROVIDERS, type SignInMethods, type SocialProvider } from '@mela/contracts';
import { Problem, StatusChip } from '@mela/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { Panel } from '../../shared/panel';
import { AppleMark, GoogleMark, PROVIDER_LABELS } from '../../shared/social-sign-in';

const MARKS = { google: GoogleMark, apple: AppleMark } as const;

/** Better Auth's linked accounts, cached like every other read (decision 1070). */
const LINKED_ACCOUNTS = ['auth', 'linked-accounts'] as const;

/** Provider to Better Auth's account id, which unlinking needs. */
function useLinkedAccounts(isWanted: boolean) {
  const { runAuthCallFor } = useAuthCalls();

  return useQuery({
    queryKey: LINKED_ACCOUNTS,
    enabled: isWanted,
    queryFn: async () => {
      const result = await runAuthCallFor(() => authClient.listAccounts());

      if (!result.ok) {
        throw new Error(result.message);
      }

      return new Map(result.data.map(({ providerId, accountId }) => [providerId, accountId]));
    },
  });
}

export type ConnectedAccountsPanelProps = {
  methods: SignInMethods;
  /** The address or mobile a code goes to, which stays a way in whatever is connected here. */
  contact: string;
};

/**
 * Google and Apple beside the code everyone signs in with (ADR 0015). Either can be connected or
 * disconnected at any time, because the code to the address or the mobile is always a way in.
 */
export function ConnectedAccountsPanel({ methods, contact }: ConnectedAccountsPanelProps) {
  const t = useTranslations('security.connected');
  const { runAuthCall } = useAuthCalls();
  const providers = SOCIAL_PROVIDERS.filter((provider) => methods[provider]);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const accounts = useLinkedAccounts(providers.length > 0);
  const linked = accounts.data ?? null;
  const shown = error ?? accounts.error?.message ?? null;

  if (providers.length === 0) {
    return null;
  }

  async function connect(provider: SocialProvider) {
    setError(null);
    setBusy(provider);

    const url = `${window.location.origin}/account/security`;
    const failure = await runAuthCall(() =>
      authClient.linkSocial({ provider, callbackURL: url, errorCallbackURL: url }),
    );

    // On success the browser is already on its way to the provider.
    if (failure) {
      setError(failure);
      setBusy(null);
    }
  }

  async function disconnect(provider: SocialProvider, accountId: string) {
    setError(null);
    setBusy(provider);

    const failure = await runAuthCall(() => authClient.unlinkAccount({ accountId }));

    setBusy(null);

    if (failure) {
      setError(failure);
      return;
    }

    toast.success(t('disconnected', { provider: PROVIDER_LABELS[provider] }));
    await queryClient.invalidateQueries({ queryKey: LINKED_ACCOUNTS });
  }

  return (
    <Panel description={t('description', { contact })} title={t('title')}>
      {shown && <Problem message={shown} />}
      <ul className="flex flex-col divide-y divide-separator">
        {providers.map((provider) => {
          const Mark = MARKS[provider];
          const accountId = linked?.get(provider);
          const isLinked = accountId !== undefined;

          return (
            <li key={provider} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <Mark />
              <span className="text-sm font-medium">{PROVIDER_LABELS[provider]}</span>
              {isLinked && <StatusChip tone="live">{t('connected')}</StatusChip>}
              <div className="ml-auto">
                {linked === null ? (
                  <Spinner size="sm" />
                ) : accountId !== undefined ? (
                  <Button
                    isPending={busy === provider}
                    size="sm"
                    variant="tertiary"
                    onPress={() => void disconnect(provider, accountId)}
                  >
                    {({ isPending }) => (
                      <>
                        {isPending ? (
                          <Spinner color="current" size="sm" />
                        ) : (
                          <TrashBin aria-hidden />
                        )}
                        {t('disconnect')}
                      </>
                    )}
                  </Button>
                ) : (
                  <Button
                    isDisabled={busy !== null && busy !== provider}
                    isPending={busy === provider}
                    size="sm"
                    variant="secondary"
                    onPress={() => void connect(provider)}
                  >
                    {({ isPending }) => (
                      <>
                        {isPending ? (
                          <Spinner color="current" size="sm" />
                        ) : (
                          <LinkIcon aria-hidden />
                        )}
                        {t('connect')}
                      </>
                    )}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
