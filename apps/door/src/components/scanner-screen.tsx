'use client';

import { ArrowLeft, ChartColumn, CloudSlash, Magnifier, QrCode } from '@gravity-ui/icons';
import { Button, Chip, Heading, Paragraph, Tabs } from '@heroui/react';
import type { ScanResult } from '@mela/contracts';
import { formatTime } from '@mela/i18n';
import { IconButton } from '@mela/ui';
import { useCallback, useRef, useState } from 'react';

import { arrivals } from '../lib/door-state';
import { useDoorEvent, type ScanAnswer, type ScanInput } from '../lib/use-door-event';
import type { ScannableEvent } from '../lib/use-session';

import { CameraReader } from './camera-reader';
import { GuestSearch } from './guest-search';
import { signalScan } from './scan-feedback';
import { isAdmitted, ScanResultScreen } from './scan-result';
import { StatsPanel } from './stats-panel';

/** Long enough to read, and short enough not to hold up a queue. A refusal waits for a tap. */
const ADMITTED_SHOWS_MS = 1500;
/** So a code still in view after a result isn't scanned again straight away. */
const SAME_CODE_MS = 4000;

type Tab = 'scan' | 'search' | 'stats';

const TABS = [
  { id: 'scan', label: 'Scan', icon: QrCode },
  { id: 'search', label: 'Search', icon: Magnifier },
  { id: 'stats', label: 'Stats', icon: ChartColumn },
] as const;

type Shown = { result: ScanResult; isOffline: boolean };

export type ScannerScreenProps = {
  event: ScannableEvent;
  gateId: string | null;
  actorName: string;
  onBack: () => void;
  onSessionEnded: () => void;
};

