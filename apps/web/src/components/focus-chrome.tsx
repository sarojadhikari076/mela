import { Paragraph } from '@heroui/react';
import { Logo } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { Link } from '../i18n/navigation';
import { FOCUS_SLOT_ID } from '../lib/focus-slot-id';
import { STICKY_BAR_HEIGHT } from '../lib/sticky-bar';

const QUIET_LINK =
  'inline-flex min-h-11 items-center text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground';

export type FocusHeaderProps = {
  /** Where the logo goes back to: the event, from checkout. A family's quote links nowhere. */
  home?: string;
  /** Where to ask for help, beside the page's own status (`FocusSlot`). */
  help?: string;
};

/**
 * The money path's header (decision 782): the logo, the task's own status and a way to help, with
 * no navigation. Baymard's checkout research is that every exit lowers completion.
 */
export function FocusHeader({ home, help }: FocusHeaderProps) {
  const t = useTranslations('site');

  return (
    <header className="sticky top-0 z-30 border-b border-separator bg-background/90 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-site items-center justify-between gap-4 px-4 sm:px-8">
        {home ? (
          <Link aria-label={t('home')} className="rounded-md" href={home}>
            <Logo />
          </Link>
        ) : (
          <Logo />
        )}
        <div className="flex items-center gap-4">
          <div className="flex items-center" id={FOCUS_SLOT_ID} />
          {help && (
            <Link className={QUIET_LINK} href={help}>
              {t('focus.help')}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export type FocusFooterProps = {
  /** Who sold the tickets, on checkout. Without it, the footer names Mela alone. */
  organiser?: string;
};

/** One quiet line: who sells, and the two documents a buyer may want before paying. */
export function FocusFooter({ organiser }: FocusFooterProps) {
  const t = useTranslations('site.focus');

  return (
    // Clear of checkout's pinned bar, which measures itself into the property.
    <footer
      className="border-t border-separator px-4 pt-5 print:hidden"
      style={{ paddingBottom: `calc(1.25rem + var(${STICKY_BAR_HEIGHT}, 0px))` }}
    >
      <Paragraph
        className="mx-auto flex max-w-site flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-muted"
        size="xs"
      >
        {organiser ? (
          <>
            <span>{t('soldBy', { organiser })}</span>
            <Link className="hover:text-foreground" href="/terms">
              {t('terms')}
            </Link>
            <Link className="hover:text-foreground" href="/privacy">
              {t('privacy')}
            </Link>
          </>
        ) : (
          <span>{t('madeWith')}</span>
        )}
      </Paragraph>
    </footer>
  );
}
