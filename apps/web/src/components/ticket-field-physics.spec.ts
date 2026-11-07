import { describe, expect, it } from 'vitest';

import {
  AT_REST,
  createStubs,
  energy,
  restingY,
  stepStubs,
  type Box,
  type FieldState,
  type Stub,
  type Wind,
} from './ticket-field-physics';

/**
 * The Pay button's field is the one piece of per-frame JavaScript in the storefront, so the three
 * things it promises are asserted here rather than taken on trust: that it settles and stops, that
 * the tornado turns without throwing a stub out of the button, and that a still pointer does
 * nothing at all.
 */
const BOX: Box = { width: 320, height: 64 };

const STILL: Wind = { x: 0, y: 0, vx: 0, vy: 0, inside: false };

/** `time` is seconds, and one step is one sixtieth of one, exactly as the component runs it. */
function run(stubs: Stub[], state: FieldState, steps: number, wind: Wind = STILL): void {
  for (let step = 0; step < steps; step += 1) {
    stepStubs(stubs, BOX, state, wind, step / 60);
  }
}

describe('a fresh field', () => {
  it('starts on the floor, inside the button', () => {
    const stubs = createStubs(30, BOX);

    for (const stub of stubs) {
      // On its own floor line, which depends on how far back it lies.
      expect(stub.y).toBeCloseTo(restingY(stub, BOX), 1);
      expect(stub.y).toBeLessThanOrEqual(BOX.height);
      expect(stub.x).toBeGreaterThanOrEqual(0);
      expect(stub.x).toBeLessThanOrEqual(BOX.width);
    }
  });

  it('is the same field every time, so a button does not reshuffle on every render', () => {
    expect(createStubs(30, BOX)).toEqual(createStubs(30, BOX));
  });

  it('is already at rest, so a button nobody touches never asks for a frame', () => {
    expect(energy(createStubs(30, BOX))).toBeLessThan(AT_REST);
  });
});

describe('the wind', () => {
  it('does nothing while the pointer is still', () => {
    const stubs = createStubs(30, BOX);
    const resting: Wind = { x: 160, y: 32, vx: 0, vy: 0, inside: true };

    run(stubs, 'ready', 20, resting);

    expect(energy(stubs)).toBeLessThan(AT_REST);
  });

  it('lifts them when the pointer moves, and harder the faster it moves', () => {
    const gentle = createStubs(30, BOX);
    const hard = createStubs(30, BOX);

    run(gentle, 'ready', 4, { x: 160, y: 32, vx: 3, vy: 0, inside: true });
    run(hard, 'ready', 4, { x: 160, y: 32, vx: 30, vy: 0, inside: true });

    expect(energy(hard)).toBeGreaterThan(energy(gentle));
    expect(energy(hard)).toBeGreaterThan(AT_REST);
  });

  it('settles and stops once the pointer has gone', () => {
    const stubs = createStubs(30, BOX);

    run(stubs, 'ready', 6, { x: 160, y: 32, vx: 30, vy: 0, inside: true });
    expect(energy(stubs)).toBeGreaterThan(AT_REST);

    // It ends: doc 04's rule for the confirmation burst, kept by the button too.
    run(stubs, 'ready', 400);
    expect(energy(stubs)).toBeLessThan(AT_REST);

    for (const stub of stubs) {
      // On the floor line itself, which is what the painted floor in `globals.css` matches.
      expect(stub.y).toBeCloseTo(restingY(stub, BOX), 1);
    }
  });
});

describe('the tornado', () => {
  it('lifts them off the floor and keeps them off it', () => {
    const stubs = createStubs(30, BOX);

    run(stubs, 'working', 120);

    const lifted = stubs.filter((stub) => stub.y < BOX.height - 16);

    expect(lifted.length).toBeGreaterThan(stubs.length / 2);
  });

  it('turns: a stub is somewhere else a moment later, and somewhere else again', () => {
    const stubs = createStubs(30, BOX);

    run(stubs, 'working', 60);
    const first = { ...stubs[0] } as Stub;
    run(stubs, 'working', 30);
    const second = { ...stubs[0] } as Stub;
    run(stubs, 'working', 30);
    const third = { ...stubs[0] } as Stub;

    expect(Math.hypot(second.x - first.x, second.y - first.y)).toBeGreaterThan(4);
    expect(Math.hypot(third.x - second.x, third.y - second.y)).toBeGreaterThan(4);
  });

  it('never throws one outside the button, however long it runs', () => {
    const stubs = createStubs(30, BOX);

    run(stubs, 'working', 1_200);

    for (const stub of stubs) {
      expect(stub.x).toBeGreaterThanOrEqual(0);
      expect(stub.x).toBeLessThanOrEqual(BOX.width);
      expect(stub.y).toBeGreaterThanOrEqual(0);
      expect(stub.y).toBeLessThanOrEqual(BOX.height);
    }
  });
});

describe('a refusal', () => {
  it('drops them, and they land', () => {
    const stubs = createStubs(30, BOX);

    run(stubs, 'working', 120);
    run(stubs, 'failed', 400);

    expect(energy(stubs)).toBeLessThan(AT_REST);

    for (const stub of stubs) {
      // On the floor line itself, which is what the painted floor in `globals.css` matches.
      expect(stub.y).toBeCloseTo(restingY(stub, BOX), 1);
    }
  });
});
