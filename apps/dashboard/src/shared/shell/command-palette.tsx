'use client';

import { CirclePlus, LayoutSideContentLeft, Magnifier, Receipt, Ticket } from '@gravity-ui/icons';
import {
  Header,
  KbdContent,
  KbdRoot,
  Label,
  ListBox,
  ListBoxSection,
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
import { eventsControllerList, ordersControllerListAll } from '@mela/api-client';
import { orderListSchema, type EventView, type OrderSummary } from '@mela/contracts';
import { useBrowserValue } from '@mela/ui';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Autocomplete, Button as AriaButton } from 'react-aria-components';

import { browserApi } from '../../lib/browser/browser-api';
import { eventFromPath, eventNavItems, NAV_ITEMS, type NavIcon } from '../../lib/navigation';

import { useSidebar } from './sidebar-state';

const isMacPlatform = () => /Mac/.test(navigator.platform);
const EMPTY_ORDERS = { items: [], page: 1, pageSize: 1, total: 0 };

const COLLAPSE_SIDEBAR = 'action:sidebar';
const NEW_EVENT_HREF: Route = '/events/new';
/** An event's Overview also appears under Events, and ids must be unique in one list. */
const HERE_PREFIX = 'here:';
const SEARCH_MIN_LENGTH = 2;
const SEARCH_DELAY_MS = 200;
const SEARCH_LIMIT = 8;

type CommandItem = {
  id: string;
  label: string;
  /** Extra text to match on, such as an event's city. */
  keywords?: string;
  detail?: string;
  icon: NavIcon;
};

export type CommandSectionProps = { title: string; items: CommandItem[] };

function CommandSection({ title, items }: CommandSectionProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <ListBoxSection>
      <Header>{title}</Header>
      {items.map(({ id, label, keywords, detail, icon: Icon }) => (
        <ListBox.Item key={id} id={id} textValue={`${label} ${keywords ?? ''}`}>
          <Icon aria-hidden className="size-4 shrink-0 text-muted" />
          <Label className="min-w-0 flex-1 truncate">{label}</Label>
          {detail && <span className="shrink-0 text-xs text-muted">{detail}</span>}
        </ListBox.Item>
      ))}
    </ListBoxSection>
  );
}

export type HintProps = { keys: string; children: ReactNode };

function Hint({ keys, children }: HintProps) {
  return (
    <span className="flex items-center gap-1.5">
      <KbdRoot>
        <KbdContent>{keys}</KbdContent>
      </KbdRoot>
      {children}
    </span>
  );
}

export type CommandPaletteProps = {
  organizationId: string;
  canEditEvents: boolean;
  canReadOrders: boolean;
};

