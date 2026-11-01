'use client';

import { SearchField } from '@heroui/react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';

/** Each search has its own address, so it survives a reload and can be shared. */
export function OrderSearch({ action, defaultValue }: { action: string; defaultValue: string }) {
  const router = useRouter();

  function search(value: string) {
    const query = value.trim();

    router.push((query ? `${action}?q=${encodeURIComponent(query)}` : action) as Route);
  }

  return (
    <SearchField
      aria-label="Search orders"
      className="max-w-md"
      defaultValue={defaultValue}
      onClear={() => {
        search('');
      }}
      onSubmit={search}
    >
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input placeholder="Search by name, email or order code" />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
