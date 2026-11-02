'use client';

import { CirclePlus, LayoutSideContentLeft, Magnifier, Ticket } from '@gravity-ui/icons';
import {
  Header,
  KbdContent,
  KbdRoot,
  Label,
  ListBox,
  ListBoxSection,
  ModalBackdrop,
  ModalContainer,
  ModalDialog,
  SearchFieldClearButton,
  SearchFieldGroup,
  SearchFieldInput,
  SearchFieldRoot,
  SearchFieldSearchIcon,
  Spinner,
  useFilter,
} from '@heroui/react';
import { eventsControllerList } from '@ticketpulse/api-client';
import type { EventView } from '@ticketpulse/contracts';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Autocomplete, Button as AriaButton } from 'react-aria-components';

import { browserApi } from '../../lib/browser-api';
import { eventNavItems, NAV_ITEMS, type NavIcon } from '../../lib/navigation';
import { useSidebar } from './sidebar-state';

const subscribeToNothing = () => () => undefined;

const EVENT_PATH = /^\/events\/([\da-f-]{36})/;
const COLLAPSE_SIDEBAR = 'action:sidebar';
const NEW_EVENT_HREF: Route = '/events/new';
/** An event's Overview also appears under Events, and ids must be unique in one list. */
const HERE_PREFIX = 'here:';

type CommandItem = {
  id: string;
  label: string;
  /** Extra text to match on, such as an event's city. */
  keywords?: string;
  detail?: string;
  icon: NavIcon;
};

function CommandSection({ title, items }: { title: string; items: CommandItem[] }) {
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

function Hint({ keys, children }: { keys: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <KbdRoot>
        <KbdContent>{keys}</KbdContent>
      </KbdRoot>
      {children}
    </span>
  );
}

/** Jumps to events, pages and actions. Orders and attendees join it once they exist. */
export function CommandPalette({
  organizationId,
  canEditEvents,
}: {
  organizationId: string;
  canEditEvents: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isCollapsed, toggle } = useSidebar();
  const [isOpen, setIsOpen] = useState(false);
  const [events, setEvents] = useState<EventView[] | null>(null);
  const [query, setQuery] = useState('');
  const { contains } = useFilter({ sensitivity: 'base' });
  // The server can't know the platform, so it renders the Mac label and the browser corrects it.
  const isMac = useSyncExternalStore(
    subscribeToNothing,
    () => /Mac/.test(navigator.platform),
    () => true,
  );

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

  const currentEvent = useMemo(() => {
    const id = EVENT_PATH.exec(pathname)?.[1];

    return id ? events?.find((event) => event.id === id) : undefined;
  }, [events, pathname]);

  const inThisEvent: CommandItem[] = currentEvent
    ? eventNavItems(currentEvent.id, canEditEvents).map(({ href, label, icon }) => ({
        id: `${HERE_PREFIX}${href}`,
        label,
        keywords: currentEvent.name,
        icon,
      }))
    : [];

  const eventItems: CommandItem[] = (events ?? []).map(({ id, name, city, venueName }) => ({
    id: `/events/${id}`,
    label: name,
    keywords: `${city} ${venueName}`,
    detail: city,
    icon: Ticket,
  }));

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
      {/* A button dressed as HeroUI's search field, so it reads as a place to type. */}
      <AriaButton
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        aria-label="Search"
        className="search-field__group w-10 cursor-(--cursor-interactive) justify-center gap-2 px-3 md:w-64 md:justify-start"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <Magnifier aria-hidden="true" className="size-4 shrink-0 text-field-placeholder" />
        <span className="hidden flex-1 text-left text-field-placeholder md:inline">Search</span>
        <KbdRoot className="hidden md:inline-flex">
          <KbdContent>{isMac ? '⌘K' : 'Ctrl K'}</KbdContent>
        </KbdRoot>
      </AriaButton>

      <ModalBackdrop
        isOpen={isOpen}
        onOpenChange={(open) => {
          setIsOpen(open);

          if (!open) {
            setQuery('');
          }
        }}
      >
        <ModalContainer className="pt-[15vh]" placement="top" size="lg">
          <ModalDialog aria-label="Search" className="gap-0 overflow-hidden p-0">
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
                  <p className="p-6 text-center text-sm text-muted">
                    No results for &ldquo;{query}&rdquo;.
                  </p>
                )}
                selectionMode="none"
                onAction={run}
              >
                <CommandSection
                  title={currentEvent ? `In ${currentEvent.name}` : ''}
                  items={inThisEvent}
                />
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
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </>
  );
}
