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
 * **The action sits beside the title, not after the description.** A title and one button fit a
 * row at any width. An action that is several controls, such as a currency switch and a range,
 * does not fit a phone, so the row wraps and those controls take the line under the title.
 *
 * **One wrapping row, for any heading with actions** (decision 905): the title keeps its own width
 * and grows into what is left, the actions never shrink, and they move under the title only when
 * the two don't fit on one line. No breakpoint decides it, so a short title keeps its button beside
 * it on a phone, and a title too long for the row wraps its own words.
 *
 * One component rather than a shape each place copies, so a card header, a panel and the capacity
 * page cannot drift apart.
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
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Heading
          ref={headingRef}
          level={level}
          className="min-w-0 grow text-base font-semibold outline-none"
          tabIndex={headingRef ? -1 : undefined}
        >
          {title}
        </Heading>
        {Boolean(action) && (
          <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{action}</div>
        )}
      </div>
      {Boolean(description) && (
        <Paragraph size="sm" className="text-muted">
          {description}
        </Paragraph>
      )}
    </div>
  );
}
