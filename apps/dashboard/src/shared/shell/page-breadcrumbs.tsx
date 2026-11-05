'use client';

import { BreadcrumbsItem, BreadcrumbsRoot, RouterProvider } from '@heroui/react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';

export type PageBreadcrumbsProps = { items: { label: string; href?: Route }[] };

/** The last item is the current page, so it has no link. */
export function PageBreadcrumbs({ items }: PageBreadcrumbsProps) {
  const router = useRouter();

  return (
    <RouterProvider
      navigate={(href) => {
        router.push(href as Route);
      }}
    >
      <nav aria-label="Breadcrumb">
        <BreadcrumbsRoot>
          {items.map(({ label, href }) => (
            <BreadcrumbsItem key={label} href={href}>
              {label}
            </BreadcrumbsItem>
          ))}
        </BreadcrumbsRoot>
      </nav>
    </RouterProvider>
  );
}
