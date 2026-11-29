'use client';

import { Spinner } from '@heroui/react';
import { useState, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { useBoxOffice } from '../lib/use-box-office';
import { unsentScans, useSession } from '../lib/use-session';

import { ScanFlow, SellFlow, type Place } from './door-flows';
import { EventList } from './event-list';
import type { DoorMode } from './mode-switch';
import { SignInScreen } from './sign-in-screen';
import { SignOutDialog } from './sign-out-dialog';

const PLACE_KEY = 'mela-door-place';
const MODE_KEY = 'mela-door-mode';

function savedMode(): DoorMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'sell' ? 'sell' : 'scan';
  } catch {
    return 'scan';
  }
}

function saveMode(mode: DoorMode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Without storage, a reload starts on scanning. Nothing else depends on it.
  }
}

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

/** Sign in, then scan or sell (decision 457). */
export function DoorApp() {
  const t = useTranslations('events');
  const { session, events, eventsProblem, sendCode, signIn, signOut, expire } = useSession();
  const boxOffice = useBoxOffice(session.kind === 'signed-in');
  const [mode, setMode] = useState<DoorMode>(savedMode);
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
    return <SignInScreen onSendCode={sendCode} onSignIn={signIn} reason={session.reason} />;
  }

  const canScan = (events?.length ?? 0) > 0;
  const canSell = (boxOffice.events?.length ?? 0) > 0;
  // A Seller can't scan, so selling is all they see; anyone who can do both chooses.
  const isSelling = canSell && (mode === 'sell' || events?.length === 0);
  const home = (sellList?: ReactNode) => (
    <>
      <EventList
        events={events}
        problem={eventsProblem}
        sellList={sellList}
        modes={
          canSell && canScan
            ? {
                mode: isSelling ? 'sell' : 'scan',
                onChange: (next) => {
                  saveMode(next);
                  setMode(next);
                },
              }
            : undefined
        }
        user={session.user}
        onChoose={(chosen) => {
          choose({
            eventId: chosen.id,
            gateId: chosen.gates.length === 1 ? (chosen.gates[0]?.id ?? null) : null,
          });
        }}
        onSignOut={() => void unsentScans().then(setUnsent)}
      />
      {unsent !== null && (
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
      )}
    </>
  );

  return isSelling ? (
    <SellFlow
      events={boxOffice.events}
      home={home}
      problem={boxOffice.problem}
      userId={session.user.id}
      onSold={boxOffice.reload}
    />
  ) : (
    <ScanFlow
      actorName={session.user.name}
      choose={choose}
      event={events?.find(({ id }) => id === place?.eventId)}
      home={home()}
      place={place}
      onSessionEnded={() => void expire()}
    />
  );
}
