import type { DoorEvent, ScanResult } from '@mela/contracts';
import { roomOn, type Room, type ScanInput } from '@mela/door-core';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { CodeReader } from './code-reader';
import { DoorStats } from './door-stats';
import { DoorStatus } from './door-status';
import { GuestSearch } from './guest-search';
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

type StageProps = { flow: Flow; timeZone: string; canScan: boolean };

/** What fills the reader's place: "how many?", a verdict, or the camera. */
function Stage({ flow, timeZone, canScan }: StageProps) {
  const { shown, counting, isBusy } = flow;

  if (counting) {
    return (
      <HowMany
        admits={counting.admits}
        inside={counting.inside}
        onCancel={flow.cancelCount}
        onLetIn={counting.onCount}
      />
    );
  }

  if (shown) {
    const { answer, wasCounted } = shown;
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

  return (
    canScan && (
      <CodeReader
        isPaused={isBusy}
        onCode={(credential) => {
          flow.check({ credential });
        }}
      />
    )
  );
}

/**
 * The door for one event (doc 23's scanner; decisions 1005 and 1006): the camera reading
 * continuously, the verdict in its place until the next, a household's pass asked "how many?"
 * first and its late arrivals added after, guests found by name or code below and an order let in
 * together, and every door's count, all with or without signal.
 */
export function ScannerScreen(props: ScannerScreenProps) {
  const { event, door, gateId, onGate } = props;
  const flow = useScanFlow(props);
  const { state, status } = door;
  const canScan = state !== null && status !== 'removed';

  return (
    <Screen edges={BELOW_HEADER}>
      <ScrollView
        contentContainerClassName="gap-5 p-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <DoorStatus
          door={door}
          eventName={event.name}
          onDismissConflicts={() => {
            void door.dismissConflicts();
          }}
          timeZone={event.timezone}
        />
        {event.gates.length > 1 && (
          <View className="flex-row flex-wrap gap-2">
            {event.gates.map((gate) => (
              <Button
                key={gate.id}
                onPress={() => {
                  onGate(gate.id);
                }}
                size="sm"
                variant={gate.id === gateId ? 'primary' : 'secondary'}
              >
                {gate.name}
              </Button>
            ))}
          </View>
        )}
        <Stage canScan={canScan} flow={flow} timeZone={event.timezone} />
        {state && canScan && (
          <GuestSearch
            isBusy={flow.isBusy || flow.shown !== null}
            onLetIn={(ticketId) => {
              flow.check({ ticketId });
            }}
            onLetInAll={(ticketIds) => {
              void flow.send(ticketIds.map((ticketId) => ({ ticketId })));
            }}
            state={state}
            timeZone={event.timezone}
          />
        )}
        <DoorStats door={door} timeZone={event.timezone} />
      </ScrollView>
    </Screen>
  );
}
