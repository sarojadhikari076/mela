'use client';

import { CirclePlus, LayoutSideContentLeft, Magnifier, Receipt, Ticket } from '@gravity-ui/icons';
import {
  KbdContent,
  KbdRoot,
  ListBox,
  Paragraph,
  SearchFieldClearButton,
  SearchFieldGroup,
  SearchFieldInput,
  SearchFieldRoot,
  SearchFieldSearchIcon,
  SheetBackdrop,
  SheetContent,
  SheetDialog,
  SheetRoot,
  Spinner,
  useFilter,
} from '@heroui/react';
import {
  includesLine,
  type Membership,
  type OrganizationRole,
  type PlatformRole,
} from '@mela/contracts';
import { IconButton, useBrowserValue } from '@mela/ui';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { Autocomplete, Button as AriaButton } from 'react-aria-components';

import { eventFromPath, eventNavItems, financeTabs, navGroupsFor } from '../../lib/navigation';
import { useFeatures, useOffers } from '../plan/plan-provider';

import { COMMAND } from './command-items';
import { CommandSection, Hint, type CommandItem } from './command-section';
import { useSidebar } from './sidebar-state';
import { useAccountCommands } from './use-account-commands';
import { useCommandSearch } from './use-command-search';

const isMacPlatform = () => /Mac/.test(navigator.platform);

const NEW_EVENT_HREF: Route = '/events/new';
/** An event's Overview also appears under Events, and ids must be unique in one list. */
const HERE_PREFIX = 'here:';

export type CommandPaletteProps = {
  organizationId: string;
  role: OrganizationRole;
  memberships: Membership[];
  platformRole: PlatformRole | null;
  doorUrl: string;
  canEditEvents: boolean;
  canReadOrders: boolean;
};

/**
 * Jumps to events, orders, pages and actions, and does what the account menu does. Past two
 * letters, it asks the server.
 */
