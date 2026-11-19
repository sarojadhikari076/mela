'use client';

import { ArrowRightFromSquare, Display, Smartphone } from '@gravity-ui/icons';
import { Button, Chip, DropdownItem, Paragraph, toast } from '@heroui/react';
import { attempt, mySessionsControllerRevoke } from '@mela/api-client';
import type { DeviceKind } from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { authClient } from '../../lib/browser/auth-client';
import { browserApi } from '../../lib/browser/browser-api';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useProblem } from '../../lib/browser/use-problem';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Panel } from '../../shared/panel';
import { RowMenu } from '../../shared/row-menu';

/** One place the person is signed in, worded on the server. */
export type DeviceRow = {
  id: string;
  /** "Chrome on macOS". */
  name: string;
  /** "Active today · Signed in 12 Nov 2026". */
  detail: string;
  kind: DeviceKind;
  isCurrent: boolean;
};

const ICONS = { desktop: Display, phone: Smartphone, tablet: Smartphone } as const;

export type SignedInDevicesPanelProps = { devices: readonly DeviceRow[] };

/**
 * Where the person is signed in (decision 843): this device first and marked, the others each
 * with a Sign out, and one button that ends every other session at once.
 */
export function SignedInDevicesPanel({ devices }: SignedInDevicesPanelProps) {
  const t = useTranslations('security.devices');
  const sayProblem = useProblem();
  const { runAuthCall } = useAuthCalls();
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const others = devices.filter(({ isCurrent }) => !isCurrent);

  async function signOut({ id, name }: DeviceRow) {
    setProblem(null);

    const result = await attempt(() =>
      mySessionsControllerRevoke({ client: browserApi, path: { sessionId: id } }),
    );

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    toast.success(t('signedOut', { device: name }));
    router.refresh();
  }

  return (
    <Panel
      action={
        others.length > 0 && (
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setIsAsking(true);
            }}
          >
            <ArrowRightFromSquare aria-hidden />
            {t('signOutOthers')}
          </Button>
        )
      }
      title={t('title')}
    >
      {problem && <Problem message={problem} />}
      <ul aria-label={t('title')} className="flex flex-col divide-y divide-separator">
        {devices.map((device) => {
          const Icon = ICONS[device.kind];

          return (
            <li
              key={device.id}
              aria-label={device.name}
              className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
            >
              <Icon aria-hidden className="size-5 shrink-0 text-muted" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                  <span className="min-w-0 truncate">{device.name}</span>
                  {device.isCurrent && (
                    <Chip size="sm" variant="soft">
                      {t('thisDevice')}
                    </Chip>
                  )}
                </span>
                <Paragraph className="text-muted" size="xs">
                  {device.detail}
                </Paragraph>
              </div>
              {!device.isCurrent && (
                <RowMenu
                  label={t('actions', { device: device.name })}
                  onAction={() => void signOut(device)}
                >
                  <DropdownItem id="sign-out" textValue={t('signOut')}>
                    <ArrowRightFromSquare aria-hidden />
                    {t('signOut')}
                  </DropdownItem>
                </RowMenu>
              )}
            </li>
          );
        })}
      </ul>
      {isAsking && (
        <ConfirmDialog
          body={t('othersBody', { count: others.length })}
          cancel={t('keep')}
          confirm={t('signOutOthers')}
          title={t('othersTitle')}
          onClose={() => {
            setIsAsking(false);
          }}
          onConfirm={async () => {
            const failure = await runAuthCall(() => authClient.revokeOtherSessions());

            if (!failure) {
              toast.success(t('othersDone'));
              router.refresh();
            }

            return failure;
          }}
        />
      )}
    </Panel>
  );
}
