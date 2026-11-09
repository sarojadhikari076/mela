'use client';

import { Ellipsis, PersonGear, Persons, PersonXmark } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  toast,
} from '@heroui/react';
import { attempt, organizationsControllerRemoveMember } from '@mela/api-client';
import {
  canManageMember,
  type Member,
  ORGANIZATION_ROLE_LABELS,
  type OrganizationRole,
  type Page,
} from '@mela/contracts';
import { Breakable, EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { ChangeRoleDialog } from './change-role-dialog';

export type MembersTableProps = {
  organizationId: string;
  page: Page<Member>;
  actorRole: OrganizationRole;
};

export function MembersTable({ organizationId, page, actorRole }: MembersTableProps) {
  const router = useRouter();
  const [changing, setChanging] = useState<Member | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);

  async function remove({ id, name }: Member): Promise<string | null> {
    const result = await attempt(() =>
      organizationsControllerRemoveMember({
        client: browserApi,
        path: { orgId: organizationId, memberId: id },
      }),
    );

    if (!result.ok) {
      return result.message;
    }

    toast.success(`${name} was removed from the team`);
    router.refresh();

    return null;
  }

  const columns: DataColumn<Member>[] = [
    {
      id: 'name',
      header: 'Name',
      isRowHeader: true,
      cell: ({ name, email }) => (
        <>
          {name}
          <Breakable className="block text-xs text-muted sm:hidden" value={email} />
        </>
      ),
    },
    { id: 'email', header: 'Email', from: 'roomy', cell: ({ email }) => email },
    {
      id: 'role',
      card: 'state',
      header: 'Role',
      cell: ({ role }) => (
        <Chip className="whitespace-nowrap" size="sm">
          {ORGANIZATION_ROLE_LABELS[role]}
        </Chip>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      align: 'end',
      cell: (member) =>
        canManageMember(actorRole, member.role) && (
          <DropdownRoot>
            <Button isIconOnly aria-label={`Actions for ${member.name}`} size="sm" variant="ghost">
              <Ellipsis aria-hidden />
            </Button>
            <DropdownPopover>
              <DropdownMenu
                aria-label={`Actions for ${member.name}`}
                onAction={(key) => {
                  (key === 'role' ? setChanging : setRemoving)(member);
                }}
              >
                <DropdownItem id="role" textValue="Change role">
                  <PersonGear aria-hidden />
                  <Label>Change role</Label>
                </DropdownItem>
                <DropdownItem id="remove" textValue="Remove from team" variant="danger">
                  <PersonXmark aria-hidden />
                  <Label>Remove from team</Label>
                </DropdownItem>
              </DropdownMenu>
            </DropdownPopover>
          </DropdownRoot>
        ),
    },
  ];

  return (
    <>
      <DataGrid
        columns={columns}
        empty={
          <EmptyState isPlain icon={Persons} size="sm" title="Nobody matches that search">
            Try another name or role.
          </EmptyState>
        }
        getRowId={({ id }) => id}
        label="Team members"
        page={page}
      />

      {changing && (
        <ChangeRoleDialog
          actorRole={actorRole}
          member={changing}
          organizationId={organizationId}
          onClose={() => {
            setChanging(null);
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          body={`${removing.name} loses access straight away. You can invite them again later.`}
          confirm="Remove from team"
          title={`Remove ${removing.name}?`}
          onClose={() => {
            setRemoving(null);
          }}
          onConfirm={() => remove(removing)}
        />
      )}
    </>
  );
}
