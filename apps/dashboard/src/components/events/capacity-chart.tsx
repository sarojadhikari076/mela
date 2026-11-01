'use client';

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import type { CapacityRow } from '../../lib/event-summary';

const SERIES = [
  { key: 'sold', label: 'Sold', color: 'var(--accent)' },
  { key: 'held', label: 'On hold', color: 'var(--muted)' },
  { key: 'left', label: 'Left', color: 'var(--default)' },
] as const;

const count = (value: number) => value.toLocaleString('en-GB');

function Breakdown({ row }: { row: CapacityRow }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-separator bg-overlay px-3 py-2 text-xs shadow-overlay">
      <span className="font-medium">{row.name}</span>
      {SERIES.map(({ key, label, color }) => (
        <span key={key} className="flex items-center gap-2">
          <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: color }} />
          <span className="text-muted">{label}</span>
          <span className="ml-auto pl-4 tabular-nums">{count(row[key])}</span>
        </span>
      ))}
    </div>
  );
}

/** One bar per limit, because pools can overlap and stacking them would count sales twice. */
function CapacityBar({ row }: { row: CapacityRow }) {
  const used = Math.round((row.sold / row.capacity) * 100);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate font-medium">{row.name}</span>
        <span className="shrink-0 text-muted tabular-nums">
          {count(row.sold)} of {count(row.capacity)} · {used}%
        </span>
      </div>
      <div aria-hidden className="h-2.5">
        <ResponsiveContainer height="100%" width="100%">
          <BarChart
            accessibilityLayer={false}
            barCategoryGap={0}
            data={[row]}
            layout="vertical"
            margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
            stackOffset="expand"
          >
            <XAxis hide domain={[0, 1]} type="number" />
            <YAxis hide dataKey="name" type="category" />
            <Tooltip
              content={<Breakdown row={row} />}
              cursor={false}
              isAnimationActive={false}
              wrapperStyle={{ zIndex: 10 }}
            />
            {SERIES.map(({ key, color }) => (
              <Bar
                key={key}
                dataKey={key}
                fill={color}
                isAnimationActive={false}
                stackId="capacity"
                stroke="var(--surface)"
                strokeWidth={2}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function CapacityChart({ rows }: { rows: CapacityRow[] }) {
  return (
    <div className="flex flex-col gap-4">
      {rows.map((row) => (
        <CapacityBar key={row.id} row={row} />
      ))}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {SERIES.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: color }} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
