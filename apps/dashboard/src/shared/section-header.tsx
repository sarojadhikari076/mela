import { Heading, Paragraph } from '@heroui/react';
import type { ReactNode, Ref } from 'react';

export type SectionHeaderProps = {
  title: string;
  description?: ReactNode;
  /** The section's one action, beside the title. */
  action?: ReactNode;
  /** `h3` inside something that already has an `h2`, so the outline stays in order. */
  level?: 2 | 3;
  /** For `useFocusOnChange`, when the section's body is replaced in place. */
  headingRef?: Ref<HTMLHeadingElement>;
  className?: string;
};

/**
 * A section's title, its action, and a sentence under both.
 *
 * **The action belongs beside the title, not after the description.** The three of them in one
 * wrapping row reads well only while they fit, and a sentence like the one on Gates is three
 * lines wide on a phone -- so the row wrapped, and "Add gate" landed below the prose at the
 * start of its own line, a long way from the thing it adds to and lined up with nothing. A title
 * and an action are both short and always fit a row together at any width this dashboard is used
 * at; the prose is the part that wants the full width, and it reads better with it.
 *
 * One component rather than a shape each place copies, so a card header, a panel and the capacity
 * page cannot drift apart again.
 */
export function SectionHeader({
  title,
  description,
  action,
  level = 2,
  headingRef,
  className = '',
}: SectionHeaderProps) {
  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <Heading
          ref={headingRef}
          level={level}
          className="min-w-0 text-base font-semibold outline-none"
          tabIndex={headingRef ? -1 : undefined}
        >
          {title}
        </Heading>
        {Boolean(action) && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
      {Boolean(description) && (
        <Paragraph size="sm" className="text-muted">
          {description}
        </Paragraph>
      )}
    </div>
  );
}
