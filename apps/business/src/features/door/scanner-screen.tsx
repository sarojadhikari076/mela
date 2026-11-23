import type { DoorEvent, ScanResult } from '@mela/contracts';
import { roomOn, type Room, type ScanInput } from '@mela/door-core';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { KeyboardFrame } from '@mela/native/ui/keyboard-frame';
import { SkeletonGroup } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';

import { CodeReader } from './code-reader';
import { DoorStats, StatsToggle } from './door-stats';
import { DoorClosed, DoorStatus } from './door-status';
import { GuestResults, GuestSearchField, isSearching } from './guest-search';
import { HowMany } from './how-many';
import type { DoorAnswer, DoorView } from './use-door';
import { VerdictCard } from './verdict-card';

export type ScannerScreenProps = {
  event: DoorEvent;
  door: DoorView;
  /** The gate this phone is at; null for an event with one way in. */
  gateId: string | null;
  onGate: (gateId: string) => void;
  /** Felt as well as seen: a verdict's haptic (decision 1005). */
  onVerdict: (answer: DoorAnswer) => void;
};

/** "How many?", for a pass nobody is in on yet or for a household's late arrivals. */
type Counting = { admits: number; inside: number; onCount: (people: number) => void };

/** A verdict on screen, and whether the door already asked how many came in on it. */
type Shown = { answer: DoorAnswer; wasCounted: boolean };

/** A scan from code or search to verdict: one at a time, a pass asked "how many?" first. */
function useScanFlow({ door, gateId, onVerdict }: ScannerScreenProps) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [counting, setCounting] = useState<Counting | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const show = (answer: DoorAnswer, wasCounted: boolean) => {
    setShown({ answer, wasCounted });
    onVerdict(answer);
  };

  /** One scan after another, the last one's verdict shown: a group from one order, or one. */
  const send = async (inputs: ScanInput[]) => {
    setIsBusy(true);
    setCounting(null);

    try {
      let last: DoorAnswer | null = null;

      for (const input of inputs) {
        last = await door.scan(input, gateId);
      }

      if (last) {
        show(
          last,
          inputs.some(({ people }) => people !== undefined),
        );
      }
    } finally {
      setIsBusy(false);
    }
  };

  /** Late arrivals of a household already in, added to its admission, online only (930). */
  const addMore = async (room: Room, people: number, result: ScanResult) => {
    setCounting(null);

    const problem = await door.addPeople(room.ticketId, room.scanId, people);

    show(
      problem === null
        ? {
            kind: 'result',
            isOffline: false,
            result: {
              ...result,
              outcome: 'ADMITTED',
              firstAdmission: null,
              admission: { scanId: room.scanId, people: room.inside + people },
            },
          }
        : { kind: 'problem', message: problem },
      true,
    );
  };

  return {
    shown,
    counting,
    isBusy,
    send,
    check: (input: ScanInput) => {
      if (isBusy || shown !== null) {
        return;
      }

      // A household's pass nobody has come in on yet asks "how many?" first (decision 930).
      const pass = door.passFor(input);

      if (pass?.inside === 0) {
        setCounting({
          admits: pass.ticket.admits,
          inside: 0,
          onCount: (people) => void send([{ ...input, people }]),
        });
      } else {
        void send([input]);
      }
    },
    letInMore: (room: Room, result: ScanResult) => {
      setShown(null);
      setCounting({
        admits: room.admits,
        inside: room.inside,
        onCount: (people) => void addMore(room, people, result),
      });
    },
    undo: async () => {
      const answer = shown?.answer;
      const ticketId = answer?.kind === 'result' ? answer.result.ticket?.id : undefined;

      if (ticketId !== undefined) {
        const problem = await door.undo(ticketId);

        setShown(
          problem === null
            ? null
            : { answer: { kind: 'problem', message: problem }, wasCounted: false },
        );
      }
    },
    next: () => {
      setShown(null);
    },
    cancelCount: () => {
      setCounting(null);
    },
  };
}

type Flow = ReturnType<typeof useScanFlow>;

/** What the door's screen is showing in the camera's place, if anything, in the order it wins. */
type Cover = 'count' | 'verdict' | 'results' | 'stats' | null;

type Showing = { query: string; isStatsOpen: boolean };

/** "How many?" and a verdict first, as a scan is under way; then a search typed; then the count. */
function coverOf(flow: Flow, { query, isStatsOpen }: Showing): Cover {
  if (flow.counting) {
    return 'count';
  }

  if (flow.shown) {
    return 'verdict';
  }

  if (isSearching(query)) {
    return 'results';
  }

  return isStatsOpen ? 'stats' : null;
}

type ShownProps = { flow: Flow; timeZone: string };

/** A verdict, with the late arrivals a household's pass still has room for. */
function Verdict({ flow, timeZone }: ShownProps) {
  if (!flow.shown) {
    return null;
  }

  const { answer, wasCounted } = flow.shown;
  const room =
    answer.kind === 'result' ? roomOn(answer.result, answer.isOffline, wasCounted) : null;

  return (
    <VerdictCard
      answer={answer}
      onLetInMore={
        room && answer.kind === 'result'
          ? () => {
              flow.letInMore(room, answer.result);
            }
          : undefined
      }
      onNext={flow.next}
      onUndo={() => {
        void flow.undo();
      }}
      timeZone={timeZone}
    />
  );
}

