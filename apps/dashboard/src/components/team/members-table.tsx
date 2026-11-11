'use client';

import { PersonGear, Persons, PersonXmark } from '@gravity-ui/icons';
import { Chip, DropdownItem, Label, toast } from '@heroui/react';
import { attempt, organizationsControllerRemoveMember } from '@mela/api-client';
import { canManageMember, type Member, type OrganizationRole, type Page } from '@mela/contracts';
import { Breakable, EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { RowMenu } from '../../shared/row-menu';

import { ChangeRoleDialog } from './change-role-dialog';

export type MembersTableProps = {
  organizationId: string;
  page: Page<Member>;
  actorRole: OrganizationRole;
};

export function MembersTable({ organizationId, page, actorRole }: MembersTableProps) {
  const t = useTranslations('team.members');
  const sayProblem = useProblem();
  const roles = useTranslations('roles');
  const keep = useTranslations('team');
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
      return sayProblem(result);
    }

    toast.success(t('removed', { name }));
    router.refresh();

    return null;
  }

  const columns: DataColumn<Member>[] = [
    {
      id: 'name',
      header: t('name'),
      isRowHeader: true,
      cell: ({ name }) => name,
    },
    // The card's second line on a phone, so the address is never shown twice.
    {
      id: 'email',
      header: t('email'),
      from: 'roomy',
      cell: ({ email }) => <Breakable value={email} />,
    },
    {
      id: 'role',
      card: 'state',
      header: t('role'),
      cell: ({ role }) => (
        <Chip className="whitespace-nowrap" size="sm">
          {roles(role)}
        </Chip>
      ),
    },
    {
      id: 'actions',
      header: t('actions'),
      isHeaderHidden: true,
      align: 'end',
      cell: (member) =>
        canManageMember(actorRole, member.role) && (
          <RowMenu
            label={t('actionsFor', { name: member.name })}
            onAction={(key) => {
              (key === 'role' ? setChanging : setRemoving)(member);
            }}
          >
            <DropdownItem id="role" textValue={t('changeRole')}>
              <PersonGear aria-hidden />
              <Label>{t('changeRole')}</Label>
            </DropdownItem>
            <DropdownItem id="remove" textValue={t('remove')} variant="danger">
              <PersonXmark aria-hidden />
              <Label>{t('remove')}</Label>
            </DropdownItem>
          </RowMenu>
        ),
    },
  ];

  return (
    <>
      <DataGrid
        columns={columns}
        empty={
          <EmptyState isPlain icon={Persons} size="sm" title={t('emptyTitle')}>
            {t('emptyHint')}
          </EmptyState>
        }
        getRowId={({ id }) => id}
        label={t('label')}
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
          body={t('removeBody', { name: removing.name })}
          cancel={keep('keep')}
          confirm={t('remove')}
          title={t('removeTitle', { name: removing.name })}
          onClose={() => {
            setRemoving(null);
          }}
          onConfirm={() => remove(removing)}
        />
      )}
    </>
  );
}
