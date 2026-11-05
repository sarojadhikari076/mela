export type LogoProps = { markOnly?: boolean };

/** A provisional wordmark until the brand identity is decided. See doc 16. */
export function Logo({ markOnly = false }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2 text-xl font-semibold tracking-tight">
      <svg
        aria-hidden="true"
        className="size-7"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.75"
        viewBox="0 0 24 24"
      >
        <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4z" />
        <path d="M6.5 12h3L11 9l2.5 6 1.5-3h2.5" />
      </svg>
      {markOnly ? <span className="sr-only">TicketPulse</span> : 'TicketPulse'}
    </span>
  );
}
