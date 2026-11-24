import type { RowAction } from '@mela/native/ui/row-actions';

/**
 * What can be done to a row (decision 1082): the long-press menu's fuller words, and the swipe's
 * one short word each, which share their handlers so a tap's menu, a press and a swipe never differ.
 */
export type RowActionSet = { menu: RowAction[]; swipes: RowAction[] };
