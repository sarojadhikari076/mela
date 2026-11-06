/**
 * The flight of one ticket stub thrown into the air, as arithmetic.
 *
 * `ticket-fall-scene` draws the burst; this decides what it draws, and it is deliberately free of
 * three.js so the whole thing can be checked without a GPU (`ticket-fall-flight.spec.ts`).
 *
 * Two decisions shape everything here.
 *
 * **The flight is a closed form, not a simulation.** Every stub's position at any moment is a
 * function of its launch and the clock, so the vertex shader evaluates it straight from a handful
 * of attributes uploaded once. There is no state to step, nothing read back from the GPU and no
 * per-frame work on the main thread, which is the standard way to draw a fire-and-forget effect.
 *
 * **It is ballistic, with no air drag.** Linear drag looks a little more like paper, but a stub
 * under drag reaches the floor at a time with no closed form, and a burst that cannot say when it
 * ends cannot be made to stop. Here the landing time is a quadratic root, exact and cheap, which
 * is what lets the scene report a lifetime, the component stop its loop, and the test below prove
 * every stub lands. The flutter and the tumble do the work drag would have done for the eye.
 *
 * Everything is measured in `h`, the half-height of the camera's frame at the stub's own depth,
 * and gravity is in `h` per second squared. So the burst fills the frame the same way at every
 * depth and at every window size, depth shows itself in how large a stub is rather than in where
 * it goes, and the landing time comes out independent of both. The parallax that buys would cost
 * the single most useful property this has: that the whole burst settles at a known moment.
 */

/** Vertical field of view, in degrees. Everything in frame units is relative to this. */
export const FIELD_OF_VIEW = 42;

/** Half the frame's height at unit depth, so `h = HALF_VIEW * depth`. */
export const HALF_VIEW = Math.tan((FIELD_OF_VIEW / 2) * (Math.PI / 180));

/** How far in front of the camera stubs fly. The near ones are twice the size of the far ones. */
export const DEPTH = { nearest: 5, farthest: 11 } as const;

/** The cannons: just outside the bottom corners of the frame, below the edge and out of sight. */
export const LAUNCH = { x: 1.06, y: -1.18 } as const;

/**
 * Where a stub comes to rest, in frame heights from the middle: inside the bottom edge, so the
 * burst leaves a drift behind it rather than falling out of the page.
 *
 * It is a band and not a line, and that is the whole point. The floor is a share of the frame,
 * and a perspective camera puts the same share at the same height on screen whatever the depth —
 * so one floor for every stub laid the entire burst along a single pixel row, which looked like
 * a rendering fault rather than confetti coming to rest. Each stub gets its own, biased towards
 * the bottom, so the drift piles up the way settled paper does.
 */
export const FLOOR = { least: -0.88, most: -0.66 } as const;

/** How the floors are spread across the band. Above one, more stubs settle towards the bottom. */
export const FLOOR_BIAS = 1.6;

/** The furthest a stub ever has to climb, which is the throw that has to be able to reach it. */
export const LANDING_DROP = FLOOR.most - LAUNCH.y;

/** Frame heights per second squared. Tuned so the burst is over in about three seconds. */
export const GRAVITY = 2.4;

/** Frame heights per second, upward. The weakest barely clears the floor; the strongest leaves
 * the top of the frame and comes back, which is what a cannon looks like. */
export const RISE = { least: 2, most: 3.4 } as const;

/** Frame widths per second, inward. A stub crosses a good part of the frame before it lands. */
export const DRIFT = { least: 0.45, most: 1.25 } as const;

/** The swing of paper in air: a small sideways wobble, and the tumble is tied to its phase. */
export const FLUTTER = { reach: 0.075, rate: 5.5 } as const;

/** A cannon fires a stream, not a block, so launches are spread over this long. */
export const STAGGER = 0.45;

/** Radians per second about the stub's own vertical axis, which is what makes it flash edge-on. */
export const SPIN = { least: 1.6, most: 4.2 } as const;

