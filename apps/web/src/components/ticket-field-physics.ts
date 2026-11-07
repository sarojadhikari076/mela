/**
 * The physics behind the Pay button's field of ticket stubs (doc 14, decisions 343 and 344).
 *
 * Kept apart from the canvas so it can be asserted on without a browser, the same split as
 * `ticket-fall-flight.ts`. Everything here is pure, and one call is one **fixed** step of
 * `STEP_HZ`, so the field moves at the same speed on a 60Hz laptop and a 120Hz phone.
 *
 * **The model, and why it is this one.** The first version pushed stubs away from the pointer and
 * damped them linearly, which is how a particle toy behaves and not how paper does: everything
 * slid along the floor and nothing ever flew. A thin plate in air is dominated by three things
 * that were all missing.
 *
 * 1. **Air is a velocity field, and drag acts on motion *relative* to it.** A hand moving across
 *    a desk does not repel paper radially; it drags a pocket of air along with it and the paper
 *    goes where the air goes. `airAt` builds that field: a gust that follows the pointer, plus
 *    ambient turbulence, plus the vortex while a payment is running.
 * 2. **A flat plate's drag and lift depend on its angle to the flow.** Edge-on it slices; face-on
 *    it catches everything. Measured flat-plate data puts the drag coefficient near 2 when the
 *    plate faces the flow squarely and the lift coefficient at a peak of about 1.2 at 45°, going
 *    to zero at both 0° and 90°, which is what `COEFFICIENT_DRAG` and `COEFFICIENT_LIFT` are.
 *    Lift is what makes paper swoop and hang instead of falling like a stone.
 * 3. **The tumble is driven by rotation, not translation.** Work on freely falling plates finds
 *    the circulation dominated by a term proportional to the plate's own angular velocity rather
 *    than its forward speed, which is `ROTATIONAL_LIFT` here. Without it a plate finds one angle
 *    and holds it; with it, it flutters and flips the way a dropped ticket actually does.
 *
 * The ambient turbulence is **curl noise** (Bridson, Hourihan and Nordenstam, 2007): the velocity
 * is the curl of a smooth scalar potential, so the field has no sources or sinks and the stubs
 * cannot collect in a gutter, which is exactly what plain noise does to them.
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
  /**
   * Area over mass. A plate's whole character is this ratio — the same gust throws a light one
   * and barely moves a heavy one — and varying it is what stops thirty stubs moving as one.
   */
  lightness: number;
  /**
   * How far back into the button this stub lies, 0 at the front edge and 1 at the horizon. It
   * decides where its floor is, how big it is drawn and how much light reaches it, which is what
   * makes the inside of the button a space with a floor rather than a strip with things on it.
   */
  depth: number;
  /**
   * Where this stub lies when nothing has touched it. The floor is very slightly dished, so a
   * field that has been swept to one end crawls back over a second or two instead of staying
   * emptied — a button people hover a hundred times has to look the same on the hundredth.
   */
  home: number;
  /** Fixed per stub, so each keeps its own place in the vortex and its own size. */
  seed: number;
};

export type Box = { width: number; height: number };

/** A velocity, in pixels per second where it describes air and per step where it describes a stub. */
export type Velocity = { vx: number; vy: number };

/** What the pointer is doing, in the button's own coordinates and in units of one step. */
export type Wind = { x: number; y: number; vx: number; vy: number; inside: boolean };

export type FieldState = 'ready' | 'working' | 'failed';

/** One call to `stepStubs` is this long. The caller runs as many as real time has earned. */
export const STEP_HZ = 60;

const GRAVITY = 0.42;
/**
 * Turns a coefficient and a speed into an acceleration. Set from the fall we want: a stub face-on
 * to the air has a drag coefficient of 2, so a terminal velocity of 1.5px a step needs
 * `GRAVITY / (2 * 1.5²)`. Anything papery is slow, and this is what makes it so.
 */
const AERO = 0.093;
/** Skin drag edge-on, where the plate presents almost nothing to the flow. */
const EDGE_DRAG = 0.1;
/** Peak lift coefficient, at 45° to the flow. Measured flat-plate data puts it near this. */
const PEAK_LIFT = 1.2;
/**
 * The circulation a spinning plate carries, which is what makes it flutter rather than glide.
 * `spin * speed` is already an acceleration in these units, so this is just how much of it counts.
 */
