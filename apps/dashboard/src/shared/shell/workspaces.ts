/**
 * The person's own workspace's id in the switcher (ADR 0014, decision 1123): no organisation's,
 * so no id of one. In a plain module, as a server component reading it from a client module would
 * be handed a reference, not the string.
 */
export const MINE = 'mine';
