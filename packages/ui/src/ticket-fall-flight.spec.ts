import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { drawnAspect } from './stub-sdf.js';
import {
  CROWD,
  DEPTH,
  FLOOR,
  GRAVITY,
  LANDING_DROP,
  QUAD,
  RISE,
  heightAt,
  landingTime,
  restingSpin,
  seedFrom,
  stubCount,
  stubsOf,
  throwStubs,
} from './ticket-fall-flight.js';

/**
 * The burst is drawn entirely in a shader, so almost nothing about it can be seen by types, and
 * a browser test can only say that a canvas exists. What matters about it is arithmetic, and
 * this is where that arithmetic is held to its promises:
 *
 * 1. **Every stub lands.** The flight is a quadratic, and a quadratic with no real root is a
 *    stub that climbs out of the frame and never comes back.
 * 2. **The burst ends, and soon.** The whole claim that this is safe to put on a page a buyer
 *    leaves open rests on the lifetime being finite and short.
 * 3. **The shader is given the same numbers.** The flight is written twice, once here and once
 *    in GLSL, and the shader interpolating these constants is what stops the two drifting apart.
 */

/** Someone who asked for less movement gets no burst at all, so no lifetime is spent on them. */
const LONGEST_BURST = 4;
const SHORTEST_BURST = 2;

const ORDER = 'ME-4K7QX2';

describe('one stub thrown', () => {
  it('is launched hard enough to reach the highest floor in the band', () => {
    // The root is real only while this holds. Lower the weakest throw, or raise gravity, and
    // every stub below the line would climb, stop and hang there for the life of the page.
    expect(RISE.least * RISE.least).toBeGreaterThan(2 * GRAVITY * LANDING_DROP);
  });

  it('lands exactly on the floor it was given, whatever it was thrown at', () => {
    fc.assert(
      fc.property(
        fc.double({ min: RISE.least, max: RISE.most, noNaN: true }),
        fc.double({ min: FLOOR.least, max: FLOOR.most, noNaN: true }),
        (rise, floor) => {
          const tLand = landingTime(rise, floor);
          const stub = {
            side: 1,
            rise,
            depth: DEPTH.nearest,
            delay: 0,
            tLand,
            spinStart: 0,
            spinRate: 0,
          };

          expect(tLand).toBeGreaterThan(0);
          expect(heightAt(stub, tLand)).toBeCloseTo(floor, 8);
        },
      ),
    );
  });

  it('stays where it landed, for as long as the page is open', () => {
    const tLand = landingTime(RISE.most, FLOOR.most);
    const stub = {
      side: 1,
      rise: RISE.most,
      depth: 7,
      delay: 0.2,
      tLand,
      spinStart: 0,
      spinRate: 0,
    };

    expect(heightAt(stub, 60)).toBe(heightAt(stub, tLand + stub.delay));
    expect(heightAt(stub, 3_600)).toBe(heightAt(stub, tLand + stub.delay));
  });

  it('is thrown higher the harder it is thrown, and stays up longer for it', () => {
    fc.assert(
      fc.property(fc.double({ min: RISE.least, max: RISE.most - 0.1, noNaN: true }), (rise) => {
        expect(landingTime(rise + 0.1, FLOOR.least)).toBeGreaterThan(
          landingTime(rise, FLOOR.least),
        );
      }),
    );
  });

  it('comes to rest face-on, so the drift it leaves can be seen', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
        fc.double({ min: 1.6, max: 4.2, noNaN: true }),
        fc.double({ min: RISE.least, max: RISE.most, noNaN: true }),
        (start, wanted, rise) => {
          const tLand = landingTime(rise, FLOOR.least);
          const landed = start + restingSpin(start, wanted, tLand) * tLand;

          // The shader squashes a stub by the cosine of its spin, so a stub resting on an odd
          // quarter turn is edge-on and invisible. Every one of them has to land flat.
          expect(Math.abs(Math.cos(landed))).toBeCloseTo(1, 10);
        },
      ),
    );
  });
});

