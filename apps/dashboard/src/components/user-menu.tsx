'use client';

import {
  AvatarFallback,
  AvatarRoot,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  DropdownSection,
  DropdownTrigger,
  Header,
  Label,
  toast,
} from '@heroui/react';
import { useRouter } from 'next/navigation';

import { authClient, runAuthCall } from '../lib/auth-client';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

export function UserMenu({ name, email }: { name: string; email: string }) {
  const router = useRouter();

  async function signOut() {
    const failure = await runAuthCall(() => authClient.signOut());

    if (failure) {
      toast.danger(failure);
      return;
    }

    router.replace('/sign-in');
    router.refresh();
  }

  return (
    <DropdownRoot>
      <DropdownTrigger aria-label="Account menu">
        <AvatarRoot size="sm">
          <AvatarFallback>{initials(name)}</AvatarFallback>
        </AvatarRoot>
      </DropdownTrigger>
      <DropdownPopover placement="bottom end">
        <DropdownMenu aria-label="Account" onAction={() => void signOut()}>
          <DropdownSection>
            <Header>
              {name} · {email}
            </Header>
            <DropdownItem id="sign-out" textValue="Sign out" variant="danger">
              <Label>Sign out</Label>
            </DropdownItem>
          </DropdownSection>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}
