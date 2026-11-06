import {
  type Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three';

import { isLightPage, resolveColour } from './scene-palette.js';
import { STUB_SDF } from './stub-sdf.js';
import {
  DEPTH,
  FIELD_OF_VIEW,
  FLUTTER,
  GRAVITY,
  HALF_VIEW,
  LAUNCH,
  QUAD,
  stubCount,
  seedFrom,
  throwStubs,
} from './ticket-fall-flight.js';

/**
 * The moment the tickets are bought: two cannons fire a burst of ticket stubs across the screen,
 * they tumble, and they settle into a drift along the bottom of the page.
 *
 * It is confetti made of the thing that was actually bought. The stub is the storefront's own
 * shape — the same signed distance the hero field's crowd is drawn with, and the same notched
 * outline the printed ticket has — so the celebration is the product rather than party streamers
 * borrowed from a library.
 *
 * Three things make it production work rather than a toy:
 *
 * - **It ends, provably.** The flight is closed-form and ballistic, so the moment the last stub
 *   lands is arithmetic (`ticket-fall-flight`). The scene reports it, the caller stops its loop,
 *   and what is left on screen is a still drift. A celebration that never stops is a tab that
 *   never stops spending a battery, on a page a buyer may leave open.
 * - **It costs one draw call.** One instanced quad, one shader, no per-frame work on the main
 *   thread and nothing read back from the GPU.
 * - **It is the buyer's own.** The order code seeds the burst, so the stubs are the same every
 *   time that order is opened, different from the next buyer's, and the spec can assert on the
 *   stubs a given order actually gets.
 */

/** Retina costs four times the pixels for a few hundred small soft quads. */
const MAX_PIXEL_RATIO = 1.75;

/**
 * How solid the stubs are, per page. The hero field shows less of itself on white because it is
 * a background; this is paper in the air, and a translucent sheet over white is just a pale
 * smudge, so the light page gets the solid one and the dark page keeps a little air.
 */
const WEIGHT = { light: 1, dark: 0.92 } as const;

/** The swing turns the stub as well as moving it, which is what makes paper look like paper. */
const FLUTTER_TURN = 6;

/** A number GLSL will accept: never an integer, whatever the constant happens to be. */
const glsl = (value: number) => value.toFixed(5);

const VERTEX_SHADER = /* glsl */ `
  attribute vec4 aLaunch;
  attribute vec4 aSpin;
  attribute vec3 aDrift;
  attribute vec2 aLand;

  uniform float uTime;
  uniform float uSpread;

  varying vec2 vQuad;
  varying float vFacing;
  varying float vHaze;
  varying float vPalette;

  void main() {
    // The frame's half-height at this stub's depth. Everything the flight is written in is a
    // multiple of it, so the burst fills the frame the same way however far back a stub is.
    float h = ${glsl(HALF_VIEW)} * aLaunch.z;

    // A cannon fires a stream, not a block, so each stub has its own moment to leave.
    float waited = uTime - aLaunch.w;
    float alive = step(0.0, waited);
    // Clamped at the landing time: after it, every term below is frozen at the resting pose.
    float t = clamp(waited, 0.0, aLand.x);

    // The same quadratic as landingTime() in ticket-fall-flight, with the same constants.
    float y = h * (${glsl(LAUNCH.y)} + aLaunch.y * t - 0.5 * ${glsl(GRAVITY)} * t * t);
    float wobble = ${glsl(FLUTTER.reach)} * sin(${glsl(FLUTTER.rate)} * t + aDrift.y);
    float x = h * uSpread * (aLaunch.x * ${glsl(LAUNCH.x)} + aDrift.x * t + wobble);

    vec3 centre = vec3(x, y, -aLaunch.z);

    // Two turns: one about the stub's own upright axis, which foreshortens it to nothing and
    // back as it tumbles, and one in the plane of the screen. The swing feeds the first, so the
    // stub turns because it is swinging rather than in spite of it.
    float spin = aSpin.x + aSpin.y * t + wobble * ${glsl(FLUTTER_TURN)};
    float roll = aSpin.z + aSpin.w * t;

    vec2 corner = position.xy * vec2(${glsl(QUAD.width)}, ${glsl(QUAD.height)}) * aLand.y * alive;

    corner.x *= cos(spin);

    vec2 turned = vec2(
      corner.x * cos(roll) - corner.y * sin(roll),
      corner.x * sin(roll) + corner.y * cos(roll)
    );

    vQuad = position.xy * 2.0;
    vFacing = abs(cos(spin));
    // The far stubs sit back into the page, so the burst has air in it.
    vHaze = 1.0 - smoothstep(${glsl(DEPTH.nearest)}, ${glsl(DEPTH.farthest + 3)}, aLaunch.z);
    vPalette = aDrift.z;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(centre + vec3(turned, 0.0), 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform vec3 uAccent;
  uniform vec3 uNeutral;
  uniform float uWeight;

  varying vec2 vQuad;
  varying float vFacing;
  varying float vHaze;
  varying float vPalette;

  ${STUB_SDF}

  void main() {
    float distance = stub(vQuad);
    float shape = 1.0 - smoothstep(-fwidth(distance), fwidth(distance), distance);

    if (shape * vHaze < 0.01) {
      discard;
    }

    // Mostly the brand colour, in light and shade, with a few in the one grey that reads on
    // either page. Deliberately not a rainbow: the burst belongs to this organiser's event.
    // Shades around the brand colour rather than above it: brightening every stub was what
    // turned the drift pink on a white page instead of leaving it the organiser's red.
    vec3 paper = mix(uAccent * (0.78 + vPalette * 0.44), uNeutral, step(0.82, vPalette));
    // A stub turned edge-on catches less, which is the whole reason tumbling paper sparkles.
    vec3 colour = paper * (0.68 + 0.32 * vFacing);

    gl_FragColor = vec4(colour, shape * vHaze * uWeight * (0.6 + 0.4 * vFacing));
  }
`;

export type TicketFall = {
  /** When the last stub lands. After this the scene is a still, so the caller can stop drawing. */
  lifetime: number;
  /** Re-reads the palette, for when the page changes between light and dark. */
  retheme: () => void;
  /** Draws one frame at `seconds` into the burst. The caller owns the clock. */
  render: (seconds: number) => void;
  resize: () => void;
  dispose: () => void;
};

export type TicketFallOptions = {
  canvas: HTMLCanvasElement;
  /** The element the canvas fills, which is also where the colours are read from. */
  host: HTMLElement;
  /** The order code. It seeds the burst, so this order's stubs are its own and repeatable. */
  seed: string;
  /** How many tickets were bought. A bigger order gets a bigger burst, within reason. */
  tickets: number;
};

function weightFor(page: Color): number {
  return isLightPage(page) ? WEIGHT.light : WEIGHT.dark;
}

/** Builds the burst. Returns null when the browser has no WebGL, so the page keeps its own. */
export function createTicketFall({
  canvas,
  host,
  seed,
  tickets,
}: TicketFallOptions): TicketFall | null {
  // Probed on a canvas of its own: the first `getContext` on an element fixes its attributes for
  // good, and three.js has to be the one making that call on the real canvas, or the burst would
  // paint opaque black over the page instead of letting it through.
  if (!document.createElement('canvas').getContext('webgl2')) {
    return null;
  }

  // Not wrapped in a try/catch. A browser without WebGL is handled above; anything else going
  // wrong here is a bug in this file, and a bug that silently blanks a background is never found.
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: 'low-power',
  });

  renderer.setClearAlpha(0);

  const isPhone = host.clientWidth < 640;
  const flight = throwStubs(stubCount(tickets, isPhone), seedFrom(seed));
  const geometry = new InstancedBufferGeometry();

  geometry.instanceCount = flight.count;
  // Per-vertex, not per-instance: these six corners are the same quad for every stub.
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
      3,
    ),
  );
  geometry.setAttribute('aLaunch', new InstancedBufferAttribute(flight.launch, 4));
  geometry.setAttribute('aSpin', new InstancedBufferAttribute(flight.spin, 4));
  geometry.setAttribute('aDrift', new InstancedBufferAttribute(flight.drift, 3));
  geometry.setAttribute('aLand', new InstancedBufferAttribute(flight.land, 2));

  const uniforms = {
    uTime: { value: 0 },
    uSpread: { value: 1 },
    uAccent: { value: resolveColour(host, '--accent', '#e5484d') },
    // `--muted` rather than a surface step: it is the one grey the preset keeps readable against
    // both pages, so a few plain stubs show on near-black and on white with no second palette.
    uNeutral: { value: resolveColour(host, '--muted', '#8b8b8b') },
    uWeight: { value: weightFor(resolveColour(host, '--background', '#000000')) },
  };

  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    // A stub turning past edge-on shows its back, and the two sides draw in one pass because
    // nothing here needs them sorted against each other.
    side: DoubleSide,
    forceSinglePass: true,
  });

  const mesh = new Mesh(geometry, material);

  // One mesh standing in for hundreds of stubs: three.js cannot usefully bound it, and culling
  // it would mean the whole burst vanishing at once.
  mesh.frustumCulled = false;

  const scene = new Scene();

  scene.add(mesh);

  // Looking straight down -Z from the origin, so the burst crosses the frame rather than the
  // ground: this is the air above a crowd, not the floor the hero field stands on.
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, DEPTH.farthest + 4);

  function resize() {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    const aspect = width / height;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // The vertical field of view is fixed, so a wider window shows more width and nothing else.
    // Spreading the cannons by the aspect keeps them just outside the corners at any shape, and
    // leaves the flight — which is vertical, and so the landing time with it — untouched.
    uniforms.uSpread.value = aspect;
  }

  resize();

  return {
    lifetime: flight.lifetime,
    retheme() {
      uniforms.uAccent.value = resolveColour(host, '--accent', '#e5484d');
      uniforms.uNeutral.value = resolveColour(host, '--muted', '#8b8b8b');
      uniforms.uWeight.value = weightFor(resolveColour(host, '--background', '#000000'));
    },
    render(seconds) {
      uniforms.uTime.value = seconds;
      renderer.render(scene, camera);
    },
    resize,
    dispose() {
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
