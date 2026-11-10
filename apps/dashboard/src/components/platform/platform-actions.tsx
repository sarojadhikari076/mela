'use client';

import {
  ArrowRightFromSquare,
  ArrowRotateRight,
  ArrowUturnCcwLeft,
  Ban,
  CircleCheck,
  CircleXmark,
  Ellipsis,
  Eye,
  Key,
  LockOpen,
  PersonGear,
  StopFill,
} from '@gravity-ui/icons';
import {
  Button,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  DropdownSection,
  Label,
  ListBox,
  Select,
  TextArea,
  TextField,
  toast,
} from '@heroui/react';
import {
  attempt,
  platformControllerRetryQueue,
  platformEventsControllerDecide,
  platformEventsControllerRestore,
  platformEventsControllerTakeDown,
  platformOrganizationsControllerAddNote,
  platformOrganizationsControllerReinstate,
  platformOrganizationsControllerSuspend,
  platformUsersControllerDisable,
  platformUsersControllerEnable,
  platformUsersControllerResetTwoFactor,
  platformUsersControllerSetRole,
  platformUsersControllerSignOut,
} from '@mela/api-client';
import type { PlatformEvent, PlatformRole, PlatformUser } from '@mela/contracts';
import { PLATFORM_ROLE_LABELS } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';

import { ReasonDialog } from './reason-dialog';

const UNREACHABLE = "We couldn't reach the server, so nothing changed. Try again in a moment.";

/** Runs one staff action. Resolves to the API's words when it's refused, or null. */
async function run(request: () => Promise<{ response?: Response; error?: unknown }>) {
  const result = await attempt(request, UNREACHABLE);

  return result.ok ? null : result.message;
}

/** After a change, the page's server data is read again, so every figure agrees. */
function useDone() {
  const router = useRouter();

  return (message: string) => {
    toast.success(message);
    router.refresh();
  };
}

export type OrganizationActionsProps = {
  id: string;
  name: string;
  isSuspended: boolean;
};

export function OrganizationActions({ id, name, isSuspended }: OrganizationActionsProps) {
  const done = useDone();
  const [isAsking, setIsAsking] = useState(false);
  const path = { id };

  return (
    <>
      {isSuspended ? (
        <Button
          variant="secondary"
          onPress={() => {
            setIsAsking(true);
          }}
        >
          <LockOpen aria-hidden />
          Reinstate
        </Button>
      ) : (
        <Button
          variant="danger"
          onPress={() => {
            setIsAsking(true);
          }}
        >
          <Ban aria-hidden />
          Suspend
        </Button>
      )}

      {isAsking && isSuspended && (
        <ConfirmDialog
          body={`${name} can sell again, and its team can make changes. Its events go back on their pages.`}
          cancel="Not now"
          confirm="Reinstate"
          status="accent"
          title={`Reinstate ${name}?`}
          onClose={() => {
            setIsAsking(false);
          }}
          onConfirm={async () => {
            const failure = await run(() =>
              platformOrganizationsControllerReinstate({ client: browserApi, path }),
            );

            if (!failure) {
              done(`${name} is reinstated`);
            }

            return failure;
          }}
        />
      )}
      {isAsking && !isSuspended && (
        <ReasonDialog
          body={`Its event pages and sales stop straight away. The team can still sign in, read, refund buyers and scan at the door. They see your reason.`}
          confirm="Suspend"
          reasonHint="Such as “Chargebacks above 3% while we check their ID”. The organiser sees this."
          title={`Suspend ${name}?`}
          onClose={() => {
            setIsAsking(false);
          }}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformOrganizationsControllerSuspend({
                client: browserApi,
                path,
                body: { reason },
              }),
            );

            if (!failure) {
              done(`${name} is suspended`);
            }

            return failure;
          }}
        />
      )}
    </>
  );
}

export type NoteFormProps = { organizationId: string };

export function NoteForm({ organizationId }: NoteFormProps) {
  const done = useDone();
  const [body, setBody] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  async function save() {
    if (!body.trim()) {
      return;
    }

    setIsBusy(true);

    const failure = await run(() =>
      platformOrganizationsControllerAddNote({
        client: browserApi,
        path: { id: organizationId },
        body: { body },
      }),
    );

    setIsBusy(false);

    if (failure) {
      toast.danger(failure);
      return;
    }

    setBody('');
    done('Note added');
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <TextField fullWidth value={body} onChange={setBody}>
        <Label>Add a note</Label>
        <TextArea placeholder="What happened, and what you told them" rows={2} />
      </TextField>
      <Button
        className="self-end"
        isDisabled={!body.trim()}
        isPending={isBusy}
        size="sm"
        type="submit"
      >
        Save note
      </Button>
    </form>
  );
}