/** Radians per second in the plane of the screen. Signed, so stubs turn both ways. */
export const ROLL = { least: -2.2, most: 2.2 } as const;

/**
 * The quad each stub is drawn on, in world units. Deliberately near square: the ticket inside it
 * is twice as wide as the quad is, because the signed distance function only fills part of its
 * height (`STUB_EXTENT`). A quad shaped like a ticket drew a sliver four times too long, which
 * on screen read as orange sticks rather than tickets, and `drawnAspect` is checked in the spec
 * so that cannot come back.
 */
export const QUAD = { width: 0.18, height: 0.171 } as const;

/** Per-stub size multiplier, so a burst is not one stencil repeated. */
export const SIZE = { least: 0.85, most: 1.6 } as const;

/**
 * How many stubs to throw. A burst has to read as a celebration whatever was bought, so it starts
 * at a crowd and grows with the order rather than counting it out: two tickets would be a
 * disappointment and fifty would be a blizzard.
 */
export const CROWD = { least: 150, most: 320, perTicket: 12 } as const;

/** A phone has a fraction of the pixels and the power, and a smaller frame to fill. */
export const PHONE_SHARE = 0.55;

export function stubCount(tickets: number, isPhone: boolean): number {
  const asked = CROWD.least + Math.max(0, tickets) * CROWD.perTicket;

  return Math.round(Math.min(asked, CROWD.most) * (isPhone ? PHONE_SHARE : 1));
}

/**
 * When a stub launched at `rise` reaches `floor`: the later root of
 * `y0 + rise·t - ½g·t² = floor`.
 *
 * The same expression is evaluated per frame in the vertex shader, with these constants written
 * into the shader source rather than copied into it, so the two cannot drift apart. The shader
 * never needs the floor itself — it simply stops the clock at the landing time, and the position
 * it has then is the floor by construction. The shape of the formula is written once in each
 * language; `RISE.least` clearing the highest floor is what keeps the root real, and the spec
 * insists on it.
 */
export function landingTime(rise: number, floor: number): number {
  return (rise + Math.sqrt(rise * rise - 2 * GRAVITY * (floor - LAUNCH.y))) / GRAVITY;
}

/**
 * A spin rate near `wanted` that leaves the stub face-on when it lands, by ending on a half turn.
 * Without this a good share of the drift would come to rest exactly edge-on and so invisible,
 * and the floor the burst leaves behind would look thinned out rather than settled.
 */
export function restingSpin(start: number, wanted: number, tLand: number): number {
  const halfTurns = Math.max(1, Math.round((start + wanted * tLand) / Math.PI));

  return (halfTurns * Math.PI - start) / tLand;
}

/**
 * The buyer's own order code, as a seed. The burst is then the same every time this order is
 * opened and different from the next buyer's, which is both nicer than one canned animation and
 * the only way a test can assert anything about the stubs an order actually gets.
 */
export function seedFrom(text: string): number {
  let hash = 2_166_136_261;

  for (let at = 0; at < text.length; at += 1) {
    hash ^= text.charCodeAt(at);
    hash = Math.imul(hash, 16_777_619);
  }

  return hash >>> 0;
}

