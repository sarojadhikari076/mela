'use client';

import { Spinner } from '@heroui/react';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { unsentScans, useSession, type ScannableEvent } from '../lib/use-session';

import { EventList } from './event-list';
import { GatePicker } from './gate-picker';
import { ScannerScreen } from './scanner-screen';
import { SignInScreen } from './sign-in-screen';
import { SignOutDialog } from './sign-out-dialog';

const PLACE_KEY = 'mela-door-place';

/** Where this phone was scanning, so a reload or a crash goes straight back there. */
type Place = { eventId: string; gateId: string | null };

function savedPlace(): Place | null {
  try {
    return JSON.parse(localStorage.getItem(PLACE_KEY) ?? 'null') as Place | null;
  } catch {
    return null;
  }
}

function savePlace(place: Place | null): void {
  try {
    if (place) {
      localStorage.setItem(PLACE_KEY, JSON.stringify(place));
    } else {
      localStorage.removeItem(PLACE_KEY);
    }
  } catch {
    // Without storage, a reload asks again. Nothing else depends on it.
  }
}

/** Sign in, choose an event and a gate, then scan. */
export function DoorApp() {
  const t = useTranslations('events');
  const { session, events, eventsProblem, signIn, signOut, expire } = useSession();
  // Read once. The server has no storage and renders the spinner, so the two never differ.
  const [place, setPlace] = useState<Place | null>(savedPlace);
  const [unsent, setUnsent] = useState<number | null>(null);

  function choose(next: Place | null) {
    savePlace(next);
    setPlace(next);
  }

  if (session.kind === 'loading') {
    return (
      <main className="flex flex-1 items-center justify-center" id="main">
        <Spinner aria-label={t('starting')} size="lg" />
      </main>
    );
  }

  if (session.kind === 'signed-out') {
    return <SignInScreen reason={session.reason} onSignIn={signIn} />;
  }

  const event: ScannableEvent | undefined = events?.find(({ id }) => id === place?.eventId);
  const askToSignOut = () => void unsentScans().then(setUnsent);
  const dialog = unsent !== null && (
    <SignOutDialog
      unsent={unsent}
      onClose={() => {
        setUnsent(null);
      }}
      onConfirm={() => {
        setUnsent(null);
        choose(null);
        void signOut();
      }}
    />
  );

  if (!event || !place) {
    return (
      <>
        <EventList
          events={events}
          problem={eventsProblem}
          user={session.user}
          onChoose={(chosen) => {
            choose({
              eventId: chosen.id,
              gateId: chosen.gates.length === 1 ? (chosen.gates[0]?.id ?? null) : null,
            });
          }}
          onSignOut={askToSignOut}
        />
        {dialog}
      </>
    );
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
      actorName={session.user.name}
      event={event}
      gateId={event.gates.length > 0 ? place.gateId : null}
      onBack={() => {
        choose(null);
      }}
      onSessionEnded={() => void expire()}
    />
  );
}
