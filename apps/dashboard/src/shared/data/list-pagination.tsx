'use client';

import { ListBox, Pagination, Select } from '@heroui/react';
import { PAGE_SIZES, type Page } from '@mela/contracts';
import { formatCount } from '@mela/i18n';

import { useList } from './list-scope';

const GAP = 'gap';
const SIBLINGS = 1;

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

/** Says how much there is, and moves through it. Each control only shows when it can do something. */
export function ListPagination({ page, pageSize, total }: Omit<Page<unknown>, 'items'>) {
  const { change } = useList();
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  function goTo(next: number) {
    change({ page: next === 1 ? null : String(next) });
  }

  return (
    <Pagination aria-label="Pages" size="sm">
      <Pagination.Summary className="gap-3">
        {/*
          What a filter found is said out loud, because the rows change under a reader with no
          word about it. This figure is the one that already says it, so it is the live region
          rather than a second copy of it (doc 11). The prefix is only for the spoken form, which
          arrives with no table around it.
        */}
        <span className="whitespace-nowrap tabular-nums" role="status">
          <span className="sr-only">Showing </span>
          {formatCount(first)}–{formatCount(last)} of {formatCount(total)}
        </span>
        {total > PAGE_SIZES[0] && (
          <Select
            aria-label="Rows per page"
            className="w-auto"
            value={String(pageSize)}
            onChange={(value) => {
              change({ pageSize: String(value) });
            }}
          >
            <Select.Trigger className="gap-1 py-1 md:min-h-8">
              <Select.Value className="text-sm whitespace-nowrap" />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover className="min-w-36">
              <ListBox>
                {PAGE_SIZES.map((size) => (
                  <ListBox.Item key={size} id={String(size)} textValue={`${String(size)} per page`}>
                    {size} per page
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        )}
      </Pagination.Summary>

      {pageCount > 1 && (
        <Pagination.Content>
          <Pagination.Item>
            <Pagination.Previous
              isDisabled={page === 1}
              onPress={() => {
                goTo(page - 1);
              }}
            >
              <Pagination.PreviousIcon />
              <span className="sr-only">Previous page</span>
            </Pagination.Previous>
          </Pagination.Item>
          {pageNumbers(page, pageCount).map((number, index) =>
            number === GAP ? (
              <Pagination.Item key={`gap-${String(index)}`}>
                <Pagination.Ellipsis />
              </Pagination.Item>
            ) : (
              <Pagination.Item key={number}>
                <Pagination.Link
                  aria-label={`Page ${String(number)}`}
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
              <span className="sr-only">Next page</span>
              <Pagination.NextIcon />
            </Pagination.Next>
          </Pagination.Item>
        </Pagination.Content>
      )}
    </Pagination>
  );
}
