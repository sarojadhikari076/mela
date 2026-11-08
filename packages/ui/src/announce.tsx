export type AnnounceProps = { message: string };

/**
 * The other half of `Problem`: something the person just did has worked, said once, out loud.
 * `polite` waits for a pause rather than cutting in, which is what good news is owed.
 *
 * Nothing is drawn, because the screen already shows it. **Render it with an empty message while
 * there is nothing to say:** a live region added at the same moment as its words is often missed,
 * so it has to be on the page before the words arrive.
 */
export function Announce({ message }: AnnounceProps) {
  return (
    <div aria-live="polite" className="sr-only">
      {message}
    </div>
  );
}
