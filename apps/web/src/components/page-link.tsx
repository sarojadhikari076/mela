'use client';

import { Suspense, type MouseEvent } from 'react';

import { usePathname } from '../i18n/navigation';

import { AppLink, type AppLinkProps } from './app-link';

export type PageLinkProps = AppLinkProps & { href: string };

/**
 * A link in a menu that the browser opens itself (the Popover API, decision 586). Following it
 * moves to another page without a reload, so nothing would close the menu: the link closes the
 * popover it sits in, then goes.
 */
function closeMenu(event: MouseEvent<HTMLAnchorElement>) {
  event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
}

function CurrentPageLink({ href, onClick, ...props }: PageLinkProps) {
  const pathname = usePathname();

  return (
    <AppLink
      {...props}
      aria-current={pathname === href ? 'page' : undefined}
      href={href}
      onClick={(event) => {
        closeMenu(event);
        onClick?.(event);
      }}
    />
  );
}

/**
 * A menu's link to one of the site's pages, marked when it is the page open. The address is only
 * known in the browser on a page built ahead for any event or issue, so the mark waits behind its
 * own boundary, as `LanguageSwitch` does, and the same link without it stands in until then.
 */
export function PageLink(props: PageLinkProps) {
  return (
    <Suspense fallback={<AppLink {...props} onClick={closeMenu} />}>
      <CurrentPageLink {...props} />
    </Suspense>
  );
}