type EventDialog = 'reject' | 'take-down' | 'restore' | null;

export type EventActionsProps = {
  event: PlatformEvent;
  canAct: boolean;
  /** The storefront's address, which only the server knows. */
  webUrl: string;
};

/** Listing decisions and takedowns, from a row's "⋯" menu. Support can only open the page. */
export function EventActions({ event, canAct, webUrl }: EventActionsProps) {
  const done = useDone();
  const [dialog, setDialog] = useState<EventDialog>(null);
  const path = { id: event.id };
  const close = () => {
    setDialog(null);
  };

  async function approve() {
    const failure = await run(() =>
      platformEventsControllerDecide({
        client: browserApi,
        path,
        body: { decision: 'APPROVED' },
      }),
    );

    if (failure) {
      toast.danger(failure);
    } else {
      done(`${event.name} is listed`);
    }
  }

  return (
    <>
      <DropdownRoot>
        <Button isIconOnly aria-label={`${event.name} actions`} size="sm" variant="ghost">
          <Ellipsis aria-hidden />
        </Button>
        <DropdownPopover placement="bottom end">
          <DropdownMenu
            aria-label={`${event.name} actions`}
            onAction={(key) => {
              if (key === 'view') {
                window.open(`${webUrl}/e/${event.slug}`, '_blank', 'noopener');
              } else if (key === 'approve') {
                void approve();
              } else {
                setDialog(key as EventDialog);
              }
            }}
          >
            <DropdownSection>
              <DropdownItem id="view" textValue="Open its page">
                <Eye aria-hidden />
                <Label>Open its page</Label>
              </DropdownItem>
            </DropdownSection>
            {canAct ? (
              <DropdownSection>
                {event.discovery !== 'APPROVED' ? (
                  <DropdownItem id="approve" textValue="List on Mela">
                    <CircleCheck aria-hidden />
                    <Label>List on Mela</Label>
                  </DropdownItem>
                ) : null}
                {event.discovery !== 'REJECTED' ? (
                  <DropdownItem id="reject" textValue="Don’t list">
                    <CircleXmark aria-hidden />
                    <Label>Don’t list</Label>
                  </DropdownItem>
                ) : null}
                {/*
                 * The keys are load-bearing. These two are the same element type in the same
                 * position, so without them React reuses the instance and only updates its props
                 * — including `id`. A React Aria collection node cannot change id, so it throws
                 * "Cannot change the id of an item", the whole page falls into the error boundary,
                 * and the row the caller was looking at freezes on its old state. The pair above
                 * is safe because `x ? <Item/> : null` unmounts rather than reuses.
                 */}
                {event.takenDownAt ? (
                  <DropdownItem key="restore" id="restore" textValue="Restore">
                    <ArrowUturnCcwLeft aria-hidden />
                    <Label>Restore</Label>
                  </DropdownItem>
                ) : (
                  <DropdownItem
                    key="take-down"
                    id="take-down"
                    textValue="Take down"
                    variant="danger"
                  >
                    <StopFill aria-hidden />
                    <Label>Take down</Label>
                  </DropdownItem>
                )}
              </DropdownSection>
            ) : null}
          </DropdownMenu>
        </DropdownPopover>
      </DropdownRoot>

      {dialog === 'reject' && (
        <ReasonDialog
          body="Its link keeps working and it stays on sale. It just won’t appear in Mela’s own listings."
          confirm="Don’t list"
          reasonHint="For the log, such as “Duplicate of another listing”."
          title={`Don’t list ${event.name}?`}
          tone="accent"
          onClose={close}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformEventsControllerDecide({
                client: browserApi,
                path,
                body: { decision: 'REJECTED', reason },
              }),
            );

            if (!failure) {
              done(`${event.name} won’t be listed`);
            }

            return failure;
          }}
        />
      )}
      {dialog === 'take-down' && (
        <ReasonDialog
          body="Its page goes, and nobody can buy. Tickets already sold still scan at the door. The organiser sees your reason."
          confirm="Take down"
          reasonHint="Such as “Reported as a counterfeit listing”."
          title={`Take down ${event.name}?`}
          onClose={close}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformEventsControllerTakeDown({ client: browserApi, path, body: { reason } }),
            );

            if (!failure) {
              done(`${event.name} is taken down`);
            }

            return failure;
          }}
        />
      )}
      {dialog === 'restore' && (
        <ConfirmDialog
          body="Its page comes back, and it goes on sale again if it’s still published."
          cancel="Not now"
          confirm="Restore"
          status="accent"
          title={`Restore ${event.name}?`}
          onClose={close}
          onConfirm={async () => {
            const failure = await run(() =>
              platformEventsControllerRestore({ client: browserApi, path }),
            );

            if (!failure) {
              done(`${event.name} is restored`);
            }

            return failure;
          }}
        />
      )}
    </>
  );
}

