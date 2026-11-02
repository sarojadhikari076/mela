'use client';

import { ArrowLeft, Magnifier, QrCode } from '@gravity-ui/icons';
import { attempt, checkinControllerScan, checkinControllerStats } from '@ticketpulse/api-client';
import {
  checkinStatsSchema,
  scanResultSchema,
  type CheckinStats,
  type ScanResult,
} from '@ticketpulse/contracts';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { CameraReader } from './camera-reader';
import { GuestSearch } from './guest-search';
import { signalScan } from './scan-feedback';
import { isAdmitted, ScanResultScreen } from './scan-result';

/** Long enough to read, and short enough not to hold up a queue. A refusal waits for a tap. */
const ADMITTED_SHOWS_MS = 1500;
/** So a code still in view after a result isn't scanned again straight away. */
const SAME_CODE_MS = 4000;
const STATS_MS = 15_000;
const UNREACHABLE = 'No signal. This ticket hasn’t been checked, so try it again.';

type Tab = 'scan' | 'search';

const TABS = [
  { id: 'scan', label: 'Scan', icon: QrCode },
  { id: 'search', label: 'Search', icon: Magnifier },
] as const;

export function ScannerApp({
  organizationId,
  eventId,
  eventName,
  timeZone,
}: {
  organizationId: string;
  eventId: string;
  eventName: string;
  timeZone: string;
}) {
  const [tab, setTab] = useState<Tab>('scan');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [stats, setStats] = useState<CheckinStats | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const lastCode = useRef({ code: '', at: 0 });

  const refreshStats = useCallback(async () => {
    const { data } = await checkinControllerStats({
      client: browserApi,
      path: { orgId: organizationId, eventId },
    }).catch(() => ({ data: undefined }));

    if (data) {
      setStats(checkinStatsSchema.parse(data));
    }
  }, [organizationId, eventId]);

  useEffect(() => {
    const first = setTimeout(() => void refreshStats(), 0);
    const timer = setInterval(() => void refreshStats(), STATS_MS);

    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refreshStats]);

  const show = useCallback(
    (scanned: ScanResult) => {
      signalScan(isAdmitted(scanned));
      setResult(scanned);
      void refreshStats();
    },
    [refreshStats],
  );

  useEffect(() => {
    if (!result || !isAdmitted(result)) {
      return;
    }

    const timer = setTimeout(() => {
      setResult(null);
    }, ADMITTED_SHOWS_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [result]);

  async function scan(credential: string) {
    const now = Date.now();

    if (lastCode.current.code === credential && now - lastCode.current.at < SAME_CODE_MS) {
      return;
    }

    lastCode.current = { code: credential, at: now };
    setIsChecking(true);
    setProblem(null);

    const outcome = await attempt(
      () =>
        checkinControllerScan({
          client: browserApi,
          path: { orgId: organizationId, eventId },
          body: { credential },
        }),
      UNREACHABLE,
    );

    setIsChecking(false);

    if (outcome.ok) {
      show(scanResultSchema.parse(outcome.data));
    } else {
      setProblem(outcome.message);
      signalScan(false);
      lastCode.current = { code: '', at: 0 };
    }
  }

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center gap-3 p-3">
        <Link aria-label="Choose another event" className="p-2" href="/scan">
          <ArrowLeft aria-hidden className="size-6" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-semibold">{eventName}</h1>
        {stats && (
          <p className="shrink-0 text-sm tabular-nums">
            <span className="sr-only">Let in so far: </span>
            {stats.admitted.toLocaleString('en-GB')} of {stats.total.toLocaleString('en-GB')}
          </p>
        )}
      </header>

      {problem && (
        <p className="bg-red-700 p-3 text-center font-medium" role="alert">
          {problem}
        </p>
      )}

      {tab === 'scan' ? (
        <CameraReader isPaused={result !== null || isChecking} onCode={(code) => void scan(code)} />
      ) : (
        <GuestSearch
          eventId={eventId}
          organizationId={organizationId}
          timeZone={timeZone}
          onResult={show}
          onUndone={() => void refreshStats()}
        />
      )}

      <nav aria-label="Scanner" className="grid grid-cols-2 pb-[env(safe-area-inset-bottom)]">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            aria-current={tab === id ? 'page' : undefined}
            className={`flex min-h-16 items-center justify-center gap-2 text-lg font-semibold ${
              tab === id ? 'bg-white text-black' : 'bg-neutral-900 text-white'
            }`}
            type="button"
            onClick={() => {
              setTab(id);
            }}
          >
            <Icon aria-hidden />
            {label}
          </button>
        ))}
      </nav>

      {result && (
        <ScanResultScreen
          result={result}
          timeZone={timeZone}
          onDone={() => {
            setResult(null);
          }}
        />
      )}
    </div>
  );
}
