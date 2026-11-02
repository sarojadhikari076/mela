import { ChevronRight } from '@gravity-ui/icons';
import { Logo } from '@ticketpulse/ui';
import type { Route } from 'next';
import Link from 'next/link';

import { getActiveMembership, getSidebarEvents } from '../../../lib/session';

/** Doors open on events that are live, so nothing else is offered. */
export default async function ScanEventsPage() {
  const active = await getActiveMembership();
  const events = active ? await getSidebarEvents(active.id) : [];
  const live = events.filter(({ status }) => status === 'PUBLISHED');

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-4">
      <header className="flex items-center justify-between gap-4 pt-2">
        <Logo />
      </header>
      <h1 className="text-2xl font-bold">Which event are you scanning?</h1>
      {live.length === 0 ? (
        <p className="text-neutral-300">No events are live yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {live.map(({ id, name }) => (
            <li key={id}>
              <Link
                className="flex min-h-16 items-center justify-between gap-3 rounded-xl bg-neutral-900 p-4 text-lg font-semibold"
                href={`/scan/${id}` as Route}
              >
                {name}
                <ChevronRight aria-hidden className="shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link className="mt-auto py-3 text-center text-neutral-300 underline" href="/">
        Go to the dashboard
      </Link>
    </main>
  );
}
