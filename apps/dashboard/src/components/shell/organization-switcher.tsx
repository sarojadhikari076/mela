'use client';

import { Check, ChevronsExpandVertical, Plus } from '@gravity-ui/icons';
import {
  AvatarFallback,
  AvatarRoot,
  buttonVariants,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  DropdownSection,
  DropdownTrigger,
  Label,
  toast,
} from '@heroui/react';
import type { Membership } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';

import { authClient, runAuthCall } from '../../lib/auth-client';
import { useSidebar } from './sidebar-state';

const NEW_ORGANIZATION = 'new-organization';

export function OrganizationSwitcher({
  organizations,
  activeId,
}: {
  organizations: Membership[];
  activeId: string;
}) {
  const router = useRouter();
  const active = organizations.find(({ id }) => id === activeId);
  const { isCollapsed } = useSidebar();

  async function switchTo(organizationId: string) {
    const failure = await runAuthCall(() => authClient.organization.setActive({ organizationId }));

    if (failure) {
      toast.danger(failure);
      return;
    }

    router.refresh();
  }

  return (
    <DropdownRoot>
      <DropdownTrigger
        aria-label={`Organisation: ${active?.name ?? ''}. Switch organisation`}
        className={
          isCollapsed
            ? 'mx-auto rounded-full'
            : buttonVariants({ variant: 'tertiary', className: 'w-full' })
        }
      >
        {isCollapsed ? (
          <AvatarRoot size="sm">
            <AvatarFallback>{active?.name.charAt(0).toUpperCase()}</AvatarFallback>
          </AvatarRoot>
        ) : (
          <span className="flex w-full min-w-0 items-center justify-between gap-2">
            <span className="truncate">{active?.name}</span>
            <ChevronsExpandVertical aria-hidden="true" className="shrink-0" />
          </span>
        )}
      </DropdownTrigger>
      <DropdownPopover placement="bottom start">
        <DropdownMenu
          aria-label="Organisations"
          onAction={(key) => {
            if (key === NEW_ORGANIZATION) {
              router.push('/organizations/new');
            } else if (key !== activeId) {
              void switchTo(String(key));
            }
          }}
        >
          <DropdownSection>
            {organizations.map(({ id, name }) => (
              <DropdownItem key={id} id={id} textValue={name}>
                <Label>{name}</Label>
                {id === activeId && <Check aria-label="Current" className="ml-auto shrink-0" />}
              </DropdownItem>
            ))}
          </DropdownSection>
          <DropdownSection>
            <DropdownItem id={NEW_ORGANIZATION} textValue="New organisation">
              <Plus aria-hidden="true" />
              <Label>New organisation</Label>
            </DropdownItem>
          </DropdownSection>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}