const ROTATIONAL_LIFT = 0.18;
/**
 * How hard the flow twists a plate that is not edge-on to it. Sized from the tumble we want: at a
 * typical two pixels a step and half a turn of attack, this reaches a spin of a few tenths of a
 * radian a step over a couple of dozen steps, which is a visible flip rather than a blur.
 */
const TORQUE = 0.01;
/** A plate cannot spin forever; this is the air resisting it, quadratic like everything else. */
const SPIN_DRAG = 0.3;
/**
 * Nothing in a 64px button has any business moving faster than this. Aerodynamics is a feedback
 * loop — force turns the plate, the turn changes the force — and a loop with no ceiling can run
 * away in one bad step and put a stub through the wall.
 */
const MAX_SPEED = 4.2;
const MAX_SPIN = 0.6;
/**
 * The suction over a stub lying flat, and the twist that peels its leading edge off the floor.
 *
 * Without these the field is right and dull: a stub lying flat is edge-on to a gust running over
 * it, so the plate model above gives it almost nothing, and it scuffs sideways. That is also true
 * of paper on a desk, which does not leap when a hand passes — until the flow over the top, being
 * faster than the still air beneath, lifts the front edge enough for it to catch. These two put
 * that back, and everything after the first moment is ordinary aerodynamics again.
 */
/*
 * Sized against gravity rather than by eye: a pointer crossing the field puts about nine pixels a
 * step of air over a stub, and `PEEL_LIFT * across²` has to beat the 0.42 pulling it down by
 * enough to matter. At a third of this the two cancelled almost exactly and nothing ever left the
 * floor, which is the kind of thing that looks like a taste problem and is really an arithmetic
 * one.
 */
const PEEL_LIFT = 0.032;
const PEEL_TORQUE = 0.0062;
const EDGE = 6;
/**
 * The floor, seen in perspective: its front edge and its horizon, as shares of the button's own
 * height so the space works at 44px as well as at 64. A stub lies between the two by its `depth`.
 *
 * `.ticket-floor` in `globals.css` paints the same two lines — lit along the front edge, falling
 * away into the dark at the horizon — so these numbers and that gradient have to agree or the
 * stubs rest on nothing.
 */
export const FLOOR_NEAR = 0.07;
export const FLOOR_FAR = 0.44;
/**
 * The camera's focal length, in the same units as `depth`. Smaller is a wider lens and a more
 * dramatic recession; this is about as strong as a 64px-tall box can carry before the far row
 * disappears.
 */
const FOCAL = 1.15;
/**
 * How squashed a stub lying flat on the floor is. Seen from a low camera, a ticket on the ground
 * is a sliver, not a rectangle — this is the single thing that stops them reading as cards
 * standing upright and facing the reader.
 */
export const LYING_FLAT = 0.6;
/** Below this, a stub lying on the floor is asleep and stops being given gravity. */
const REST_SPEED = 0.2;
/**
 * How strongly the dish pulls a stub back to where it started. Deliberately weaker than the rest
 * threshold at short range, so the homing fades out and the field still falls asleep rather than
 * creeping forever.
 */
const HOMING = 0.0025;
/** Ambient air, so a field at rest is not perfectly dead. Small enough to never lift anything. */
const AMBIENT = 0.22;
/** How far the pointer's gust reaches, as a fraction of the button's height. */
const GUST_REACH = 1.1;
/** How much of the pointer's own speed the air it drags ends up carrying. */
const GUST_STRENGTH = 0.78;
/**
 * The fastest the air is ever allowed to move, in pixels a step. A flick across a trackpad can
 * report a hundred pixels between two events, and air that fast pins every stub against the far
 * wall in a heap — which is not wind, it is a shove.
 */
const GUST_CEILING = 12;
/**
 * How much of the gust is carried sideways. A hand does not push a room of air along in front of
 * it; most of what it leaves is a wake. Pushing straight transports the whole field into the far
 * wall, which is both less true and much worse to look at.
 */
const GUST_SIDEWAYS = 0.5;
/** The wake itself: air turning around the pointer, which lifts and tumbles instead of shoving. */
const GUST_SWIRL = 0.5;
/** Below this, nothing on screen is moving enough to be worth another frame. */
export const AT_REST = 0.9;

/** A whole-number pseudo-random from an integer, so a field is the same every time it is built. */
function noise(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43_758.545_3;

  return x - Math.floor(x);
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Smooth value noise. Cheap, and smooth is all curl noise asks of a potential. */
function valueNoise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  const corner = (ix: number, iy: number) => noise(ix * 57 + iy * 131);
  const top = corner(x0, y0) + (corner(x0 + 1, y0) - corner(x0, y0)) * fx;
  const bottom = corner(x0, y0 + 1) + (corner(x0 + 1, y0 + 1) - corner(x0, y0 + 1)) * fx;

  return top + (bottom - top) * fy;
}

