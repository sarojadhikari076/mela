import type { ComponentType, CSSProperties, ReactNode } from 'react';

export type ShownProps<State extends string> = {
  /** The state this layer belongs to. */
  is: State;
  /** The state the control is in now. */
  showing: State;
  /** An icon to render, for a `swap-slot`. Pass children instead for a `swap-label`. */
  as?: ComponentType<{ 'aria-hidden'?: boolean }>;
  /** Where this layer waits while another is on screen, from `swapFrom`. */
  from?: CSSProperties;
  children?: ReactNode;
};

/**
 * One layer of a `swap-slot` or a `swap-label` (`packages/ui/motion.css`).
 *
 * Every state stays mounted, which is what lets the live one cross-fade in the one it replaces
 * and what fixes the control's width: a button is always as wide as its widest wording, so it
 * cannot resize under a finger at the moment someone commits. `aria-hidden` on the others is
 * what stops the accessible name becoming every state at once.
 */
export function Shown<State extends string>({
  is,
  showing,
  as: Icon,
  from,
  children,
}: ShownProps<State>) {
  const live = is === showing;

  return (
    <span aria-hidden={!live} data-show={live ? '' : undefined} style={from}>
      {Icon ? <Icon aria-hidden /> : children}
    </span>
  );
}
