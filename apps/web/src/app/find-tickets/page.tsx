import { FindTickets } from '../../components/find-tickets';

export const metadata = { title: 'Find your tickets · TicketPulse', robots: { index: false } };

export default function FindTicketsPage() {
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6 sm:py-10">
      <FindTickets />
    </main>
  );
}