type UserDialog = 'sign-out' | 'disable' | 'enable' | 'reset-two-factor' | null;

const NO_ROLE = 'none';

export type UserActionsProps = {
  user: PlatformUser;
  isAdmin: boolean;
  isSelf: boolean;
};

/** Support can sign someone out. Everything else is for admins, and never on yourself. */
export function UserActions({ user, isAdmin, isSelf }: UserActionsProps) {
  const done = useDone();
  const [dialog, setDialog] = useState<UserDialog>(null);
  const path = { id: user.id };
  const close = () => {
    setDialog(null);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        onPress={() => {
          setDialog('sign-out');
        }}
      >
        <ArrowRightFromSquare aria-hidden />
        Sign out everywhere
      </Button>
      {isAdmin && !isSelf && (
        <>
          {user.twoFactorEnabled && (
            <Button
              variant="secondary"
              onPress={() => {
                setDialog('reset-two-factor');
              }}
            >
              <Key aria-hidden />
              Reset two-step
            </Button>
          )}
          {user.disabledAt ? (
            <Button
              variant="secondary"
              onPress={() => {
                setDialog('enable');
              }}
            >
              <LockOpen aria-hidden />
              Enable account
            </Button>
          ) : (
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
        </>
      )}

      {dialog === 'sign-out' && (
        <ConfirmDialog
          body={`Every browser and the door app sign out now. ${user.name} can sign in again straight away.`}
          confirm="Sign out everywhere"
          title={`Sign ${user.name} out everywhere?`}
          onClose={close}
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
          onClose={close}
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
          onClose={close}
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
          onClose={close}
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
    </div>
  );
}

export type PlatformRoleSelectProps = {
  user: PlatformUser;
  isDisabled: boolean;
};

/** Who on Mela's own team can open the console, and what they can do there. */
export function PlatformRoleSelect({ user, isDisabled }: PlatformRoleSelectProps) {
  const done = useDone();
  const [isBusy, setIsBusy] = useState(false);

  async function change(value: string) {
    const role = value === NO_ROLE ? null : (value as PlatformRole);

    if (role === user.platformRole) {
      return;
    }

    setIsBusy(true);

    const failure = await run(() =>
      platformUsersControllerSetRole({ client: browserApi, path: { id: user.id }, body: { role } }),
    );

    setIsBusy(false);

    if (failure) {
      toast.danger(failure);
    } else {
      done(`${user.name}: ${role ? PLATFORM_ROLE_LABELS[role] : 'no platform access'}`);
    }
  }

  return (
    <Select
      className="w-56"
      isDisabled={isDisabled || isBusy}
      value={user.platformRole ?? NO_ROLE}
      onChange={(value) => {
        void change(String(value));
      }}
    >
      <Label>
        <span className="flex items-center gap-1.5">
          <PersonGear aria-hidden className="size-4" />
          Platform access
        </span>
      </Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id={NO_ROLE} textValue="None">
            None
            <ListBox.ItemIndicator />
          </ListBox.Item>
          <ListBox.Item id="SUPPORT" textValue="Support">
            Support: reads everything, signs people out, keeps notes
            <ListBox.ItemIndicator />
          </ListBox.Item>
          <ListBox.Item id="ADMIN" textValue="Platform admin">
            Platform admin: also suspends, takes down and grants access
            <ListBox.ItemIndicator />
          </ListBox.Item>
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export type RetryQueueButtonProps = { name: string; failed: number };

export function RetryQueueButton({ name, failed }: RetryQueueButtonProps) {
  const done = useDone();
  const [isBusy, setIsBusy] = useState(false);

  async function retry() {
    setIsBusy(true);

    const result = await attempt(
      () => platformControllerRetryQueue({ client: browserApi, path: { name } }),
      UNREACHABLE,
    );

    setIsBusy(false);

    if (!result.ok) {
      toast.danger(result.message);
      return;
    }

    done(`Retrying ${String(result.data?.retried ?? 0)} jobs in ${name}`);
  }

  return (
    <Button
      aria-label={`Retry ${String(failed)} failed jobs in ${name}`}
      isDisabled={failed === 0}
      isPending={isBusy}
      size="sm"
      variant="secondary"
      onPress={() => {
        void retry();
      }}
    >
      <ArrowRotateRight aria-hidden />
      Retry
    </Button>
  );
}
