import { notFound } from 'next/navigation';

/**
 * Every visit here is a 404, so there is no instant navigation to check: left on, Next's check in
 * development reported that `notFound()` stopped the segment rendering, on every unknown address
 * (decision 1064).
 */
export const instant = false;

/** Any address no page claims, so it gets the 404 in its own language rather than Next's. */
export default function UnknownPage() {
  notFound();
}