/** Jumps to events, orders, pages and actions. Past two letters, it asks the server. */
export function CommandPalette({
  organizationId,
  canEditEvents,
  canReadOrders,
}: CommandPaletteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isCollapsed, toggle } = useSidebar();
  const [isOpen, setIsOpen] = useState(false);
  const [events, setEvents] = useState<EventView[] | null>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ events: EventView[]; orders: OrderSummary[] } | null>(null);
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

  // Loaded on first open, so the palette adds nothing to a page that never uses it.
  useEffect(() => {
    if (!isOpen || events !== null) {
      return;
    }

    let isCurrent = true;

    eventsControllerList({ client: browserApi, path: { orgId: organizationId } })
      .then(({ data }) => {
        if (isCurrent) {
          setEvents(data?.items ?? []);
        }
      })
      .catch(() => {
        // Pages and actions still work, so this isn't worth interrupting anyone for.
        if (isCurrent) {
          setEvents([]);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [isOpen, events, organizationId]);

  // The first list only holds 25 events, so anything longer comes from a search.
  useEffect(() => {
    const q = query.trim();

    if (!isOpen || q.length < SEARCH_MIN_LENGTH) {
      return;
    }

    let isCurrent = true;
    const search = { q, page: 1, pageSize: SEARCH_LIMIT };
    const path = { orgId: organizationId };
    const timer = setTimeout(() => {
      void Promise.all([
        eventsControllerList({ client: browserApi, path, query: search }),
        canReadOrders
          ? ordersControllerListAll({ client: browserApi, path, query: search })
          : { data: undefined },
      ])
        .then(([eventResults, orderResults]) => {
          if (isCurrent) {
            setFound({
              events: eventResults.data?.items ?? [],
              orders: orderListSchema.parse(orderResults.data ?? EMPTY_ORDERS).items,
            });
          }
        })
        .catch(() => {
          // What's already listed still works, so this isn't worth interrupting anyone for.
        });
    }, SEARCH_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [isOpen, query, organizationId, canReadOrders]);

  const results = query.trim().length < SEARCH_MIN_LENGTH ? null : found;

  const currentEvent = useMemo(() => {
    const slug = eventFromPath(pathname)?.slug;

    return slug ? events?.find((event) => event.slug === slug) : undefined;
  }, [events, pathname]);

  const inThisEvent: CommandItem[] = currentEvent
    ? eventNavItems(currentEvent.slug, canEditEvents).map(({ href, label, icon }) => ({
        id: `${HERE_PREFIX}${href}`,
        label,
        keywords: currentEvent.name,
        icon,
      }))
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

  const pages: CommandItem[] = NAV_ITEMS.map(({ href, label, icon }) => ({
    id: href,
    label,
    icon,
  }));

  const actions: CommandItem[] = [
    ...(canEditEvents
      ? [{ id: NEW_EVENT_HREF, label: 'Create event', keywords: 'new add', icon: CirclePlus }]
      : []),
    {
      id: COLLAPSE_SIDEBAR,
      label: isCollapsed ? 'Expand sidebar' : 'Collapse sidebar',
      keywords: 'toggle hide show',
      detail: isMac ? '⌘B' : 'Ctrl B',
      icon: LayoutSideContentLeft,
    },
  ];

  function run(key: string | number) {
    const id = String(key);

    setIsOpen(false);
    setQuery('');

    if (id === COLLAPSE_SIDEBAR) {
      toggle();
    } else {
      router.push(id.replace(HERE_PREFIX, '') as Route);
    }
  }

  return (
    <>
      {/*
        A button dressed as HeroUI's search field, so it reads as a place to type. It opens out at
        `lg`, not `md`, because the breadcrumbs appear at `md` too and a 256px field left them
        nothing: on a tablet the event's name was cut to a letter. A tablet has no ⌘K either.
      */}
      <AriaButton
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        aria-label="Search"
        className="search-field__group w-10 shrink-0 cursor-(--cursor-interactive) justify-center gap-2 px-3 lg:w-64 lg:justify-start"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <Magnifier aria-hidden="true" className="size-4 shrink-0 text-field-placeholder" />
        <span className="hidden flex-1 text-left text-field-placeholder lg:inline">Search</span>
        <KbdRoot className="hidden lg:inline-flex">
          <KbdContent>{isMac ? '⌘K' : 'Ctrl K'}</KbdContent>
        </KbdRoot>
      </AriaButton>

      {/*
        A sheet from the top, not the bottom. The button that opens it is in the navbar, so the
        panel arrives from the edge it was asked for -- and a search field at the bottom of a
        phone is a search field under the software keyboard. Capped and centred rather than
        `isDetached`, for the reason given in `sheet.tsx`: detached is full width.

        No cross and no handle, as the modal before it had none: Escape closes it, which its own
        footer says, and so does the backdrop.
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
            <SheetDialog aria-label="Search">
              <Autocomplete filter={contains} inputValue={query} onInputChange={setQuery}>
                <div className="p-3 pb-1">
                  <SearchFieldRoot autoFocus aria-label="Search events, pages and actions">
                    <SearchFieldGroup>
                      <SearchFieldSearchIcon />
                      <SearchFieldInput placeholder="Search events, pages and actions" />
                      <SearchFieldClearButton />
                    </SearchFieldGroup>
                  </SearchFieldRoot>
                </div>
                <ListBox
                  aria-label="Results"
                  className="max-h-[min(24rem,50vh)] overflow-y-auto overscroll-contain p-2"
                  renderEmptyState={() => (
                    <Paragraph size="sm" className="p-6 text-center text-muted">
                      No results for &ldquo;{query}&rdquo;.
                    </Paragraph>
                  )}
                  selectionMode="none"
                  onAction={run}
                >
                  <CommandSection
                    title={currentEvent ? `In ${currentEvent.name}` : ''}
                    items={inThisEvent}
                  />
                  <CommandSection title="Orders" items={orderItems} />
                  <CommandSection title="Events" items={eventItems} />
                  <CommandSection title="Pages" items={pages} />
                  <CommandSection title="Actions" items={actions} />
                </ListBox>
                <footer className="flex items-center gap-4 border-t border-separator bg-default/40 px-4 py-2 text-xs text-muted">
                  <Hint keys="↑↓">Move</Hint>
                  <Hint keys="↵">Open</Hint>
                  <Hint keys="esc">Close</Hint>
                  {events === null && (
                    <span className="ml-auto flex items-center gap-1.5">
                      <Spinner size="sm" />
                      Loading events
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