describe('the shape on screen', () => {
  it('is a ticket and not a sliver', () => {
    // The quad is not the ticket: the distance function fills less than a third of the quad's
    // height and most of its width, so the two multiply. Shaping the quad like a ticket draws
    // something four times too long, and a screen full of them reads as orange sticks.
    expect(drawnAspect(QUAD)).toBeGreaterThan(1.8);
    expect(drawnAspect(QUAD)).toBeLessThan(2.6);
  });
});

describe('a whole burst', () => {
  const flight = throwStubs(stubCount(2, false), seedFrom(ORDER));
  const stubs = stubsOf(flight);

  it('is over in a few seconds', () => {
    expect(flight.lifetime).toBeGreaterThan(SHORTEST_BURST);
    expect(flight.lifetime).toBeLessThan(LONGEST_BURST);
  });

  it('has every stub down by the time it says it is over', () => {
    const late = stubs.filter(({ delay, tLand }) => delay + tLand > flight.lifetime);

    expect(late).toEqual([]);
    expect(stubs.every(({ tLand }) => Number.isFinite(tLand) && tLand > 0)).toBe(true);
  });

  it('is ordered from the farthest stub to the nearest', () => {
    // A single draw call cannot sort itself, and this ordering is what stands in for sorting.
    // It stays correct for the whole flight only because no stub ever changes its depth.
    const depths = stubs.map(({ depth }) => depth);

    expect([...depths].sort((first, second) => second - first)).toEqual(depths);
  });

  it('fires from both cannons', () => {
    const left = stubs.filter(({ side }) => side < 0).length;

    expect(left).toBeGreaterThan(flight.count * 0.3);
    expect(left).toBeLessThan(flight.count * 0.7);
  });

  it('belongs to the order that bought it', () => {
    const again = throwStubs(stubCount(2, false), seedFrom(ORDER));
    const somebodyElse = throwStubs(stubCount(2, false), seedFrom('ME-9ZZZZZ'));

    expect([...again.launch]).toEqual([...flight.launch]);
    expect([...somebodyElse.launch]).not.toEqual([...flight.launch]);
  });

  it('hands the shader an attribute for every stub', () => {
    expect(flight.launch).toHaveLength(flight.count * 4);
    expect(flight.spin).toHaveLength(flight.count * 4);
    expect(flight.drift).toHaveLength(flight.count * 3);
    expect(flight.land).toHaveLength(flight.count * 2);
  });
});

describe('how big a burst an order gets', () => {
  it('is a crowd even for one ticket, and never a blizzard', () => {
    expect(stubCount(1, false)).toBeGreaterThanOrEqual(CROWD.least);
    expect(stubCount(1_000, false)).toBe(CROWD.most);
  });

  it('grows with the order', () => {
    expect(stubCount(6, false)).toBeGreaterThan(stubCount(2, false));
  });

  it('asks a phone for less', () => {
    expect(stubCount(4, true)).toBeLessThan(stubCount(4, false));
  });

  it('is never negative, however odd the order', () => {
    expect(stubCount(-5, false)).toBe(CROWD.least);
  });
});

describe('the shader', () => {
  const SCENE = readFileSync(
    fileURLToPath(new URL('./ticket-fall-scene.ts', import.meta.url)),
    'utf8',
  );
  const shader = SCENE.slice(
    SCENE.indexOf('const VERTEX_SHADER'),
    SCENE.indexOf('const FRAGMENT_SHADER'),
  );

  it.each([
    'glsl(HALF_VIEW)',
    'glsl(GRAVITY)',
    'glsl(LAUNCH.x)',
    'glsl(LAUNCH.y)',
    'glsl(FLUTTER.reach)',
    'glsl(FLUTTER.rate)',
    'glsl(QUAD.width)',
    'glsl(QUAD.height)',
  ])('is given %s rather than a number typed into it', (constant) => {
    // The flight is written twice, once in TypeScript above and once in GLSL. Interpolating the
    // constants is what keeps the two halves in step: tune gravity here and the shader tunes
    // with it, rather than the burst quietly landing somewhere the maths says it did not.
    expect(shader).toContain(`\${${constant}}`);
  });
});