/**
 * Ambient turbulence as the curl of a scalar potential, which in two dimensions is
 * `(∂ψ/∂y, -∂ψ/∂x)`. The curl of anything is divergence-free, so the field has no sinks for the
 * stubs to pile up in — the whole point of Bridson's method over plain noise.
 */
function turbulence(x: number, y: number, time: number): Velocity {
  const scale = 0.035;
  const step = 1.5;
  const at = (px: number, py: number) => valueNoise(px * scale, py * scale + time * 0.25);

  return {
    vx: ((at(x, y + step) - at(x, y - step)) / (2 * step)) * AMBIENT * 120,
    vy: (-(at(x + step, y) - at(x - step, y)) / (2 * step)) * AMBIENT * 120,
  };
}

/**
 * The air at a point: still by default, dragged along by a moving pointer, and turning as a
 * vortex while a payment is in flight.
 *
 * The vortex is a field rather than a destination. Pulling each stub towards a place on a circle
 * made them march in formation; giving the air a rotation and letting drag carry them means they
 * find their own radius, lag, overshoot and tumble, which is what a tornado of paper looks like.
 */
type AirAtArgs = {
  x: number;
  y: number;
  box: Box;
  state: FieldState;
  wind: Wind;
  /** Seconds since the field started; only the turbulence and the vortex read it. */
  time: number;
};

function airAt({ x, y, box, state, wind, time }: AirAtArgs): Velocity {
  const drift = turbulence(x, y, time);
  let vx = drift.vx;
  let vy = drift.vy;

  if (state === 'working') {
    const middle = { x: box.width / 2, y: box.height / 2 };
    const dx = x - middle.x;
    const dy = (y - middle.y) * 2.1;
    const radius = Math.hypot(dx, dy) + 1;
    /*
     * Fastest partway out and calmer at the eye, the way a real vortex is. The scale is set by
     * what it takes to hold a stub up: drag balances gravity at about 1.5px a step, so the air
     * has to move on the order of 150px a second for anything to leave the floor at all.
     */
    const strength = (220 * Math.min(radius / 24, 1)) / Math.max(radius / 24, 1);

    vx += (-dy / radius) * strength - (dx / radius) * strength * 0.25;
    vy += (dx / radius) * strength * 0.42 - (dy / radius) * strength * 0.25;
  }

  if (wind.inside) {
    const reach = box.height * GUST_REACH;
    const away = Math.hypot(x - wind.x, y - wind.y);
    const falloff = Math.exp(-((away / reach) ** 2) * 2.2);

    const pointerSpeed = Math.hypot(wind.vx, wind.vy);
    const limited = pointerSpeed > GUST_CEILING ? GUST_CEILING / pointerSpeed : 1;

    const carried = limited * GUST_STRENGTH * falloff * 60;

    vx += wind.vx * carried * GUST_SIDEWAYS;
    vy += wind.vy * carried;

    const dx = x - wind.x;
    const dy = y - wind.y;
    const spread = Math.hypot(dx, dy) + 8;
    const swirl = pointerSpeed * limited * GUST_SWIRL * falloff * 60;

    vx += (-dy / spread) * swirl;
    vy += (dx / spread) * swirl;
  }

  return { vx, vy };
}

/**
 * A fresh field, lying on the floor. They start settled because that is what the button says
 * before anyone touches it: tickets, waiting to be bought.
 */
export function createStubs(count: number, box: Box): Stub[] {
  // Sorted back to front, so painting them in order puts the near ones over the far ones.
  return Array.from({ length: count }, (_, n) => {
    const seed = noise(n + 1);
    /*
     * Sized against the button rather than fixed. The same stubs that sit comfortably on a 64px
     * floor crowd the label on a 44px one, because the floor is a share of the height and the
     * tickets were not.
     */
    const width = (20 + (n % 4) * 3) * (box.height / 64);

    return {
      width,
      height: width * 0.6,
      x: EDGE + noise(n + 101) * (box.width - EDGE * 2),
      home: EDGE + noise(n + 101) * (box.width - EDGE * 2),
      y: 0,
      vx: 0,
      vy: 0,
      angle: (seed - 0.5) * 0.5,
      spin: 0,
      depth: noise(n + 419),
      // A spread of about two to one, so the same gust sorts them instead of moving them as one.
      lightness: 0.7 + noise(n + 307) * 0.7,
      seed,
    };
  })
    .sort((a, b) => b.depth - a.depth)
    .map((stub) => ({ ...stub, y: restingY(stub, box) }));
}

