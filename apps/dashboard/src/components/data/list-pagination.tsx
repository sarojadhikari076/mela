'use client';

import { ListBox, Pagination, Select } from '@heroui/react';
import { PAGE_SIZES, type Page } from '@ticketpulse/contracts';
import { formatCount } from '@ticketpulse/i18n';

import { useList } from './list-scope';

const GAP = 'gap';
const SIBLINGS = 1;

/** Always the first and last page and the ones either side of this one, with gaps between. */
export function pageNumbers(current: number, count: number): (number | typeof GAP)[] {
  const shown = [...new Set([1, current - SIBLINGS, current, current + SIBLINGS, count])]
    .filter((page) => page >= 1 && page <= count)
    .sort((first, second) => first - second);

  return shown.flatMap((page, index) => {
    const before = shown[index - 1];

    return before !== undefined && page - before > 1 ? [GAP, page] : [page];
  });
}

/** Says how much there is, and moves through it. Hidden when one default page holds everything. */
export function ListPagination({ page, pageSize, total }: Omit<Page<unknown>, 'items'>) {
  const { change } = useList();
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  if (total <= PAGE_SIZES[0]) {
    return null;
  }

  function goTo(next: number) {
    change({ page: next === 1 ? null : String(next) });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-muted">
      <div className="flex items-center gap-3">
        <span className="tabular-nums">
          {formatCount(first)}–{formatCount(last)} of {formatCount(total)}
        </span>
        <Select
          aria-label="Rows per page"
          className="w-auto"
          value={String(pageSize)}
          onChange={(value) => {
            change({ pageSize: String(value) });
          }}
        >
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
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
      </div>

      {pageCount > 1 && (
        <Pagination aria-label="Pages" size="sm">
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
        </Pagination>
      )}
    </div>
  );
}