export function CommandPalette({
  organizationId,
  role,
  memberships,
  platformRole,
  doorUrl,
  canEditEvents,
  canReadOrders,
}: CommandPaletteProps) {
  const t = useTranslations('palette');
  const features = useFeatures();
  // The pages it lists are the menus' (decision 670).
  const offers = useOffers();
  const nav = useTranslations('nav');
  const accountWords = useTranslations('account');
  const router = useRouter();
  const pathname = usePathname();
  const { isCollapsed, toggle } = useSidebar();
  const [isOpen, setIsOpen] = useState(false);
  const { contains } = useFilter({ sensitivity: 'base' });
  // The server can't know the platform, so it renders the Mac label and the browser corrects it.
  const isMac = useBrowserValue(isMacPlatform, true);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsOpen((open) => !open);
      }
    }

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const account = useAccountCommands({
    role,
    memberships,
    activeId: organizationId,
    platformRole,
    doorUrl,
  });
  const { events, query, setQuery, results } = useCommandSearch({
    organizationId,
    canReadOrders,
    isOpen,
  });

  const currentEvent = useMemo(() => {
    const slug = eventFromPath(pathname)?.slug;

    return slug ? events?.find((event) => event.slug === slug) : undefined;
  }, [events, pathname]);

  const inThisEvent: CommandItem[] = currentEvent
    ? eventNavItems({ slug: currentEvent.slug, canEdit: canEditEvents, features }).map(
        ({ href, label, icon }) => ({
          id: `${HERE_PREFIX}${href}`,
          label: nav(label),
          keywords: currentEvent.name,
          icon,
        }),
      )
    : [];

  const eventItems: CommandItem[] = (results?.events ?? events ?? []).map(
    ({ slug, name, city, venueName }) => ({
      id: `/events/${slug}`,
      label: name,
      keywords: `${city} ${venueName}`,
      detail: city,
      icon: Ticket,
    }),
  );

  const orderItems: CommandItem[] = (results?.orders ?? []).map(
    ({ id, code, buyerName, email, eventName }) => ({
      id: `/orders?order=${id}`,
      label: `${code} · ${buyerName}`,
      keywords: `${email} ${eventName}`,
      detail: eventName,
      icon: Receipt,
    }),
  );

  const pages: CommandItem[] = [
    ...navGroupsFor(offers).flatMap(({ items }) =>
      items.map(({ href, label, icon }) => ({ id: href, label: nav(label), icon })),
    ),
    // Finance's tabs past its overview, which left the sidebar.
    ...(includesLine(offers, 'tickets')
      ? financeTabs(false)
          .slice(1)
          .map(({ href, label, icon }) => ({ id: href, label: nav(label), icon }))
      : []),
    ...account.settings,
  ];

  const actions: CommandItem[] = [
    ...(canEditEvents
      ? [{ id: NEW_EVENT_HREF, label: nav('newEvent'), keywords: 'new add', icon: CirclePlus }]
      : []),
    {
      id: COMMAND.sidebar,
      label: nav(isCollapsed ? 'expandSidebar' : 'collapseSidebar'),
      keywords: 'toggle hide show',
      detail: isMac ? '⌘B' : 'Ctrl B',
      icon: LayoutSideContentLeft,
    },
  ];

  function run(key: string | number) {
    const id = String(key);

    setIsOpen(false);
    setQuery('');

    if (id === COMMAND.sidebar) {
      toggle();
    } else if (!account.run(id)) {
      router.push(id.replace(HERE_PREFIX, '') as Route);
    }
  }

  return (
    <>
      {/*
        Below `lg`, an icon button like the bell and the menu beside it (decision 895). From `lg`,
        a button dressed as HeroUI's search field, so it reads as a place to type. It opens out at
        `lg`, not `md`, because the breadcrumbs appear at `md` too and a 256px field would leave
        them nothing, cutting the event's name to a letter on a tablet. A tablet has no ⌘K either.
      */}
      <IconButton
        className="lg:hidden"
        icon={Magnifier}
        label={t('search')}
        size="sm"
        variant="ghost"
        onPress={() => {
          setIsOpen(true);
        }}
      />
      <AriaButton
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        aria-label={t('search')}
        className="search-field__group w-64 shrink-0 cursor-(--cursor-interactive) justify-start gap-2 px-3 max-lg:hidden"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <Magnifier aria-hidden="true" className="size-4 shrink-0 text-field-placeholder" />
        <span className="flex-1 text-left text-field-placeholder">{t('search')}</span>
        <KbdRoot>
          <KbdContent>{isMac ? '⌘K' : 'Ctrl K'}</KbdContent>
        </KbdRoot>
      </AriaButton>

      {/*
        A sheet from the top, not the bottom. The button that opens it is in the navbar, so the
        panel arrives from the edge it was asked for -- and a search field at the bottom of a
        phone is a search field under the software keyboard. `isDetached`, and capped and centred
        as well, for the reason given in `sheet.tsx`: `isDetached` alone is full width.

        No cross and no handle: Escape closes it, which its own footer says, and so does the
        backdrop.
      */}
      <SheetRoot
        isDetached
        isOpen={isOpen}
        placement="top"
        onOpenChange={(open) => {
          setIsOpen(open);

          if (!open) {
            setQuery('');
          }
        }}
      >
        <SheetBackdrop>
          <SheetContent className="mx-auto w-[32rem] max-w-[calc(100%-1rem)]">
            <SheetDialog aria-label={t('search')}>
              <Autocomplete filter={contains} inputValue={query} onInputChange={setQuery}>
                <div className="p-3 pb-1">
                  <SearchFieldRoot autoFocus aria-label={t('placeholder')}>
                    <SearchFieldGroup>
                      <SearchFieldSearchIcon />
                      <SearchFieldInput placeholder={t('placeholder')} />
                      <SearchFieldClearButton />
                    </SearchFieldGroup>
                  </SearchFieldRoot>
                </div>
                <ListBox
                  aria-label={t('results')}
                  className="max-h-[min(24rem,50vh)] overflow-y-auto overscroll-contain p-2"
                  renderEmptyState={() => (
                    <Paragraph size="sm" className="p-6 text-center text-muted">
                      {t('noResults', { query })}
                    </Paragraph>
                  )}
                  selectionMode="none"
                  onAction={run}
                >
                  <CommandSection
                    title={currentEvent ? t('inEvent', { event: currentEvent.name }) : ''}
                    items={inThisEvent}
                  />
                  <CommandSection title={t('orders')} items={orderItems} />
                  <CommandSection title={t('events')} items={eventItems} />
                  <CommandSection title={t('pages')} items={pages} />
                  <CommandSection title={t('actions')} items={actions} />
                  <CommandSection title={accountWords('account')} items={account.account} />
                </ListBox>
                <footer className="flex items-center gap-4 border-t border-separator bg-default/40 px-4 py-2 text-xs text-muted">
                  <Hint keys="↑↓">{t('move')}</Hint>
                  <Hint keys="↵">{t('open')}</Hint>
                  <Hint keys="esc">{t('close')}</Hint>
                  {events === null && (
                    <span className="ml-auto flex items-center gap-1.5">
                      <Spinner size="sm" />
                      {t('loadingEvents')}
                    </span>
                  )}
                </footer>
              </Autocomplete>
            </SheetDialog>
          </SheetContent>
        </SheetBackdrop>
      </SheetRoot>
    </>
  );
}