/**
 * One plate in one flow. Drag opposes the relative wind and grows with how square the plate is to
 * it; lift acts across the flow and peaks at 45°; the plate's own spin adds circulation; and the
 * force does not act through the middle, so it twists the plate as well as moving it.
 */
function aerodynamics(stub: Stub, air: Velocity): void {
  const relativeX = stub.vx - air.vx / STEP_HZ;
  const relativeY = stub.vy - air.vy / STEP_HZ;
  const speed = Math.hypot(relativeX, relativeY);

  if (speed < 0.0001) {
    return;
  }

  const flowX = relativeX / speed;
  const flowY = relativeY / speed;
  // The plate's own axes: along its length, and square to its face.
  const alongX = Math.cos(stub.angle);
  const alongY = Math.sin(stub.angle);
  const faceX = -alongY;
  const faceY = alongX;
  // How square the plate is to the flow, and how edge-on: sin and cos of the angle of attack.
  const square = faceX * flowX + faceY * flowY;
  const edgeOn = alongX * flowX + alongY * flowY;

  const dragCoefficient = EDGE_DRAG + 2 * square * square;
  // `sin(2a)`, which peaks at 45° and vanishes both edge-on and face-on, as the data says.
  const liftCoefficient = PEAK_LIFT * 2 * square * edgeOn;

  const scale = AERO * stub.lightness * speed * speed;
  const dragX = -flowX * dragCoefficient * scale;
  const dragY = -flowY * dragCoefficient * scale;
  // Lift is square to the flow, not to the plate.
  const liftX = -flowY * liftCoefficient * scale;
  const liftY = flowX * liftCoefficient * scale;
  // The circulation a spinning plate carries, across the flow. This is the flutter.
  const magnus = ROTATIONAL_LIFT * stub.spin * speed * stub.lightness;

  stub.vx += dragX + liftX - flowY * magnus;
  stub.vy += dragY + liftY + flowX * magnus;

  // The force lands ahead of the middle, so it twists the plate towards presenting its face.
  stub.spin += -TORQUE * square * edgeOn * speed * speed * stub.lightness;
  stub.spin -= SPIN_DRAG * stub.spin * Math.abs(stub.spin);
}

/**
 * The first moment, for a stub still lying on the floor: the air running over it sucks it up and
 * twists its leading edge into the flow. Once it is tipped, `aerodynamics` has an angle of attack
 * to work with and takes over.
 */
function peel(stub: Stub, box: Box, air: Velocity): void {
  if (stub.y < restingY(stub, box) - 1) {
    return;
  }

  const across = Math.hypot(air.vx, air.vy) / STEP_HZ;

  if (across < 0.5) {
    return;
  }

  // Which edge lifts depends on which way the air is running; still air peels nothing, but the
  // guard above has already returned by then, so the fallback is only ever a formality.
  const leading = air.vx === 0 ? 1 : Math.sign(air.vx);

  stub.vy -= PEEL_LIFT * across * across * stub.lightness;
  stub.spin += PEEL_TORQUE * leading * across * stub.lightness;
}

/**
 * A pinhole camera's scale at a given distance: `focal / (focal + distance)`. Linear shrinking
 * looks like a drawing of perspective; this is perspective, and it is what bunches the far rows
 * together and spreads the near ones apart without anything else having to know about it.
 */
export function scaleFor(stub: Stub): number {
  return FOCAL / (FOCAL + stub.depth);
}

/**
 * Where the floor is at a stub's distance. The same camera, so the gap between the first row and
 * the second is larger than between the ninth and the tenth — which is the whole of why a floor
 * reads as receding rather than as a list.
 */
function floorAt(stub: Stub, box: Box): number {
  const near = box.height * (1 - FLOOR_NEAR);
  const far = box.height * (1 - FLOOR_FAR);
  const reach = (1 - scaleFor(stub)) / (1 - FOCAL / (FOCAL + 1));

  return near + (far - near) * reach;
}

/** The centre a stub settles at: its bottom edge on the floor, at its own distance. */
export function restingY(stub: Stub, box: Box): number {
  return floorAt(stub, box) - (stub.height * scaleFor(stub) * LYING_FLAT) / 2;
}

/**
 * How far a stub is off its own floor, from nothing to fully airborne. The drawing uses it to
 * stand a stub up out of the foreshortening as it leaves the ground.
 */
