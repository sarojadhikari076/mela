'use client';

import { Link as LinkIcon, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Spinner, toast } from '@heroui/react';
import { SOCIAL_PROVIDERS, type SignInMethods, type SocialProvider } from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { Panel } from '../../shared/panel';
import { AppleMark, GoogleMark, PROVIDER_LABELS } from '../../shared/social-sign-in';

const MARKS = { google: GoogleMark, apple: AppleMark } as const;

export type ConnectedAccountsPanelProps = { methods: SignInMethods };

/**
 * Google and Apple never join an existing account by themselves (decision 248), so this is where
 * someone with a password adds them. Linking needs the same email address on both sides.
 */
export function ConnectedAccountsPanel({ methods }: ConnectedAccountsPanelProps) {
  const t = useTranslations('security.connected');
  const { runAuthCall, runAuthCallFor } = useAuthCalls();
  const providers = SOCIAL_PROVIDERS.filter((provider) => methods[provider]);
  /** Provider to Better Auth's account id, which unlinking needs. */
  const [linked, setLinked] = useState<Map<string, string> | null>(null);
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    void runAuthCallFor(() => authClient.listAccounts()).then((result) => {
      if (!isCurrent) {
        return;
      }

      if (result.ok) {
        setLinked(new Map(result.data.map(({ providerId, accountId }) => [providerId, accountId])));
      } else {
        setError(result.message);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [version, runAuthCallFor]);

  if (providers.length === 0) {
    return null;
  }

  async function connect(provider: SocialProvider) {
    setError(null);
    setBusy(provider);

    const url = `${window.location.origin}/security`;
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
    // Reads the list again.
    setVersion((current) => current + 1);
  }

  return (
    <Panel description={t('description')} title={t('title')}>
      {error && <Problem message={error} />}
      <ul className="flex flex-col divide-y divide-separator">
        {providers.map((provider) => {
          const Mark = MARKS[provider];
          const accountId = linked?.get(provider);
          const isLinked = accountId !== undefined;

          return (
            <li key={provider} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <Mark />
              <span className="text-sm font-medium">{PROVIDER_LABELS[provider]}</span>
              {isLinked && (
                <Chip color="success" size="sm" variant="soft">
                  {t('connected')}
                </Chip>
              )}
              <div className="ml-auto">
                {linked === null ? (
                  <Spinner size="sm" />
                ) : accountId !== undefined ? (
                  <Button
                    isPending={busy === provider}
                    size="sm"
                    variant="ghost"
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
