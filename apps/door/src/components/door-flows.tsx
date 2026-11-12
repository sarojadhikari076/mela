'use client';

import { useState, type ReactNode } from 'react';

import type { SellableEvent } from '../lib/use-box-office';
import type { ScannableEvent } from '../lib/use-session';

import { SellEventList } from './box-office/sell-event-list';
import { SellScreen } from './box-office/sell-screen';
import { GatePicker } from './gate-picker';
import { ScannerScreen } from './scanner-screen';

/** Where this phone was scanning, so a reload or a crash goes straight back there. */
export type Place = { eventId: string; gateId: string | null };

export type SellFlowProps = {
  events: SellableEvent[] | null;
  problem: 'noSignal' | null;
  userId: string;
  onSold: () => void;
  /** The home screen, showing what it is given in place of the events to scan. */
  home: (sellList: ReactNode) => ReactNode;
};

/** Choose an event, then sell at it (decision 457). */
export function SellFlow({ events, problem, userId, onSold, home }: SellFlowProps) {
  const [sellingAt, setSellingAt] = useState<string | null>(null);
  const event = events?.find(({ id }) => id === sellingAt);

  if (event) {
    return (
      <SellScreen
        key={event.id}
        event={event}
        userId={userId}
        onBack={() => {
          setSellingAt(null);
        }}
        onSold={onSold}
      />
    );
  }

  return home(
    <SellEventList
      events={events}
      problem={problem}
      onChoose={({ id }) => {
        setSellingAt(id);
      }}
    />,
  );
}

export type ScanFlowProps = {
  event: ScannableEvent | undefined;
  place: Place | null;
  actorName: string;
  choose: (place: Place | null) => void;
  onSessionEnded: () => void;
  home: ReactNode;
};

/** Choose an event and a gate, then scan. */
export function ScanFlow({ event, place, actorName, choose, onSessionEnded, home }: ScanFlowProps) {
  if (!event || !place) {
    return home;
  }

  if (event.gates.length > 0 && !event.gates.some(({ id }) => id === place.gateId)) {
    return (
      <GatePicker
        event={event}
        onBack={() => {
          choose(null);
        }}
        onChoose={(gateId) => {
          choose({ eventId: event.id, gateId });
        }}
      />
    );
  }

  return (
    <ScannerScreen
      key={`${event.id}:${place.gateId ?? ''}`}
      actorName={actorName}
      event={event}
      gateId={event.gates.length > 0 ? place.gateId : null}
      onBack={() => {
        choose(null);
      }}
      onSessionEnded={onSessionEnded}
    />
  );
}