export function liftOf(stub: Stub, box: Box): number {
  return Math.max(0, Math.min(1, (restingY(stub, box) - stub.y) / 16));
}

/**
 * A stub lying still on the floor, which neither gravity nor the air needs to touch. All three of
 * its motions have to be exactly nothing: a stub kept awake by a sliding `vx` nobody was damping
 * is how the field went on asking for frames forever.
 */
function isAsleep(stub: Stub, box: Box): boolean {
  return stub.y >= restingY(stub, box) - 0.25 && stub.vx === 0 && stub.vy === 0 && stub.spin === 0;
}

/**
 * A stub on the floor: it lands, it is rubbed along by the ground, and it lies flat — the way
 * paper settles rather than standing on edge. Runs every step it is down there, not only on the
 * step it arrives, or nothing would ever slow it down once it stopped bouncing.
 */
function settle(stub: Stub, box: Box): void {
  const floor = restingY(stub, box);

  if (stub.y < floor) {
    return;
  }

  if (stub.y > floor) {
    stub.y = floor;
    stub.vy *= -0.18;
  }

  stub.vx += (stub.home - stub.x) * HOMING;
  stub.vx *= 0.75;
  stub.spin *= 0.6;

  // Only lie it flat once it has actually given up. Flattening a stub the air is still working on
  // would undo `peel` every step and nothing would ever take off.
  if (Math.abs(stub.vx) < 1 && Math.abs(stub.spin) < 0.05) {
    stub.angle += (Math.round(stub.angle / Math.PI) * Math.PI - stub.angle) * 0.18;
  }

  if (Math.abs(stub.vy) < REST_SPEED) {
    stub.vy = 0;
  }

  if (Math.abs(stub.vx) < REST_SPEED) {
    stub.vx = 0;
  }

  if (Math.abs(stub.spin) < 0.01) {
    stub.spin = 0;
  }
}

/**
 * Keeps a stub inside the button, so none is ever drawn half outside the ticket. The floor is
 * handled here too, because while the vortex is running `land` is not called and nothing else
 * would stop a stub sinking out of the bottom.
 */
function contain(stub: Stub, box: Box): void {
  /*
   * A wall does not just stop a ticket, it spills it: some of the speed it had goes sideways and
   * into a spin. Without that they stack against the edge in a heap, and thirty translucent
   * stubs in a heap is a white blob.
   */
  const spill = (stub: Stub) => {
    stub.vy -= Math.abs(stub.vx) * 0.45;
    stub.spin += (stub.seed - 0.5) * 0.25;
  };

  if (stub.x < EDGE) {
    stub.x = EDGE;
    stub.vx = Math.abs(stub.vx) * 0.5;
    spill(stub);
  }

  if (stub.x > box.width - EDGE) {
    stub.x = box.width - EDGE;
    stub.vx = -Math.abs(stub.vx) * 0.5;
    spill(stub);
  }

  if (stub.y < 4) {
    stub.y = 4;
    stub.vy = Math.abs(stub.vy) * 0.4;
  }

  const floor = restingY(stub, box);

  if (stub.y > floor) {
    stub.y = floor;
    stub.vy = Math.min(stub.vy, 0);
  }
}

/** Holds the feedback loop inside the range the constants above were sized for. */
function clamp(stub: Stub): void {
  const speed = Math.hypot(stub.vx, stub.vy);

  if (speed > MAX_SPEED) {
    stub.vx = (stub.vx / speed) * MAX_SPEED;
    stub.vy = (stub.vy / speed) * MAX_SPEED;
  }

  stub.spin = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, stub.spin));
}

/**
 * One fixed step of `STEP_HZ`. `time` is seconds since the field started, and is only read by the
 * turbulence and the vortex, so two fields given the same time agree with each other.
 */
export function stepStubs(
  stubs: Stub[],
  box: Box,
  state: FieldState,
  wind: Wind,
  time: number,
): void {
  for (const stub of stubs) {
    const asleep = state !== 'working' && isAsleep(stub, box) && !wind.inside;

    if (!asleep) {
      if (state !== 'working') {
        stub.vy += GRAVITY;
      }

      const air = airAt({ x: stub.x, y: stub.y, box, state, wind, time });

      peel(stub, box, air);
      aerodynamics(stub, air);
    }

    clamp(stub);
    stub.x += stub.vx;
    stub.y += stub.vy;
    stub.angle += stub.spin;

    if (state !== 'working') {
      settle(stub, box);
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