type CoverProps = ShownProps & { cover: Cover; door: DoorView; query: string };

/** What covers the camera: "how many?", a verdict, the guests found, or every door's count. */
function Covering({ cover, flow, door, query, timeZone }: CoverProps) {
  if (cover === 'count' && flow.counting) {
    return (
      <HowMany
        admits={flow.counting.admits}
        inside={flow.counting.inside}
        onCancel={flow.cancelCount}
        onLetIn={flow.counting.onCount}
      />
    );
  }

  if (cover === 'verdict') {
    return <Verdict flow={flow} timeZone={timeZone} />;
  }

  if (cover === 'results' && door.state) {
    return (
      <GuestResults
        isBusy={flow.isBusy || flow.shown !== null}
        onLetIn={(ticketId) => {
          flow.check({ ticketId });
        }}
        onLetInAll={(ticketIds) => {
          void flow.send(ticketIds.map((ticketId) => ({ ticketId })));
        }}
        query={query}
        state={door.state}
        timeZone={timeZone}
      />
    );
  }

  return cover === 'stats' && <DoorStats door={door} timeZone={timeZone} />;
}

/** The camera's place before the door has its list: the camera's shape, not a spinner. */
function Waiting() {
  return (
    <SkeletonGroup className="flex-1" isLoading>
      <SkeletonGroup.Item className="flex-1 rounded-3xl" />
    </SkeletonGroup>
  );
}

type StageProps = CoverProps & { canScan: boolean; eventName: string };

/**
 * The reader's place, the most of the screen: the camera, kept running under whatever covers it
 * so the next scan is instant, though paused and hidden from sight and screen readers meanwhile;
 * or why this phone can't scan the event, or the camera's shape while the list arrives.
 */
function Stage(props: StageProps) {
  const { cover, flow, door, canScan, eventName } = props;

  if (!canScan) {
    return door.status === 'loading' ? (
      <Waiting />
    ) : (
      <DoorClosed door={door} eventName={eventName} />
    );
  }

  return (
    <View className="flex-1">
      <View className={cover === null ? 'flex-1' : 'hidden'}>
        <CodeReader
          isPaused={flow.isBusy || cover !== null}
          onCode={(credential) => {
            flow.check({ credential });
          }}
        />
      </View>
      {cover !== null && <Covering {...props} />}
    </View>
  );
}

type GatesProps = Pick<ScannerScreenProps, 'event' | 'gateId' | 'onGate'>;

/** Which gate this phone is at, for an event with more than one way in. */
function Gates({ event, gateId, onGate }: GatesProps) {
  const t = useTranslations('door');

  if (event.gates.length < 2) {
    return null;
  }

  return (
    <Choice
      isOpenEnded
      label={t('gate')}
      onChange={onGate}
      options={event.gates.map((gate) => ({ value: gate.id, label: gate.name }))}
      value={gateId ?? ''}
    />
  );
}

/**
 * The door for one event (doc 23's scanner; decisions 1005 and 1006), one-handed: where it stands
 * small at the top, the camera reading continuously in most of the screen, the verdict filling its
 * place until the next, a household's pass asked "how many?" first and its late arrivals added
 * after, and a bar under the thumb to find a guest by name or code and to see every door's
 * count, all with or without signal.
 */
export function ScannerScreen(props: ScannerScreenProps) {
  const { event, door, gateId, onGate } = props;
  const flow = useScanFlow(props);
  const [query, setQuery] = useState('');
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const { state, status } = door;
  const canScan = state !== null && status !== 'removed';
  const cover = coverOf(flow, { query, isStatsOpen });
  // The verdict and "how many?" bring their own buttons, so the bar makes way for them.
  const hasBar = canScan && cover !== 'verdict' && cover !== 'count';

  return (
    <Screen edges={BELOW_HEADER}>
      <KeyboardFrame>
        <View className="flex-1 gap-3 px-5 pt-3">
          <DoorStatus
            door={door}
            onDismissConflicts={() => {
              void door.dismissConflicts();
            }}
            timeZone={event.timezone}
          />
          <Gates event={event} gateId={gateId} onGate={onGate} />
          <Stage
            canScan={canScan}
            cover={cover}
            door={door}
            eventName={event.name}
            flow={flow}
            query={query}
            timeZone={event.timezone}
          />
        </View>
        {hasBar ? (
          <View className="flex-row items-center gap-3 px-5 pb-2 pt-3">
            <View className="flex-1">
              <GuestSearchField onQuery={setQuery} query={query} />
            </View>
            <StatsToggle
              door={door}
              isOpen={isStatsOpen}
              onToggle={() => {
                setIsStatsOpen((open) => !open);
              }}
            />
          </View>
        ) : (
          <View className="h-2" />
        )}
      </KeyboardFrame>
    </Screen>
  );
}
