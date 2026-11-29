'use client';

import { ArrowRightFromSquare, Ban, Key, LockOpen, PersonGear } from '@gravity-ui/icons';
import { Button, ButtonGroup, Label, ListBox, Select } from '@heroui/react';
import {
  platformUsersControllerDisable,
  platformUsersControllerEnable,
  platformUsersControllerResetTwoFactor,
  platformUsersControllerSetRole,
  platformUsersControllerSignOut,
} from '@mela/api-client';
import type { PlatformRole, PlatformUser } from '@mela/contracts';
import { PLATFORM_ROLE_LABELS } from '@mela/contracts';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';

import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

type UserDialog = 'sign-out' | 'disable' | 'enable' | 'reset-two-factor' | null;

const NO_ROLE = 'none';

export type UserActionDialogProps = {
  user: PlatformUser;
  dialog: UserDialog;
  onClose: () => void;
};

function UserActionDialog({ user, dialog, onClose }: UserActionDialogProps) {
  const done = useDone();
  const path = { id: user.id };

  return (
    <>
      {dialog === 'sign-out' && (
        <ConfirmDialog
          body={`Every browser and the door app sign out now. ${user.name} can sign in again straight away.`}
          confirm="Sign out everywhere"
          title={`Sign ${user.name} out everywhere?`}
          onClose={onClose}
          onConfirm={async () => {
            const failure = await run(() =>
              platformUsersControllerSignOut({ client: browserApi, path }),
            );

            if (!failure) {
              done(`${user.name} is signed out everywhere`);
            }

            return failure;
          }}
        />
      )}
      {dialog === 'disable' && (
        <ReasonDialog
          body="They're signed out everywhere, and can't sign in again until an admin enables the account. Their organisations carry on."
          confirm="Disable account"
          reasonHint="Such as “Reported as compromised by the owner”."
          title={`Disable ${user.name}?`}
          onClose={onClose}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformUsersControllerDisable({ client: browserApi, path, body: { reason } }),
            );

            if (!failure) {
              done(`${user.name} is disabled`);
            }

            return failure;
          }}
        />
      )}
      {dialog === 'enable' && (
        <ConfirmDialog
          body="They can sign in again."
          cancel="Not now"
          confirm="Enable account"
          status="accent"
          title={`Enable ${user.name}?`}
          onClose={onClose}
          onConfirm={async () => {
            const failure = await run(() =>
              platformUsersControllerEnable({ client: browserApi, path }),
            );

            if (!failure) {
              done(`${user.name} can sign in again`);
            }

            return failure;
          }}
        />
      )}
      {dialog === 'reset-two-factor' && (
        <ReasonDialog
          body="Only once you've checked it's really them. Their authenticator and backup codes stop working, they're signed out, and they're emailed that two-step is off."
          confirm="Reset two-step"
          reasonLabel="How did you check who they are?"
          reasonHint="Such as “Video call, matched photo ID to the account owner”."
          title={`Reset two-step verification for ${user.name}?`}
          onClose={onClose}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformUsersControllerResetTwoFactor({
                client: browserApi,
                path,
                body: { reason },
              }),
            );

            if (!failure) {
              done(`Two-step verification is off for ${user.name}`);
            }

            return failure;
          }}
        />
      )}
    </>
  );
}

export type UserActionsProps = {
  user: PlatformUser;
  isAdmin: boolean;
  isSelf: boolean;
};

/** Support can sign someone out. Everything else is for admins, and never on yourself. */
export function UserActions({ user, isAdmin, isSelf }: UserActionsProps) {
  const [dialog, setDialog] = useState<UserDialog>(null);
  const canAct = isAdmin && !isSelf;
  const close = () => {
    setDialog(null);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* What can be undone is one control. Disabling the account stands apart, in red. */}
      <ButtonGroup variant="secondary">
        <Button
          onPress={() => {
            setDialog('sign-out');
          }}
        >
          <ArrowRightFromSquare aria-hidden />
          Sign out everywhere
        </Button>
        {canAct && user.twoFactorEnabled && (
          <Button
            onPress={() => {
              setDialog('reset-two-factor');
            }}
          >
            <ButtonGroup.Separator />
            <Key aria-hidden />
            Reset two-step
          </Button>
        )}
        {canAct && user.disabledAt && (
          <Button
            onPress={() => {
              setDialog('enable');
            }}
          >
            <ButtonGroup.Separator />
            <LockOpen aria-hidden />
            Enable account
          </Button>
        )}
      </ButtonGroup>
      {canAct && !user.disabledAt && (
        <Button
          variant="danger"
          onPress={() => {
            setDialog('disable');
          }}
        >
          <Ban aria-hidden />
          Disable account
        </Button>
      )}

      <UserActionDialog dialog={dialog} user={user} onClose={close} />
    </div>
  );
}

const ROLE_CHOICES = [
  { id: 'SUPPORT', name: 'Support', may: 'Reads everything, signs people out, keeps notes' },
  { id: 'ADMIN', name: 'Platform admin', may: 'Also suspends, takes down and grants access' },
] as const;

export type PlatformRoleSelectProps = {
  user: PlatformUser;
  isDisabled: boolean;
};

/** Who on Mela's own team can open the console, and what they can do there. */
export function PlatformRoleSelect({ user, isDisabled }: PlatformRoleSelectProps) {
  const done = useDone();
  // The role chosen and waiting for its reason: nothing changes until it's given (decision 1063).
  const [chosen, setChosen] = useState<PlatformRole | null | undefined>(undefined);
  const label = (role: PlatformRole | null) =>
    role ? PLATFORM_ROLE_LABELS[role] : 'no Mela access';

  function choose(value: string) {
    const role = value === NO_ROLE ? null : (value as PlatformRole);

    if (role !== user.platformRole) {
      setChosen(role);
    }
  }

  async function change(role: PlatformRole | null, reason: string): Promise<string | null> {
    const failure = await run(() =>
      platformUsersControllerSetRole({
        client: browserApi,
        path: { id: user.id },
        body: { role, reason },
      }),
    );

    if (!failure) {
      done(`${user.name}: ${label(role)}`);
    }

    return failure;
  }

  return (
    <>
      <Select
        className="w-56"
        isDisabled={isDisabled || chosen !== undefined}
        value={user.platformRole ?? NO_ROLE}
        onChange={(value) => {
          choose(String(value));
        }}
      >
        <Label>
          <span className="flex items-center gap-1.5">
            <PersonGear aria-hidden className="size-4" />
            Platform access
          </span>
        </Label>
        <Select.Trigger>
          {/* The name alone: with what the role may do beside it, the closed box ran to three lines. */}
          <Select.Value>{({ selectedText }) => selectedText}</Select.Value>
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            <ListBox.Item id={NO_ROLE} textValue="None">
              None
              <ListBox.ItemIndicator />
            </ListBox.Item>
            {ROLE_CHOICES.map(({ id, name, may }) => (
              <ListBox.Item key={id} id={id} textValue={name}>
                <span className="flex flex-col">
                  <span>{name}</span>
                  <span className="text-xs text-muted">{may}</span>
                </span>
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      {chosen !== undefined && (
        <ReasonDialog
          body="Every change to Mela access is logged with your reason. The console asks them to set up two-step verification when they first open it."
          confirm="Change access"
          reasonHint="Such as “Joining the support rota for the launch”."
          title={`Give ${user.name} ${label(chosen)}?`}
          tone={chosen === null ? 'danger' : 'accent'}
          onClose={() => {
            setChosen(undefined);
          }}
          onConfirm={(reason) => change(chosen, reason)}
        />
      )}
    </>
  );
}
