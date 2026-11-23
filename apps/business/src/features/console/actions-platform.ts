import { reasonRule, type ActionCopy } from './action-copy';

/** Notices, saait dates and the worker's queues (decision 1032). */
export const PLATFORM_ACTIONS = {
  noticeEnd: {
    label: 'End now',
    title: (title) => `End “${title}”?`,
    body: 'It stops showing on every dashboard straight away.',
    confirm: 'End it',
    done: () => 'Notice ended',
    isDestructive: true,
    reason: { label: 'Why', rule: reasonRule },
  },
  saaitRemove: {
    label: 'Remove',
    title: (date) => `Remove ${date}?`,
    body: 'Palaces’ calendars stop marking it at once.',
    confirm: 'Remove',
    done: (date) => `${date} removed`,
    isDestructive: true,
    reason: { label: 'Why', hint: 'Such as “The pandit’s list had it wrong”.', rule: reasonRule },
  },
  queueRetry: {
    label: 'Retry failed jobs',
    title: (queue) => `Retry the failed jobs in ${queue}?`,
    body: 'Each runs again as it did. One that failed for a lasting reason fails again.',
    confirm: 'Retry',
    done: (queue) => `Retrying ${queue}`,
    isDestructive: false,
  },
} as const satisfies Record<'noticeEnd' | 'saaitRemove' | 'queueRetry', ActionCopy>;