export function ScannerScreen({
  event,
  gateId,
  actorName,
  onBack,
  onSessionEnded,
}: ScannerScreenProps) {
  const door = useDoorEvent({
    organizationId: event.organizationId,
    eventId: event.id,
    actorName,
    onSessionEnded,
  });
  const [tab, setTab] = useState<Tab>('scan');
  const [shown, setShown] = useState<Shown | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const lastCode = useRef({ code: '', at: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gateName = event.gates.find(({ id }) => id === gateId)?.name ?? null;
  const { state, status, isOnline } = door;

  const dismiss = useCallback(() => {
    clearTimeout(timer.current);
    setShown(null);
  }, []);

  const answer = useCallback((reply: ScanAnswer) => {
    if (reply.kind === 'problem') {
      setProblem(reply.message);
      signalScan(false);
      return;
    }

    setProblem(null);
    signalScan(isAdmitted(reply.result));
    setShown(reply);
    clearTimeout(timer.current);

    if (isAdmitted(reply.result)) {
      timer.current = setTimeout(() => {
        setShown(null);
      }, ADMITTED_SHOWS_MS);
    }
  }, []);

  async function check(input: ScanInput) {
    setIsChecking(true);

    // A scan that throws, such as storage refusing a write, must not leave the camera paused and
    // every button disabled with a queue at the gate.
    try {
      answer(await door.scan(input, gateId));
    } catch {
      answer({ kind: 'problem', message: 'That scan didn’t work. Try it again.' });
    } finally {
      setIsChecking(false);
    }
  }

  function read(credential: string) {
    const now = Date.now();

    if (lastCode.current.code === credential && now - lastCode.current.at < SAME_CODE_MS) {
      return;
    }

    lastCode.current = { code: credential, at: now };
    void check({ credential });
  }

  if (status === 'removed') {
    return (
      <main
        className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center"
        id="main"
      >
        <Paragraph className="text-lg">
          You’ve been taken off {event.name}, so its tickets have been removed from this phone.
        </Paragraph>
        <Button variant="secondary" onPress={onBack}>
          Choose another event
        </Button>
      </main>
    );
  }

  const counts = state && arrivals(state);
  const needsSignal =
    status === 'unavailable' && !state ? (
      <Paragraph className="flex flex-1 items-center justify-center p-6 text-center text-lg">
        This phone needs signal once, to fetch the tickets for {event.name}. After that it can scan
        without it.
      </Paragraph>
    ) : null;
  const gettingList = (
    <Paragraph className="flex flex-1 items-center justify-center p-6">
      Getting the guest list…
    </Paragraph>
  );

  return (
    <>
      {/*
        Everything behind the full-screen answer goes inert while it is up, or the tab bar and the
        camera below it stay in the tab order and in a screen reader’s way (WCAG 2.4.3).
        `scan-result.tsx` takes the focus and hands it back on the way out.
      */}
      <main className="flex h-dvh flex-col" id="main" inert={shown !== null}>
        <header className="flex items-center gap-2 p-3">
          <IconButton
            icon={ArrowLeft}
            iconClassName="size-6"
            label="Choose another event"
            size="lg"
            variant="ghost"
            onPress={onBack}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <Heading level={1} className="truncate font-semibold">
              {event.name}
            </Heading>
            {gateName && (
              <Paragraph size="sm" className="truncate text-muted">
                {gateName}
              </Paragraph>
            )}
          </div>
          {counts && (
            <Paragraph size="sm" className="shrink-0 tabular-nums">
              <span className="sr-only">Let in so far: </span>
              {Math.max(door.serverStats?.admitted ?? 0, counts.admitted).toLocaleString(
                'en-GB',
              )}{' '}
              of {counts.total.toLocaleString('en-GB')}
            </Paragraph>
          )}
        </header>

        <Paragraph
          className={`flex items-center justify-center gap-2 px-3 py-1.5 text-center text-sm ${
            isOnline ? 'bg-surface text-muted' : 'bg-warning text-warning-foreground'
          }`}
          role="status"
        >
          {!isOnline && <CloudSlash aria-hidden />}
          {isOnline
            ? door.lastSyncAt
              ? `Online. Up to date at ${formatTime(door.lastSyncAt, { timeZone: event.timezone })}`
              : 'Online'
            : `No signal. Checking tickets on this phone${
                state && state.queue.length > 0 ? `, ${String(state.queue.length)} to send` : ''
              }.`}
        </Paragraph>

        {problem && (
          <Paragraph
            className="bg-danger p-3 text-center font-medium text-danger-foreground"
            role="alert"
          >
            {problem}
          </Paragraph>
        )}

        <Tabs
          className="flex min-h-0 flex-1 flex-col gap-0"
          selectedKey={tab}
          onSelectionChange={(key) => {
            const chosen = TABS.find(({ id }) => id === key);

            if (chosen) {
              setTab(chosen.id);
            }
          }}
        >
          <Tabs.Panel className="flex min-h-0 flex-1 flex-col" id="scan">
            {needsSignal ?? <CameraReader isPaused={shown !== null || isChecking} onCode={read} />}
          </Tabs.Panel>
          <Tabs.Panel className="flex min-h-0 flex-1 flex-col" id="search">
            {needsSignal ??
              (state ? (
                <GuestSearch
                  isBusy={isChecking}
                  state={state}
                  timeZone={event.timezone}
                  onAdmit={(ticketId) => void check({ ticketId })}
                  onUndo={(ticketId) =>
                    void door.undo(ticketId).then((failure) => {
                      setProblem(failure);
                    })
                  }
                />
              ) : (
                gettingList
              ))}
          </Tabs.Panel>
          <Tabs.Panel className="flex min-h-0 flex-1 flex-col" id="stats">
            {needsSignal ??
              (state ? (
                <StatsPanel
                  lastSyncAt={door.lastSyncAt}
                  serverStats={door.serverStats}
                  state={state}
                  timeZone={event.timezone}
                  onDismissConflicts={() => void door.dismissConflicts()}
                />
              ) : (
                gettingList
              ))}
          </Tabs.Panel>

          {/* At the bottom, where a thumb reaches them, and big enough for gloves. */}
          <Tabs.ListContainer className="pb-[env(safe-area-inset-bottom)]">
            <Tabs.List aria-label="Scanner" className="w-full">
              {TABS.map(({ id, label, icon: Icon }) => (
                <Tabs.Tab key={id} className="h-16 flex-1 gap-2 text-lg font-semibold" id={id}>
                  <Icon aria-hidden />
                  {label}
                  {id === 'stats' && state && state.conflicts.length > 0 && (
                    <Chip color="warning" size="sm">
                      {state.conflicts.length}
                    </Chip>
                  )}
                  <Tabs.Indicator />
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>
      </main>

      {shown && (
        <ScanResultScreen
          isOffline={shown.isOffline}
          result={shown.result}
          timeZone={event.timezone}
          onDone={dismiss}
        />
      )}
    </>
  );
}
