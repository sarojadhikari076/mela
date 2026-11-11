import { notFound } from 'next/navigation';

/** Any address no page claims, so it gets the 404 in its own language rather than Next's. */
export default function UnknownPage() {
  notFound();
}
