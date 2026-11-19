'use client';

import {
  Archive,
  ArrowRotateLeft,
  ArrowShapeTurnUpRight,
  ArrowUpRightFromSquare,
  CircleXmark,
  Clock,
  Copy,
  Eye,
  Rocket,
} from '@gravity-ui/icons';
import { Description, DropdownItem, DropdownSection, Label, toast } from '@heroui/react';
import type { EventAction } from '@mela/contracts';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type SVGProps,
} from 'react';

import { useProblem } from '../../lib/browser/use-problem';
import type { EventSubject } from '../../lib/event-subject';
import { RowMenu } from '../../shared/row-menu';
import { useSidebar } from '../../shared/shell/sidebar-state';

import { DuplicateEventDialog } from './duplicate-event-dialog';
import { EventActionDialog } from './event-action-dialog';
import { runEventAction } from './event-lifecycle';
import { PublishConfirm, PublishedSheet } from './publish-sheets';
import { SchedulePublishDialog } from './schedule-publish-dialog';

type MenuAction = Exclude<EventAction, 'PUBLISH'>;

/** What opens a dialog, rather than happening straight away. */
type AskedAction = EventAction | 'SCHEDULE' | 'DUPLICATE';

/** Everything the event's menus offer, by the item's id. */
export type EventMenuKey = AskedAction | 'SHARE' | 'PREVIEW' | 'VIEW_PAGE';

type State = { subject: EventSubject | null; asked: AskedAction | null; token: symbol | null };

let state: State = { subject: null, asked: null, token: null };
const listeners = new Set<() => void>();

function update(next: Partial<State>) {
  state = { ...state, ...next };

  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

const NOTHING: State = { subject: null, asked: null, token: null };

function useActionsState(): State {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => NOTHING,
  );
}

/** The event whose page this is, or null off an event's pages. */
export function useEventSubject(): EventSubject | null {
  return useActionsState().subject;
}

/** Opens one of the event's dialogs, from any of its menus. */
export function askEventAction(action: AskedAction): void {
  update({ asked: action });
}

export type RegisterEventSubjectProps = { subject: EventSubject };

/**
 * Rendered by an event's layout, so the shell knows which event the page is about. It hands
 * over the newest reading on every render, and takes it back only if no newer page has
 * registered since: two of an event's pages can overlap for a moment while one replaces the
 * other.
 */
export function RegisterEventSubject({ subject }: RegisterEventSubjectProps) {
  useEffect(() => {
    const token = Symbol(subject.event.slug);

    update({ subject, token });

    return () => {
      if (state.token === token) {
        update({ subject: null, asked: null, token: null });
      }
    };
  }, [subject]);

  return null;
}

/** Shares the event's page: the phone's own share sheet where there is one, else the clipboard. */
export function useShareEvent(): (subject: Pick<EventSubject, 'event' | 'publicUrl'>) => void {
  const t = useTranslations('eventActions');

  return ({ event, publicUrl }) => {
    if (typeof navigator.share === 'function' && navigator.maxTouchPoints > 0) {
      void navigator.share({ title: event.name, url: publicUrl }).catch(() => undefined);
      return;
    }

    void navigator.clipboard.writeText(publicUrl).then(
      () => toast.success(t('linkCopied')),
      () => toast.danger(t('copyFailed')),
    );
  };
}

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

type MenuItem = {
  id: EventMenuKey;
  label: string;
  icon: Icon;
  /** Why it can't be pressed yet, under its name. */
  hint?: string;
  isDisabled?: boolean;
  isDanger?: boolean;
};

const LIFECYCLE_ICONS: Record<MenuAction, Icon> = {
  UNPUBLISH: ArrowRotateLeft,
  ARCHIVE: Archive,
  CANCEL: CircleXmark,
};

const LIFECYCLE_ORDER: readonly MenuAction[] = ['UNPUBLISH', 'ARCHIVE', 'CANCEL'];

/**
 * Where the menu is: the sidebar's has every action, and the overview header's leaves out the
 * two its own buttons already are (Publish, and Share or Preview).
 */
export type EventMenuPlace = 'sidebar' | 'header';

type ActionWords = ReturnType<typeof useTranslations<'eventActions'>>;

type GroupArgs = { subject: EventSubject; inSidebar: boolean; t: ActionWords };

/** Looking at the event. The header's own button is Share once live and Preview on a draft. */
function lookItems({ subject: { event }, inSidebar, t }: GroupArgs): MenuItem[] {
  const preview: MenuItem = { id: 'PREVIEW', label: t('preview'), icon: Eye };

  if (event.status !== 'PUBLISHED') {
    return inSidebar && event.status === 'DRAFT' ? [preview] : [];
  }

  return [
    ...(inSidebar
      ? [{ id: 'SHARE' as const, label: t('share'), icon: ArrowShapeTurnUpRight }]
      : []),
    preview,
    { id: 'VIEW_PAGE', label: t('viewPage'), icon: ArrowUpRightFromSquare },
  ];
}

/** Publishing a draft, now or at a time. The header has Publish as its primary button. */
function publishItems({ subject, inSidebar, t }: GroupArgs): MenuItem[] {
  const { event, readiness, canEdit } = subject;

  if (!canEdit || !readiness.actions.includes('PUBLISH')) {
    return [];
  }

  const publish: MenuItem = {
    id: 'PUBLISH',
    label: event.publishAt ? t('publishNow') : t('publish'),
    icon: Rocket,
    isDisabled: !readiness.isReady,
    ...(!readiness.isReady && { hint: t('finishChecklist') }),
  };
  const schedule: MenuItem = {
    id: 'SCHEDULE',
    label: event.publishAt ? t('changePublishTime') : t('schedulePublish'),
    icon: Clock,
  };

  return [...(inSidebar ? [publish] : []), ...(readiness.isReady ? [schedule] : [])];
}

