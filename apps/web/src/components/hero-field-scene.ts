import {
  Color,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from 'three';

/**
 * The on-sale, in three dimensions: a field of ticket stubs with a wave of sales travelling across
 * it. A stub the wave has passed is sold — it lifts and takes the brand colour — and ahead of the
 * wave the field is dark. The front glows, the far rows fog out into the page, and the whole field
 * leans towards the pointer. Roughly every twenty seconds the event sells out and the next one
 * goes on sale.
 *
 * It is the storefront's one piece of 3D, behind the organisers' hero (doc 14, decision 316). It
 * says what the product does rather than decorating: shared capacity filling up, live, which is
 * the same claim the figures beside it make.
 *
 * Deliberately not React. The whole scene is one mesh, one draw call and one shader, so a
 * component tree would buy nothing and cost a renderer, a reconciler and a dependency on both.
 * Everything here is plain three.js behind a two-function contract, which is also what lets the
 * caller keep it out of the page's JavaScript until it is needed.
 */

/** Columns across the field and rows into it. Halved on a phone, which is plenty at that size. */
const GRID = { columns: 132, rows: 82 } as const;
const PHONE_GRID = { columns: 66, rows: 46 } as const;

const FIELD = { width: 50, depth: 44 } as const;

/** How far in front of the camera the nearest row sits. Closer and one stub fills the screen. */
const NEAREST_ROW = 5;

/** One on-sale, from the first ticket to sold out and back to an empty field. */
const CYCLE_SECONDS = 22;

/** The share of a cycle spent selling. The rest is the field settling back. */
const SELLING = 0.62;

/** Retina costs four times the pixels for a field that is mostly soft gradients. */
const MAX_PIXEL_RATIO = 1.75;

/** Vertical field of view, in degrees. Everything about the framing below follows from it. */
const FIELD_OF_VIEW = 34;

/** Where the horizon sits in the frame, measured from the top. Below it is ground. */
const HORIZON = 0.34;

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aSeed;

  uniform float uTime;
  uniform float uReach;
  uniform float uSettle;
  uniform vec2 uPointer;

  varying float vSold;
  varying float vFog;
  varying vec2 vQuad;

  void main() {
    // Where this stub sits along the sale, 0 at the left edge of the field and 1 at the right.
    // The seed roughens the front and the depth term slants it, so the wave reads as a crowd
    // buying rather than a line sweeping a screen.
    float along = (aOffset.x / ${(FIELD.width / 2).toFixed(1)}) * 0.5 + 0.5
      + aSeed * 0.05
      + aOffset.z * 0.004;

    // The pointer pushes the sale along and bulges the front towards itself.
    vec2 toPointer = vec2(aOffset.x / ${(FIELD.width / 2).toFixed(1)}, aOffset.z / ${(FIELD.depth / 2).toFixed(1)}) - uPointer;
    float bulge = 0.09 * exp(-dot(toPointer, toPointer) * 3.0);
    float reach = uReach + uPointer.x * 0.06 + bulge;

    // uSettle fades the sold field back once the event has sold out, so the next on-sale
    // starts from an empty field with nothing snapping.
    float sold = smoothstep(reach, reach - 0.07, along) * uSettle;

    // Sold stubs lift and settle; every stub breathes a little, so an idle field is not a still.
    float sway = sin(uTime * 0.6 + aSeed * 6.28318) * 0.03;
    vec3 centre = aOffset + vec3(0.0, sold * 0.34 + sway, 0.0);

    // A ticket-shaped quad, a touch bigger once sold, and turned a few degrees of its own so
    // ten thousand of them read as a crowd rather than as floor tiles.
    vec2 size = vec2(0.155, 0.07) * (0.82 + sold * 0.5);
    float turn = (aSeed - 0.5) * 0.5;
    vec2 corner = position.xy * size;
    vec2 turned = vec2(
      corner.x * cos(turn) - corner.y * sin(turn),
      corner.x * sin(turn) + corner.y * cos(turn)
    );
    vec3 shifted = centre + vec3(turned, 0.0);

    vec4 viewPosition = modelViewMatrix * vec4(shifted, 1.0);

    vSold = sold;
    vQuad = position.xy * 2.0;
    // Far rows dissolve into the page, so the canvas has no edge to notice.
    vFog = 1.0 - smoothstep(10.0, 44.0, -viewPosition.z);

    gl_Position = projectionMatrix * viewPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform vec3 uAccent;
  uniform vec3 uDim;
  uniform float uWeight;

  varying float vSold;
  varying float vFog;
  varying vec2 vQuad;

  /**
   * The ticket stub from doc 04, as a signed distance: a rounded ticket with the two notches
   * where the stub tears off. Only the nearest rows are big enough to show the notches, which is
   * the right place for the detail to live.
   */
  float stub(vec2 p) {
    vec2 edge = abs(p) - vec2(0.78, 0.30);
    float body = length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0) - 0.18;
    float notch = length(vec2(p.x - 0.36, abs(p.y) - 0.48)) - 0.13;

    return max(body, -notch);
  }

  void main() {
    float distance = stub(vQuad);
    float shape = 1.0 - smoothstep(-fwidth(distance), fwidth(distance), distance);

    if (shape * vFog < 0.01) {
      discard;
    }

    // The front of the wave is the moment of sale, so it burns brightest and then calms.
    // Brightest at the front, which is the moment of sale; behind it the field just stays sold.
    float heat = pow(vSold * (1.0 - vSold) * 4.0, 3.0);
    vec3 colour = mix(uDim, uAccent, vSold * 0.8) + heat * 0.9;

    gl_FragColor = vec4(colour, shape * vFog * (0.1 + vSold * 0.17 + heat * 0.7) * uWeight);
  }
`;

export type HeroField = {
  /** Where the pointer is over the hero, in -1 to 1 on both axes. */
  pointTo: (x: number, y: number) => void;
  /** Re-reads the palette, for when the page changes between light and dark. */
  retheme: () => void;
  /** Runs one frame. The caller owns the loop, so it can stop when nobody is looking. */
  render: (seconds: number) => void;
  resize: () => void;
  dispose: () => void;
};

export type HeroFieldOptions = {
  canvas: HTMLCanvasElement;
  /** The element the canvas fills, which is also where the colours are read from. */
  host: HTMLElement;
  /** One still frame, for someone who asked for less movement: the depth without the motion. */
  isStill: boolean;
};

/**
 * The colour exactly as the page computes it. `theme.css` writes the palette in OKLCH, which
 * three.js cannot parse and which two engines do not serialise the same way, so rather than
 * reimplementing the colour maths we ask the only thing that already knows: a canvas, which
 * accepts any CSS colour and hands back sRGB bytes. One pixel, once, at start-up.
 */
function resolveColour(host: HTMLElement, variable: string, fallback: string): Color {
  const authored = getComputedStyle(host).getPropertyValue(variable).trim();
  const context = document.createElement('canvas').getContext('2d');

  if (!context) {
    return new Color(fallback);
  }

  context.fillStyle = fallback;
  // An unparseable value leaves `fillStyle` at the fallback, so a palette change cannot blank it.
  context.fillStyle = authored;
  context.fillRect(0, 0, 1, 1);

  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;

  return new Color().setRGB(red / 255, green / 255, blue / 255);
}

/**
 * How much of the field to show, from the page it is drawn on. The same faint mark reads far
 * louder on white than on near-black, so a light page gets less of it rather than a second
 * palette to keep in step.
 */
function weightFor(page: Color): number {
  return page.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5 ? 0.42 : 1;
}

/** Builds the field. Returns null when the browser has no WebGL, so the caller keeps its fallback. */
export function createHeroField({ canvas, host, isStill }: HeroFieldOptions): HeroField | null {
  // Probed on a canvas of its own: the first `getContext` on an element fixes its attributes for
  // good, and three.js has to be the one making that call on the real canvas, or the field would
  // paint opaque black over the page instead of letting it through.
  if (!document.createElement('canvas').getContext('webgl2')) {
    return null;
  }

  // Not wrapped in a try/catch. A browser without WebGL is handled above; anything else going
  // wrong here is a bug in this file, and a bug that silently blanks the hero is never found.
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: 'low-power',
  });

  renderer.setClearAlpha(0);

  const isPhone = host.clientWidth < 640;
  const { columns, rows } = isPhone ? PHONE_GRID : GRID;
  const count = columns * rows;

  const offsets = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  let at = 0;

  // Far rows first, so a nearer stub always blends over the one behind it. One draw call cannot
  // sort itself, and this ordering is what stands in for sorting.
  for (let row = rows - 1; row >= 0; row -= 1) {
    for (let column = 0; column < columns; column += 1) {
      const acrossGap = FIELD.width / (columns - 1);
      const intoGap = FIELD.depth / (rows - 1);
      // A grid on its own reads as a spreadsheet. Staggering alternate rows and jittering each
      // stub reads as a field of people.
      const stagger = row % 2 === 0 ? acrossGap / 2 : 0;
      const jitter = Math.sin(row * 12.9898 + column * 78.233) * 43_758.545;
      const wobble = jitter - Math.floor(jitter);

      offsets[at * 3] =
        -FIELD.width / 2 + column * acrossGap + stagger + (wobble - 0.5) * acrossGap * 0.5;
      offsets[at * 3 + 1] = 0;
      // Rows run away from the camera, never behind it, or the nearest stub is the whole screen.
      // Jittered in depth as well as across, or evenly spaced rows read as stripes.
      offsets[at * 3 + 2] = -NEAREST_ROW - row * intoGap + (wobble - 0.5) * intoGap * 0.7;
      seeds[at] = wobble;
      at += 1;
    }
  }

  const geometry = new InstancedBufferGeometry();

  geometry.instanceCount = count;
  // Per-vertex, not per-instance: these six corners are the same quad for every stub.
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      // Two triangles. The fragment shader draws the stub inside them.
      [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
      3,
    ),
  );
  geometry.setAttribute('aOffset', new InstancedBufferAttribute(offsets, 3));
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1));

  const uniforms = {
    uTime: { value: 0 },
    uReach: { value: 0 },
    uSettle: { value: 1 },
    uPointer: { value: new Vector2(0, 0) },
    uAccent: { value: resolveColour(host, '--accent', '#e5484d') },
    // `--muted` rather than a surface step: it is the one grey the preset keeps readable against
    // both pages, so an unsold stub shows on near-black and on white without a second palette.
    uDim: { value: resolveColour(host, '--muted', '#8b8b8b') },
    uWeight: { value: weightFor(resolveColour(host, '--background', '#000000')) },
  };

  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
  });

  const mesh = new Mesh(geometry, material);

  // One mesh standing in for thousands of stubs: three.js cannot usefully bound it, and culling
  // it would mean the whole field vanishing at once.
  mesh.frustumCulled = false;

  const scene = new Scene();

  scene.add(mesh);

  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 60);

  /*
   * The camera is derived, not placed by eye, because the two things that matter are framing
   * rules rather than positions: the horizon belongs at HORIZON of the frame, and the nearest
   * row belongs at its bottom edge. Placing it by hand got both right in a tall hero and wrong
   * in a short one, which left a band of empty page under the field.
   *
   * A horizon is infinitely far on the ground plane, so it lands at the camera's own pitch; the
   * bottom edge of the frame is half a field of view below that, and the height that puts the
   * nearest row there follows. Both come from the vertical field of view alone, so they hold at
   * any window shape.
   */
  const halfView = (FIELD_OF_VIEW / 2) * (Math.PI / 180);
  const pitch = Math.atan((0.5 - HORIZON) * 2 * Math.tan(halfView));
  const height = NEAREST_ROW * Math.tan(pitch + halfView);
  const lookAhead = FIELD.depth / 2;

  camera.position.set(0, height, 0);
  camera.lookAt(0, height - Math.tan(pitch) * lookAhead, -lookAhead);

  const target = new Vector2(0, 0);

  function resize() {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  resize();

  return {
    pointTo(x, y) {
      target.set(x, y);
    },
    retheme() {
      uniforms.uAccent.value = resolveColour(host, '--accent', '#e5484d');
      uniforms.uDim.value = resolveColour(host, '--muted', '#8b8b8b');
      uniforms.uWeight.value = weightFor(resolveColour(host, '--background', '#000000'));
    },
    render(seconds) {
      uniforms.uTime.value = seconds;

      if (isStill) {
        // Half sold, pointer centred: the composition, held. Someone who asked for less movement
        // still gets the depth and the colour, which carry the meaning.
        uniforms.uReach.value = 0.5;
      } else {
        const phase = (seconds % CYCLE_SECONDS) / CYCLE_SECONDS;

        // Sells out over the first part of the cycle, then the field settles back empty for the
        // next on-sale. The end of the settle is exactly the start again, so the loop has no
        // seam to spot and nothing ever snaps.
        uniforms.uReach.value = Math.min(1.12, (phase / SELLING) * 1.12);
        uniforms.uSettle.value = phase < SELLING ? 1 : 1 - (phase - SELLING) / (1 - SELLING);
        // Chasing the pointer rather than snapping to it, so a flick of the mouse is a lean.
        uniforms.uPointer.value.lerp(target, 0.045);
      }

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
