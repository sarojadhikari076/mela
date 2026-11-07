/**
 * The physics behind the Pay button's field of ticket stubs (doc 14, decision 343).
 *
 * Kept apart from the canvas so it can be asserted on without a browser, the same split as
 * `ticket-fall-flight.ts`. Everything here is pure: a step takes the stubs and the forces acting
 * on them and moves them, and nothing reads the clock or the DOM.
 */

/** A stub lying in, or flying around, the button. Angles are radians. */
export type Stub = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  angle: number;
  spin: number;
  /** Fixed per stub, so each one keeps its own place in the tornado and its own size. */
  seed: number;
};

export type Box = { width: number; height: number };

/** What the pointer is doing, in the button's own coordinates. */
export type Wind = { x: number; y: number; vx: number; vy: number; inside: boolean };

export type FieldState = 'ready' | 'working' | 'failed';

const GRAVITY = 0.42;
const DRAG = 0.986;
const FLOOR_BOUNCE = -0.18;
const FLOOR_FRICTION = 0.82;
const EDGE = 6;
/**
 * Below this, a stub lying on the floor is asleep and stops being given gravity.
 *
 * Without it the field never rests: gravity adds 0.42 every frame and the floor returns -18% of
 * it, which settles into a permanent bounce of about 0.06 per stub — invisible, and enough to
 * keep thirty stubs asking for animation frames for as long as the checkout is open. Chosen above
 * that residue and below the bounce of any fall worth seeing.
 */
const REST_SPEED = 0.2;
/** Below this, nothing on screen is moving enough to be worth another frame. */
export const AT_REST = 0.9;

/** A whole-number pseudo-random from an integer, so a field is the same every time it is built. */
function noise(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43_758.545_3;

  return x - Math.floor(x);
}

/**
 * A fresh field, lying on the floor. They start settled because that is what the button says
 * before anyone touches it: tickets, waiting to be bought.
 */
export function createStubs(count: number, box: Box): Stub[] {
  return Array.from({ length: count }, (_, n) => {
    const seed = noise(n + 1);
    const width = 15 + (n % 3) * 2;

    return {
      width,
      height: Math.round(width * 0.6),
      x: EDGE + noise(n + 101) * (box.width - EDGE * 2),
      y: box.height - 5 - noise(n + 211) * 4,
      vx: 0,
      vy: 0,
      angle: (seed - 0.5) * 0.5,
      spin: 0,
      seed,
    };
  });
}

/**
 * The tornado. Each stub is pulled onto a ring around the middle and carried round it, at its own
 * radius and its own rate, so the field turns as a body rather than as thirty separate things.
 *
 * The ring is wider than it is tall because the button is, and `turn` is the only thing advancing,
 * which is what makes the whole state loop without ever claiming progress: nobody knows how long
 * a bank takes, so the button must not pretend to.
 */
function vortex(stub: Stub, box: Box, turn: number): void {
  const middle = { x: box.width / 2, y: box.height / 2 };
  const radius = 0.62 + stub.seed * 0.3;
  const angle = turn * (0.8 + stub.seed * 0.5) + stub.seed * Math.PI * 2;
  const target = {
    x: middle.x + Math.cos(angle) * middle.x * radius,
    y: middle.y + Math.sin(angle) * middle.y * radius * 0.82,
  };

  stub.vx += (target.x - stub.x) * 0.055;
  stub.vy += (target.y - stub.y) * 0.055;
  stub.vx *= 0.86;
  stub.vy *= 0.86;
  stub.spin = stub.vx * 0.05;
}

/**
 * The pointer's wind. It falls away with distance and scales with how fast the pointer is moving,
 * so a pointer resting on the button does nothing at all — the gust belongs to the gesture, not to
 * the hover.
 */
function blow(stub: Stub, wind: Wind): void {
  const dx = stub.x - wind.x;
  const dy = stub.y - wind.y;
  const squared = dx * dx + dy * dy + 160;
  const speed = Math.hypot(wind.vx, wind.vy);
  const push = (speed * 260) / squared;

  stub.vx += dx * push * 0.05 + wind.vx * 0.05;
  stub.vy += dy * push * 0.05 - push * 1.6;
  stub.spin += (wind.vx * 0.096) / Math.sqrt(squared);
}

/** Where a stub of this size comes to rest. */
function floorFor(stub: Stub, box: Box): number {
  return box.height - 4 - stub.height / 4;
}

/** A stub lying still on the floor, which neither gravity nor anything else needs to touch. */
function isAsleep(stub: Stub, box: Box): boolean {
  return stub.y >= floorFor(stub, box) - 0.25 && stub.vy === 0;
}

/** Lands a stub on the floor and lies it flat, the way paper settles rather than standing up. */
function land(stub: Stub, box: Box): void {
  const floor = floorFor(stub, box);

  if (stub.y <= floor) {
    return;
  }

  stub.y = floor;
  stub.vy *= FLOOR_BOUNCE;
  stub.vx *= FLOOR_FRICTION;
  stub.spin *= 0.6;
  stub.angle += (Math.round(stub.angle / Math.PI) * Math.PI - stub.angle) * 0.18;

  if (Math.abs(stub.vy) < REST_SPEED) {
    stub.vy = 0;
  }
}

/** Keeps a stub inside the button, so none of them is ever drawn half outside the ticket. */
function contain(stub: Stub, box: Box): void {
  if (stub.x < EDGE) {
    stub.x = EDGE;
    stub.vx = Math.abs(stub.vx) * 0.5;
  }

  if (stub.x > box.width - EDGE) {
    stub.x = box.width - EDGE;
    stub.vx = -Math.abs(stub.vx) * 0.5;
  }

  if (stub.y < 4) {
    stub.y = 4;
    stub.vy = Math.abs(stub.vy) * 0.4;
  }
}

/**
 * One frame. `turn` advances only while the tornado is running; everywhere else gravity has it,
 * which is what makes a refusal read as the field settling back down.
 */
export function stepStubs(stubs: Stub[], box: Box, state: FieldState, wind: Wind, turn: number) {
  for (const stub of stubs) {
    if (state === 'working') {
      vortex(stub, box, turn);
    } else {
      // Nothing is owed to a stub already lying still on the floor.
      if (!isAsleep(stub, box)) {
        stub.vy += GRAVITY;
      }

      if (wind.inside) {
        blow(stub, wind);
      }
    }

    stub.vx *= DRAG;
    stub.vy *= DRAG;
    stub.x += stub.vx;
    stub.y += stub.vy;
    stub.angle += stub.spin;
    stub.spin *= 0.94;

    if (state !== 'working') {
      land(stub, box);
    }

    contain(stub, box);
  }
}

/**
 * How much is still moving. The field stops asking for frames once this is below `AT_REST`, so a
 * checkout left open costs nothing — the same bargain the confirmation burst makes in doc 04.
 */
export function energy(stubs: Stub[]): number {
  return stubs.reduce(
    (total, stub) => total + Math.abs(stub.vx) + Math.abs(stub.vy) + Math.abs(stub.spin) * 8,
    0,
  );
}