/** mulberry32: small, fast and good enough for confetti, and the same numbers everywhere. */
export function randomFrom(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;

    let drawn = state;

    drawn = Math.imul(drawn ^ (drawn >>> 15), drawn | 1);
    drawn ^= drawn + Math.imul(drawn ^ (drawn >>> 7), drawn | 61);

    return ((drawn ^ (drawn >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export type Flight = {
  count: number;
  /** When the last stub comes to rest, in seconds. After this the scene never changes again. */
  lifetime: number;
  /** Per stub: which cannon (-1 or 1), rise, depth, launch delay. */
  launch: Float32Array;
  /** Per stub: spin at launch, spin rate, roll at launch, roll rate. */
  spin: Float32Array;
  /** Per stub: sideways speed, flutter phase, palette pick. */
  drift: Float32Array;
  /** Per stub: when it lands, and how large it is. */
  land: Float32Array;
};

/** One stub's values, in the order they are packed. Only the spec needs them one at a time. */
export type Stub = {
  side: number;
  rise: number;
  depth: number;
  delay: number;
  tLand: number;
  spinStart: number;
  spinRate: number;
};

/** A stub with the rest of what it was thrown with, before it is packed into the arrays. */
type ThrownStub = Stub & {
  roll: number;
  rollRate: number;
  speed: number;
  flutter: number;
  palette: number;
  size: number;
};

function between(random: () => number, least: number, most: number): number {
  return least + random() * (most - least);
}

/**
 * The whole burst, generated once. Stubs come out ordered from the farthest to the nearest,
 * which is what stands in for depth sorting: a single draw call cannot sort itself, and because
 * no stub ever changes its depth this one ordering stays correct for the entire flight.
 */
export function throwStubs(count: number, seed: number): Flight {
  const random = randomFrom(seed);
  const stubs: ThrownStub[] = [];

  for (let at = 0; at < count; at += 1) {
    const side = random() < 0.5 ? -1 : 1;
    const rise = between(random, RISE.least, RISE.most);
    const floor = FLOOR.least + (FLOOR.most - FLOOR.least) * random() ** FLOOR_BIAS;
    const tLand = landingTime(rise, floor);
    const spinStart = random() * Math.PI * 2;

    stubs.push({
      side,
      rise,
      depth: between(random, DEPTH.nearest, DEPTH.farthest),
      delay: random() * STAGGER,
      tLand,
      spinStart,
      spinRate: restingSpin(spinStart, between(random, SPIN.least, SPIN.most), tLand),
      roll: random() * Math.PI * 2,
      rollRate: between(random, ROLL.least, ROLL.most),
      // Inward, away from the cannon it left, so the two streams cross in the middle.
      speed: -side * between(random, DRIFT.least, DRIFT.most),
      flutter: random() * Math.PI * 2,
      palette: random(),
      size: between(random, SIZE.least, SIZE.most),
    });
  }

  stubs.sort((first, second) => second.depth - first.depth);

  const launch = new Float32Array(count * 4);
  const spin = new Float32Array(count * 4);
  const drift = new Float32Array(count * 3);
  const land = new Float32Array(count * 2);
  let lifetime = 0;

  stubs.forEach((stub, at) => {
    launch.set([stub.side, stub.rise, stub.depth, stub.delay], at * 4);
    spin.set([stub.spinStart, stub.spinRate, stub.roll, stub.rollRate], at * 4);
    drift.set([stub.speed, stub.flutter, stub.palette], at * 3);
    land.set([stub.tLand, stub.size], at * 2);
    // Read back out of the arrays rather than taken from the numbers above: the shader works in
    // single precision, and a lifetime a rounding short of the last stub's landing would stop
    // the loop one frame before the burst had finished.
    lifetime = Math.max(lifetime, (launch[at * 4 + 3] ?? 0) + (land[at * 2] ?? 0));
  });

  return { count, lifetime, launch, spin, drift, land };
}

/** The stubs as objects, for the spec. Reads the same arrays the shader is given. */
export function stubsOf({ count, launch, spin, land }: Flight): Stub[] {
  const stubs: Stub[] = [];

  for (let at = 0; at < count; at += 1) {
    stubs.push({
      side: launch[at * 4] ?? 0,
      rise: launch[at * 4 + 1] ?? 0,
      depth: launch[at * 4 + 2] ?? 0,
      delay: launch[at * 4 + 3] ?? 0,
      tLand: land[at * 2] ?? 0,
      spinStart: spin[at * 4] ?? 0,
      spinRate: spin[at * 4 + 1] ?? 0,
    });
  }

  return stubs;
}

/** Where a stub is, vertically, at `seconds` after the burst began. In frame heights. */
export function heightAt(stub: Stub, seconds: number): number {
  const flown = Math.min(Math.max(seconds - stub.delay, 0), stub.tLand);

  return LAUNCH.y + stub.rise * flown - 0.5 * GRAVITY * flown * flown;
}
