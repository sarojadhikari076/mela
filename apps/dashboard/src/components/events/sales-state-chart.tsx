'use client';

import type { TicketSalesState } from '@ticketpulse/contracts';
import { Bar, BarChart, LabelList, ResponsiveContainer, XAxis, YAxis } from 'recharts';

import type { SalesStateCount } from '../../lib/event-summary';
import { TICKET_SALES_STATE_COLORS, TICKET_SALES_STATE_LABELS } from '../../lib/ticket-labels';

const ROW_HEIGHT = 30;
const LABEL_WIDTH = 76;
const RIGHT_MARGIN = 28;
const BAR_THICKNESS = 12;

const FILLS: Record<(typeof TICKET_SALES_STATE_COLORS)[TicketSalesState], string> = {
  success: 'var(--success)',
  warning: 'var(--warning)',
  danger: 'var(--danger)',
  default: 'var(--muted)',
};

/** Every bar is named and counted, so a state never depends on its colour. */
export function SalesStateChart({ counts }: { counts: SalesStateCount[] }) {
  const data = counts.map(({ state, count }) => ({
    state,
    count,
    label: TICKET_SALES_STATE_LABELS[state],
    fill: FILLS[TICKET_SALES_STATE_COLORS[state]],
  }));

  return (
    <>
      <div aria-hidden style={{ height: data.length * ROW_HEIGHT }}>
        <ResponsiveContainer height="100%" width="100%">
          <BarChart
            accessibilityLayer={false}
            data={data}
            layout="vertical"
            margin={{ top: 0, right: RIGHT_MARGIN, bottom: 0, left: 0 }}
          >
            <XAxis hide allowDecimals={false} type="number" />
            <YAxis
              axisLine={false}
              dataKey="label"
              interval={0}
              tick={{ fill: 'var(--muted)', fontSize: 13 }}
              tickLine={false}
              type="category"
              width={LABEL_WIDTH}
            />
            <Bar
              barSize={BAR_THICKNESS}
              dataKey="count"
              isAnimationActive={false}
              radius={[0, 4, 4, 0]}
            >
              <LabelList dataKey="count" fill="var(--foreground)" fontSize={13} position="right" />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only">
        {data.map(({ state, label, count }) => (
          <li key={state}>
            {label}: {count}
          </li>
        ))}
      </ul>
    </>
  );
}
