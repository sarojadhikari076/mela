import { MyData } from '../../components/my-data';

export const metadata = {
  title: 'Get a copy of your data · TicketPulse',
  robots: { index: false },
};

export default function MyDataPage() {
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6 sm:py-10">
      <MyData />
    </main>
  );
}
