import { Fragment } from 'react';

/**
 * Where a line may be broken: after the `@` of an address, and after the punctuation that joins
 * the parts of an address or an identifier. Not before, because a line that starts with `.com`
 * reads as a fragment while one that ends with `example.` reads as a continuation.
 */
const AFTER_PUNCTUATION = /(?<=[@._+/-])/;

export type BreakableProps = {
  /** An address, an identifier, a reference -- anything long with no spaces in it. */
  value: string;
  className?: string;
};

/**
 * A long address has no spaces, so a narrow column breaks it wherever the line happens to run
 * out: `sam.sea` over `cole.379` over `@exampl` over `e.com`, four lines of shredded text in the
 * dashboard's tables on a phone. The shredding comes from `break-all`, and `break-all` is there
 * for a reason -- it makes a column's minimum width one character, which is the only thing that
 * lets these tables fit a phone at all (doc 20) -- so the answer is not to take it away but to
 * give the browser somewhere better to break.
 *
 * `wrap-anywhere` keeps that one-character minimum, and differs from `break-all` in exactly the
 * way that matters: it breaks mid-word only when there is nowhere else to go. `<wbr>` then puts
 * those somewhere elses after each `@`, `.`, `_`, `+`, `/` and `-`, so the address comes apart at
 * its own joints and only shreds if a single part is still too wide. A `<wbr>` is an opportunity,
 * not a character: it adds nothing to the text, copies as nothing, and a screen reader reads
 * straight through it.
 */
export function Breakable({ value, className }: BreakableProps) {
  const parts = value.split(AFTER_PUNCTUATION);

  return (
    <span className={`wrap-anywhere ${className ?? ''}`.trim()}>
      {parts.map((part, index) => (
        // The index is the identity here: these are positions in one string, not a list of things.
        <Fragment key={index}>
          {part}
          {index < parts.length - 1 && <wbr />}
        </Fragment>
      ))}
    </span>
  );
}
