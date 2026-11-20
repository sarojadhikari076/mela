'use client';

import { ChartColumn, Magnifier, QrCode } from '@gravity-ui/icons';
import { Button, Chip, Paragraph, Tabs } from '@heroui/react';
import type { ScanResult } from '@mela/contracts';
import { useCallback, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { arrivals } from '../lib/door-state';
import { useDoorEvent, type ScanAnswer, type ScanInput } from '../lib/use-door-event';
import type { ScannableEvent } from '../lib/use-session';

import { CameraReader } from './camera-reader';
import { GuestSearch } from './guest-search';
import { HowManySheet, roomOn, type Room } from './how-many-sheet';
import { signalScan } from './scan-feedback';
import { isAdmitted, ScanResultScreen } from './scan-result';
import { ScannerHeader } from './scanner-header';
import { StatsPanel } from './stats-panel';

/** Long enough to read, and short enough not to hold up a queue. A refusal waits for a tap. */
const ADMITTED_SHOWS_MS = 1500;
/** So a code still in view after a result isn't scanned again straight away. */
const SAME_CODE_MS = 4000;

type Tab = 'scan' | 'search' | 'stats';

const TABS = [
  { id: 'scan', icon: QrCode },
  { id: 'search', icon: Magnifier },
  { id: 'stats', icon: ChartColumn },
] as const;

/** `wasCounted` when the door asked "how many?" first, so it doesn't offer to add more. */
type Shown = { result: ScanResult; isOffline: boolean; wasCounted: boolean };

/** The "how many?" question for a household's pass, and what to do with the answer. */
type Counting = {
  name: string;
  admits: number;
  inside: number;
  onCount: (people: number) => Promise<void>;
};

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
  const t = useTranslations('scanner');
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
  const [counting, setCounting] = useState<Counting | null>(null);
  const lastCode = useRef({ code: '', at: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gateName = event.gates.find(({ id }) => id === gateId)?.name ?? null;
  const { state, status, isOnline } = door;

  const dismiss = useCallback(() => {
    clearTimeout(timer.current);
    setShown(null);
  }, []);

  function answer(reply: ScanAnswer, wasCounted = false) {
    if (reply.kind === 'problem') {
      setProblem(reply.message);
      signalScan(false);
      return;
    }

    setProblem(null);
    signalScan(isAdmitted(reply.result));
    setShown({ ...reply, wasCounted });
    clearTimeout(timer.current);

    // A pass let in with room left waits for a tap: the door may have more to add.
    if (isAdmitted(reply.result) && !roomOn(reply.result, reply.isOffline, wasCounted)) {
      timer.current = setTimeout(() => {
        setShown(null);
      }, ADMITTED_SHOWS_MS);
    }
  }

  async function check(input: ScanInput) {
    setIsChecking(true);

    // A scan that throws, such as storage refusing a write, must not leave the camera paused and
    // every button disabled with a queue at the gate.
    try {
      // A household's pass nobody has come in on yet asks "how many?" first (decision 930).
      const pass = input.people === undefined ? await door.passFor(input) : null;

      if (pass?.inside === 0) {
        setCounting({
          name: pass.ticket.holderName,
          admits: pass.ticket.admits,
          inside: 0,
          onCount: (people) => check({ ...input, people }),
        });
        return;
      }

      answer(await door.scan(input, gateId), input.people !== undefined);
    } catch {
      answer({ kind: 'problem', message: t('failed') });
    } finally {
      setIsChecking(false);
    }
  }

  /** Late arrivals of a household already in, added to its admission, online only. */
  async function addMore(room: Room, people: number, result: ScanResult) {
    const failure = await door.addPeople(room.ticketId, room.scanId, people);

    if (failure) {
      answer({ kind: 'problem', message: failure });
      return;
    }

    answer(
      {
        kind: 'result',
        isOffline: false,
        result: {
          ...result,
          outcome: 'ADMITTED',
          firstAdmission: null,
          admission: { scanId: room.scanId, people: room.inside + people },
        },
      },
      true,
    );
  }

  /** The result screen's "Let more in": it gives way to the question, which brings the answer. */
  function askForMore({ result }: Shown, room: Room) {
    dismiss();
    setCounting({
      name: room.name,
      admits: room.admits,
      inside: room.inside,
      onCount: (people) => addMore(room, people, result),
    });
  }

  /** A group from one order, one after another, as if each had been scanned. */
  async function admit(ticketIds: string[]) {
    for (const ticketId of ticketIds) {
      await check({ ticketId });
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
        <Paragraph className="text-lg">{t('removed', { event: event.name })}</Paragraph>
        <Button variant="secondary" onPress={onBack}>
          {t('chooseAnother')}
        </Button>
      </main>
    );
  }

  const counts = state && arrivals(state);
  const room = shown && roomOn(shown.result, shown.isOffline, shown.wasCounted);
  const needsSignal =
    status === 'unavailable' && !state ? (
      <Paragraph className="flex flex-1 items-center justify-center p-6 text-center text-lg">
        {t('needsSignal', { event: event.name })}
      </Paragraph>
    ) : null;
  const gettingList = (
    <Paragraph className="flex flex-1 items-center justify-center p-6">
      {t('gettingList')}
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
        <ScannerHeader
          counts={
            counts && {
              admitted: Math.max(door.serverStats?.arrived ?? 0, counts.admitted),
              total: counts.total,
            }
          }
          eventName={event.name}
          gateName={gateName}
          isOnline={isOnline}
          lastSyncAt={door.lastSyncAt}
          queued={state?.queue.length ?? 0}
          timeZone={event.timezone}
          onBack={onBack}
        />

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
          {/*
            At the bottom, where a thumb reaches them, and big enough for gloves. First in the
            markup, as React Aria needs the tabs before their panels, and drawn last by `order`.
          */}
          <Tabs.ListContainer className="order-last pb-[env(safe-area-inset-bottom)]">
            <Tabs.List aria-label={t('tabsLabel')} className="w-full">
              {TABS.map(({ id, icon: Icon }) => (
                <Tabs.Tab key={id} className="h-16 flex-1 gap-2 text-lg font-semibold" id={id}>
                  <Icon aria-hidden />
                  {t(id)}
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
          <Tabs.Panel className="flex min-h-0 flex-1 flex-col" id="scan">
            {needsSignal ?? (
              <CameraReader
                isPaused={shown !== null || isChecking || counting !== null}
                onCode={read}
              />
            )}
          </Tabs.Panel>
          <Tabs.Panel className="flex min-h-0 flex-1 flex-col" id="search">
            {needsSignal ??
              (state ? (
                <GuestSearch
                  isBusy={isChecking}
                  state={state}
                  timeZone={event.timezone}
                  onAdmit={(ticketIds) => void admit(ticketIds)}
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
        </Tabs>
      </main>

      {shown && (
        <ScanResultScreen
          isOffline={shown.isOffline}
          result={shown.result}
          room={room}
          timeZone={event.timezone}
          onAddPeople={() => {
            if (room) {
              askForMore(shown, room);
            }
          }}
          onDone={dismiss}
        />
      )}

      {counting && (
        <HowManySheet
          admits={counting.admits}
          inside={counting.inside}
          name={counting.name}
          onClose={() => {
            setCounting(null);
          }}
          onConfirm={(people) => {
            setCounting(null);
            void counting.onCount(people);
          }}
        />
      )}
    </>
  );
}