/** Moving it back to draft, archiving it, cancelling it: whichever the API allows now. */
function endItems({ subject: { readiness, canEdit }, t }: GroupArgs): MenuItem[] {
  return canEdit
    ? LIFECYCLE_ORDER.filter((action) => readiness.actions.includes(action)).map((action) => ({
        id: action,
        label: t(`menu.${action}`),
        icon: LIFECYCLE_ICONS[action],
        isDanger: action === 'CANCEL',
      }))
    : [];
}

/** The event's actions in the order its menus show them, in groups: look, publish, keep, end. */
export function useEventMenuGroups(
  subject: EventSubject | null,
  place: EventMenuPlace,
): MenuItem[][] {
  const t = useTranslations('eventActions');

  if (!subject) {
    return [];
  }

  const args = { subject, inSidebar: place === 'sidebar', t };
  const keep: MenuItem[] = subject.canEdit
    ? [{ id: 'DUPLICATE', label: t('duplicateEvent'), icon: Copy }]
    : [];

  return [lookItems(args), publishItems(args), keep, endItems(args)].filter(
    (group) => group.length > 0,
  );
}

/** Does what one of the menus asked: a page, a share, or one of the dialogs. */
export function useRunEventMenuKey(): (subject: EventSubject, key: EventMenuKey) => void {
  const router = useRouter();
  const share = useShareEvent();

  return (subject, key) => {
    if (key === 'SHARE') {
      share(subject);
    } else if (key === 'PREVIEW') {
      router.push(`/events/${subject.event.slug}/preview` as Route);
    } else if (key === 'VIEW_PAGE') {
      window.open(subject.publicUrl, '_blank', 'noopener,noreferrer');
    } else {
      askEventAction(key);
    }
  };
}

export type EventMenuItemsProps = { groups: MenuItem[][] };

/** The groups as menu sections, each a divider apart. */
export function eventMenuSections({ groups }: EventMenuItemsProps) {
  return groups.map((items) => (
    <DropdownSection key={items[0]?.id}>
      {items.map(({ id, label, icon: ItemIcon, hint, isDanger }) => (
        <DropdownItem key={id} id={id} textValue={label} variant={isDanger ? 'danger' : 'default'}>
          <ItemIcon aria-hidden />
          {hint ? (
            <span className="flex flex-col">
              <Label>{label}</Label>
              <Description>{hint}</Description>
            </span>
          ) : (
            <Label>{label}</Label>
          )}
        </DropdownItem>
      ))}
    </DropdownSection>
  ));
}

/**
 * The event's menu beside the sidebar's event select (decision 891): on every page of the event,
 * at every width, since a phone's sidebar is its menu sheet. Nothing off an event's pages.
 */
export function SidebarEventMenu() {
  const t = useTranslations('eventActions');
  const subject = useEventSubject();
  const run = useRunEventMenuKey();
  const { onNavigate } = useSidebar();
  const groups = useEventMenuGroups(subject, 'sidebar');

  if (!subject || groups.length === 0) {
    return null;
  }

  return (
    <RowMenu
      disabledKeys={groups.flat().flatMap(({ id, isDisabled }) => (isDisabled ? [id] : []))}
      label={t('eventMenu', { name: subject.event.name })}
      placement="bottom end"
      onAction={(key) => {
        // A phone's menu sheet gives way to the dialog, or to the page it opens.
        onNavigate?.();
        run(subject, key as EventMenuKey);
      }}
    >
      {eventMenuSections({ groups })}
    </RowMenu>
  );
}

/**
 * The event's dialogs, drawn once in the shell for whichever menu asked: publish, schedule,
 * duplicate, move back to draft, archive and cancel.
 */
export function EventActionsHost() {
  const router = useRouter();
  const t = useTranslations('eventActions');
  const sayProblem = useProblem();
  const { subject, asked } = useActionsState();
  const [isPublishing, setIsPublishing] = useState(false);
  const [published, setPublished] = useState<EventSubject | null>(null);

  const close = () => {
    update({ asked: null });
  };

  async function publish(current: EventSubject) {
    setIsPublishing(true);

    const failure = await runEventAction(current.organizationId, current.event, 'PUBLISH');

    setIsPublishing(false);
    close();

    if (failure) {
      toast.danger(sayProblem(failure));
      return;
    }

    setPublished(current);
    router.refresh();
  }

  return (
    <>
      {subject && asked === 'PUBLISH' && (
        <PublishConfirm
          event={subject.event}
          isPending={isPublishing}
          publicUrl={subject.publicUrl}
          onClose={close}
          onConfirm={() => {
            void publish(subject);
          }}
        />
      )}
      {published && (
        <PublishedSheet
          event={published.event}
          publicUrl={published.publicUrl}
          onClose={() => {
            setPublished(null);
          }}
        />
      )}
      {subject && asked === 'SCHEDULE' && (
        <SchedulePublishDialog
          event={subject.event}
          organizationId={subject.organizationId}
          onClose={close}
        />
      )}
      {subject && asked === 'DUPLICATE' && (
        <DuplicateEventDialog
          event={subject.event}
          organizationId={subject.organizationId}
          onClose={close}
        />
      )}
      {subject && (asked === 'UNPUBLISH' || asked === 'ARCHIVE' || asked === 'CANCEL') && (
        <EventActionDialog
          action={asked}
          event={subject.event}
          organizationId={subject.organizationId}
          onClose={close}
          onDone={() => {
            close();
            toast.success(t(`done.${asked}`));
            router.refresh();
          }}
        />
      )}
    </>
  );
}
