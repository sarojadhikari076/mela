'use client';

import { Ellipsis } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
  toast,
} from '@heroui/react';
import { organizationsControllerRemoveMember } from '@ticketpulse/api-client';
import { canManageMember, type Member, type OrganizationRole } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { ROLE_LABELS } from '../../lib/roles';
import { ChangeRoleDialog } from './change-role-dialog';
import { ConfirmDialog } from './confirm-dialog';

const UNREACHABLE = "We couldn't reach the server. Nothing has changed.";

export function MembersTable({
  organizationId,
  members,
  actorRole,
}: {
  organizationId: string;
  members: Member[];
  actorRole: OrganizationRole;
}) {
  const router = useRouter();
  const [changing, setChanging] = useState<Member | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);

  async function remove({ id, name }: Member): Promise<string | null> {
    try {
      const { response, error } = await organizationsControllerRemoveMember({
        client: browserApi,
        path: { orgId: organizationId, memberId: id },
      });

      if (!response?.ok) {
        return (error as { title?: string } | undefined)?.title ?? UNREACHABLE;
      }

      toast.success(`${name} was removed from the team`);
      router.refresh();

      return null;
    } catch {
      return UNREACHABLE;
    }
  }

  return (
    <>
      <TableRoot>
        <TableScrollContainer>
          <TableContent aria-label="Team members">
            <TableHeader>
              <TableColumn isRowHeader>Name</TableColumn>
              <TableColumn className="hidden sm:table-cell">Email</TableColumn>
              <TableColumn>Role</TableColumn>
              <TableColumn>
                <span className="sr-only">Actions</span>
              </TableColumn>
            </TableHeader>
            <TableBody>
              {members.map((member) => (
                <TableRow key={member.id} id={member.id}>
                  <TableCell>
                    {member.name}
                    <span className="block text-xs break-all text-muted sm:hidden">
                      {member.email}
                    </span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{member.email}</TableCell>
                  <TableCell>
                    <Chip className="whitespace-nowrap" size="sm">
                      {ROLE_LABELS[member.role]}
                    </Chip>
                  </TableCell>
                  <TableCell className="text-end">
                    {canManageMember(actorRole, member.role) && (
                      <DropdownRoot>
                        <Button
                          isIconOnly
                          aria-label={`Actions for ${member.name}`}
                          size="sm"
                          variant="ghost"
                        >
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
                              <Label>Change role</Label>
                            </DropdownItem>
                            <DropdownItem id="remove" textValue="Remove from team" variant="danger">
                              <Label>Remove from team</Label>
                            </DropdownItem>
                          </DropdownMenu>
                        </DropdownPopover>
                      </DropdownRoot>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </TableContent>
        </TableScrollContainer>
      </TableRoot>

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
