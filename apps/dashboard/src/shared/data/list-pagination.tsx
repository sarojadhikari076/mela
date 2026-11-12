'use client';

import { ListBox, Pagination, Select } from '@heroui/react';
import { PAGE_SIZES, type Page } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { useTranslations } from 'next-intl';

import { useList } from './list-scope';

const GAP = 'gap';
const SIBLINGS = 1;

/**
 * Numbered links need room; previous and next do not, so below this only they are shown.
 *
 * Not one of the size-class tokens in `theme.css`: those say how much room a *component* has been
 * given, and this says how much room *these links* need, which is a fact about this footer and
 * nothing else.
 */
const NUMBERS = 'hidden @min-[480px]/pager:flex';

/** Always the first and last page and the ones either side of this one, with gaps between. */
function pageNumbers(current: number, count: number): (number | typeof GAP)[] {
  const shown = [...new Set([1, current - SIBLINGS, current, current + SIBLINGS, count])]
    .filter((page) => page >= 1 && page <= count)
    .sort((first, second) => first - second);

  return shown.flatMap((page, index) => {
    const before = shown[index - 1];

    return before !== undefined && page - before > 1 ? [GAP, page] : [page];
  });
}

export type PageSizeSelectProps = { pageSize: number };

/** How many rows to show at once, which only appears once a list is longer than the smallest. */
function PageSizeSelect({ pageSize }: PageSizeSelectProps) {
  const t = useTranslations('list');
  const { change } = useList();

  return (
    <Select
      aria-label={t('rowsPerPage')}
      className="w-auto"
      value={String(pageSize)}
      onChange={(value) => {
        change({ pageSize: String(value) });
      }}
    >
      {/*
          A field's height, `min-h-10`, next to 32px pagination buttons reads as the odd one
          out -- a tall pill beside small text. In a footer this is a small control,
          not a form field, so it takes the buttons' height at every width.
        */}
      <Select.Trigger className="min-h-9 gap-1 py-1 md:min-h-8">
        <Select.Value className="text-sm whitespace-nowrap" />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover className="min-w-36">
        <ListBox>
          {PAGE_SIZES.map((size) => (
            <ListBox.Item key={size} id={String(size)} textValue={t('perPage', { count: size })}>
              {t('perPage', { count: size })}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

/** Says how much there is, and moves through it. Each control only shows when it can do something. */
export function ListPagination({
  page,
  pageSize,
  total,
  nextCursor,
  isTotalCapped = false,
}: Omit<Page<unknown>, 'items'>) {
  const t = useTranslations('list');
  const { change } = useList();
  // A capped total is a floor, so the last page is unknown: there is always one more while the
  // server has a cursor for it, and never when it has none.
  const pageCount = isTotalCapped
    ? page + (nextCursor === undefined ? 0 : 1)
    : Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = isTotalCapped ? page * pageSize : Math.min(page * pageSize, total);
  const shownTotal = isTotalCapped ? `${formatCount(total)}+` : formatCount(total);

  /** The next page is sought from the cursor. Any other jump is by number, as it always was. */
  function goTo(next: number) {
    change({
      page: next === 1 ? null : String(next),
      after: next === page + 1 && nextCursor !== undefined ? nextCursor : null,
    });
  }

  return (
    /*
     * Three things in a footer that a phone gives one line to: how much there is, how much to show
     * at once, and how to move. PatternFly's guidance for a narrow pagination bar is previous and
     * next with the per-page selector, and **no numbered links** -- they are what wraps this on
     * to a second and third row, and they are the part a thumb is worst at anyway. The numbers
     * come back as soon as the footer is wide enough to hold them.
     *
     * Measured against the footer's own width, not the window's (doc 04, "Layout across devices").
     */
    <Pagination
      aria-label={t('pages')}
      // `theme.css` is what stops the preset stacking this below the window's `sm`. This names
      // the container the tiers below are measured against, and sets the spacing.
      className="@container/pager items-center gap-x-3 gap-y-2"
      size="sm"
    >
      <Pagination.Summary className="gap-2 self-center">
        {/*
          What a filter found is said out loud, because the rows change under a reader with no
          word about it. This figure is the one that already says it, so it is the live region
          rather than a second copy of it (doc 11). The prefix is only for the spoken form, which
          arrives with no table around it.
        */}
        <span className="whitespace-nowrap tabular-nums" role="status">
          {t.rich('showing', {
            spoken: (words) => <span className="sr-only">{words}</span>,
            first: formatCount(first),
            last: formatCount(last),
            total: shownTotal,
          })}
        </span>
        {total > PAGE_SIZES[0] && <PageSizeSelect pageSize={pageSize} />}
      </Pagination.Summary>

      {pageCount > 1 && (
        <Pagination.Content className="ml-auto self-center">
          <Pagination.Item>
            <Pagination.Previous
              isDisabled={page === 1}
              onPress={() => {
                goTo(page - 1);
              }}
            >
              <Pagination.PreviousIcon />
              <span className="sr-only">{t('previousPage')}</span>
            </Pagination.Previous>
          </Pagination.Item>
          {pageNumbers(page, pageCount).map((number, index) =>
            number === GAP ? (
              <Pagination.Item key={`gap-${String(index)}`} className={NUMBERS}>
                <Pagination.Ellipsis />
              </Pagination.Item>
            ) : (
              <Pagination.Item key={number} className={NUMBERS}>
                <Pagination.Link
                  aria-label={t('page', { page: number })}
                  isActive={number === page}
                  onPress={() => {
                    goTo(number);
                  }}
                >
                  {number}
                </Pagination.Link>
              </Pagination.Item>
            ),
          )}
          <Pagination.Item>
            <Pagination.Next
              isDisabled={page === pageCount}
              onPress={() => {
                goTo(page + 1);
              }}
            >
              <span className="sr-only">{t('nextPage')}</span>
              <Pagination.NextIcon />
            </Pagination.Next>
          </Pagination.Item>
        </Pagination.Content>
      )}
    </Pagination>
  );
}
