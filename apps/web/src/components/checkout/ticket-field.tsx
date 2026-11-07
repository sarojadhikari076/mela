'use client';

import { useReducedMotion } from '@ticketpulse/ui';
import { useEffect, useRef, type RefObject } from 'react';

import {
  AT_REST,
  createStubs,
  energy,
  stepStubs,
  type Box,
  type FieldState,
  type Stub,
  type Wind,
} from './ticket-field-physics';

const COUNT = 30;
const TURN_PER_FRAME = 0.075;
/** How much of the pointer's last move survives into the next frame, so a gust decays. */
const GUST_DECAY = 0.72;

export type TicketFieldProps = { state: FieldState };

/**
 * The notched stub from `stub-sdf.ts` as a 2D path: a rounded card with a bite out of each side.
 * The same silhouette the hero field's shader draws, so the things lying in the button are the
 * thing the button is.
 */
function stubPath(context: CanvasRenderingContext2D, width: number, height: number): void {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const corner = 2;
  const notch = 2.4;

  context.beginPath();
  context.moveTo(-halfWidth + corner, -halfHeight);
  context.lineTo(halfWidth - corner, -halfHeight);
  context.quadraticCurveTo(halfWidth, -halfHeight, halfWidth, -halfHeight + corner);
  context.lineTo(halfWidth, -notch);
  context.arc(halfWidth, 0, notch, -Math.PI / 2, Math.PI / 2, true);
  context.lineTo(halfWidth, halfHeight - corner);
  context.quadraticCurveTo(halfWidth, halfHeight, halfWidth - corner, halfHeight);
  context.lineTo(-halfWidth + corner, halfHeight);
  context.quadraticCurveTo(-halfWidth, halfHeight, -halfWidth, halfHeight - corner);
  context.lineTo(-halfWidth, notch);
  context.arc(-halfWidth, 0, notch, Math.PI / 2, -Math.PI / 2, true);
  context.lineTo(-halfWidth, -halfHeight + corner);
  context.quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth + corner, -halfHeight);
  context.closePath();
}

function paint(context: CanvasRenderingContext2D, stubs: Stub[], box: Box): void {
  context.clearRect(0, 0, box.width, box.height);
  context.fillStyle = 'rgba(255, 255, 255, 0.3)';

  for (const stub of stubs) {
    context.save();
    context.translate(stub.x, stub.y);
    context.rotate(stub.angle);
    stubPath(context, stub.width, stub.height);
    context.fill();
    context.restore();
  }
}

type Live = { state: FieldState; isReduced: boolean };

/** A running field: how to wake it, and how to take it down again. */
type Field = { wake: () => void; stop: () => void };

/** Everything the loop needs, once the three things that can be missing are known to be there. */
function startField(
  canvas: HTMLCanvasElement,
  button: HTMLElement,
  context: CanvasRenderingContext2D,
  live: RefObject<Live>,
): Field {
  const box: Box = { width: 0, height: 0 };
  const wind: Wind = { x: 0, y: 0, vx: 0, vy: 0, inside: false };
  let stubs: Stub[] = [];
  let frame: number | null = null;
  let turn = 0;

  const measure = () => {
    const rect = button.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio, 2);

    box.width = rect.width;
    box.height = rect.height;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const run = () => {
    const { state, isReduced } = live.current;

    turn += state === 'working' ? TURN_PER_FRAME : 0;
    stepStubs(stubs, box, state, wind, turn);
    paint(context, stubs, box);
    wind.vx *= GUST_DECAY;
    wind.vy *= GUST_DECAY;

    const busy = !isReduced && (state === 'working' || wind.inside || energy(stubs) > AT_REST);

    frame = busy ? requestAnimationFrame(run) : null;
  };

  const wake = () => {
    frame ??= requestAnimationFrame(run);
  };

  const onMove = (event: PointerEvent) => {
    if (live.current.isReduced) {
      return;
    }

    const rect = button.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    wind.vx = x - wind.x;
    wind.vy = y - wind.y;
    wind.x = x;
    wind.y = y;
    wind.inside = true;
    wake();
  };

  const onLeave = () => {
    wind.inside = false;
    wake();
  };

  /*
   * Setting `canvas.width` clears it, so a measure that does not repaint leaves the field blank —
   * and at rest nothing asks for another frame, so it would stay blank until something moved.
   */
  const remeasure = () => {
    measure();
    paint(context, stubs, box);
  };

  const resize = new ResizeObserver(() => {
    remeasure();
    wake();
  });

  measure();
  stubs = createStubs(COUNT, box);
  paint(context, stubs, box);
  resize.observe(button);
  button.addEventListener('pointermove', onMove);
  button.addEventListener('pointerleave', onLeave);

  return {
    wake,
    stop: () => {
      resize.disconnect();
      button.removeEventListener('pointermove', onMove);
      button.removeEventListener('pointerleave', onLeave);

      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    },
  };
}

/**
 * A field of ticket stubs lying inside the Pay button (doc 14, decision 343).
 *
 * At rest they lie on the floor of the button. Moving a pointer across it blows them about, and
 * harder the faster it moves. While the bank is being asked they turn as a tornado, which is
 * indeterminate on purpose: nothing in the browser knows how long an issuer takes, so a button
 * that filled a bar would be inventing one. A refusal drops them and they settle back down.
 *
 * **It ends.** Frames are only asked for while something is moving, so a checkout left open on a
 * phone costs nothing once the stubs have landed — the same bargain doc 04 makes the confirmation
 * burst keep. **Reduced motion gets the still field** and no loop at all: stubs lying in a ticket
 * still say what the button is, where a frozen tornado would say nothing.
 */
export function TicketField({ state }: TicketFieldProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const isReduced = useReducedMotion();
  const live = useRef<Live>({ state, isReduced });
  /** The running loop hands its own wake back, so a state change can start the tornado. */
  const wakeUp = useRef<() => void>(() => undefined);

  useEffect(() => {
    const element = canvas.current;
    const button = element?.closest('button');
    const context = element?.getContext('2d');

    if (!element || !button || !context) {
      return undefined;
    }

    const field = startField(element, button, context, live);

    wakeUp.current = field.wake;

    return field.stop;
  }, []);

  // The tornado starts when the payment does, not when a pointer moves, so React wakes the loop.
  // Writing the ref here rather than during render is what React asks for, and the loop reads it
  // on its next frame either way.
  useEffect(() => {
    live.current = { state, isReduced };
    wakeUp.current();
  }, [state, isReduced]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="ticket-field pointer-events-none absolute inset-0 size-full"
    />
  );
}
