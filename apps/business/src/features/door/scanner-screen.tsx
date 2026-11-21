import type { DoorEvent } from '@mela/contracts';
import type { KnownPass, ScanInput } from '@mela/door-core';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { CodeReader } from './code-reader';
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

type Counting = { input: ScanInput; pass: KnownPass };

/** A scan from code or search to verdict: one at a time, a pass asked "how many?" first. */
function useScanFlow({ door, gateId, onVerdict }: ScannerScreenProps) {
  const [answer, setAnswer] = useState<DoorAnswer | null>(null);
  const [counting, setCounting] = useState<Counting | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const send = async (input: ScanInput) => {
    setIsBusy(true);
    setCounting(null);

    try {
      const verdict = await door.scan(input, gateId);

      setAnswer(verdict);
      onVerdict(verdict);
    } finally {
      setIsBusy(false);
    }
  };

  return {
    answer,
    counting,
    isBusy,
    send,
    check: (input: ScanInput) => {
      if (isBusy || answer !== null) {
        return;
      }

      // A household's pass nobody has come in on yet asks "how many?" first (decision 930).
      const pass = door.passFor(input);

      if (pass?.inside === 0) {
        setCounting({ input, pass });
      } else {
        void send(input);
      }
    },
    undo: async () => {
      const ticketId = answer?.kind === 'result' ? answer.result.ticket?.id : undefined;

      if (ticketId !== undefined) {
        const problem = await door.undo(ticketId);

        setAnswer(problem === null ? null : { kind: 'problem', message: problem });
      }
    },
    next: () => {
      setAnswer(null);
    },
    cancelCount: () => {
      setCounting(null);
    },
  };
}

/**
 * The door for one event (doc 23's scanner; decision 1005): the camera reading continuously, the
 * verdict in its place until the next, a household's pass asked "how many?" first, and guests
 * found by name or code below, all with or without signal.
 */
export function ScannerScreen(props: ScannerScreenProps) {
  const { event, door, gateId, onGate } = props;
  const flow = useScanFlow(props);
  const { answer, counting, isBusy } = flow;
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
        {counting ? (
          <HowMany
            onCancel={flow.cancelCount}
            onLetIn={(people) => {
              void flow.send({ ...counting.input, people });
            }}
            pass={counting.pass}
          />
        ) : answer ? (
          <VerdictCard
            answer={answer}
            onNext={flow.next}
            onUndo={() => {
              void flow.undo();
            }}
            timeZone={event.timezone}
          />
        ) : (
          canScan && (
            <CodeReader
              isPaused={isBusy}
              onCode={(credential) => {
                flow.check({ credential });
              }}
            />
          )
        )}
        {state && canScan && (
          <GuestSearch
            isBusy={isBusy || answer !== null}
            onLetIn={(ticketId) => {
              flow.check({ ticketId });
            }}
            state={state}
            timeZone={event.timezone}
          />
        )}
      </ScrollView>
    </Screen>
  );
}
