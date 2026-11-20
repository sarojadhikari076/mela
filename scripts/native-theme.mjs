/**
 * The mobile apps' colours come from the web's (decision 987): `packages/ui/theme.css` is the one
 * place Mela's tokens are set, and this writes `packages/native/theme.css`, the same values in the
 * shape HeroUI Native reads through Uniwind. `pnpm native:theme` writes it; `--check` fails when
 * the committed copy has drifted, and `scripts/native-theme.test.mjs` runs that check in
 * `pnpm check`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const WEB_THEME = path.join(ROOT, 'packages/ui/theme.css');
const NATIVE_THEME = path.join(ROOT, 'packages/native/theme.css');

/** The colour tokens HeroUI Native reads, in its own order. The web's others stay on the web. */
export const NATIVE_COLOURS = [
  'background',
  'foreground',
  'surface',
  'surface-foreground',
  'surface-secondary',
  'surface-secondary-foreground',
  'surface-tertiary',
  'surface-tertiary-foreground',
  'overlay',
  'overlay-foreground',
  'muted',
  'default',
  'default-foreground',
  'accent',
  'accent-foreground',
  'field-background',
  'field-foreground',
  'field-placeholder',
  'field-border',
  'success',
  'success-foreground',
  'warning',
  'warning-foreground',
  'danger',
  'danger-foreground',
  'segment',
  'segment-foreground',
  'border',
  'separator',
  'focus',
];

/** Shapes that HeroUI Native sets under `@theme` rather than per light and dark. */
export const NATIVE_SHAPES = ['radius', 'field-radius'];

/** The custom properties a block of declarations sets, in order, later ones winning. */
function declarations(body) {
  const found = new Map();

  for (const match of body.matchAll(/--([a-z-]+)\s*:\s*([^;]+);/g)) {
    found.set(match[1], match[2].trim());
  }

  return found;
}

/**
 * Each top-level rule whose selector is exactly one of `selectors`, in source order. Comments are
 * removed first; rules inside `@layer` and component rules are never read.
 */
function topLevelRules(css, selectors) {
  const source = css.replaceAll(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let depth = 0;
  let start = 0;

  for (let index = 0; index < source.length; index += 1) {
    if (source[index] === '{') {
      if (depth === 0) {
        const selector = source.slice(start, index).trim().split('\n').pop()?.trim() ?? '';
        const close = closingBrace(source, index);

        if (selectors.includes(selector)) {
          rules.push({ selector, body: source.slice(index + 1, close) });
        }

        index = close;
        start = close + 1;
        continue;
      }

      depth += 1;
    } else if (source[index] === ';' && depth === 0) {
      start = index + 1;
    }
  }

  return rules;
}

function closingBrace(source, open) {
  let depth = 0;

  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') {
      depth += 1;
    } else if (source[index] === '}') {
      depth -= 1;

      if (depth === 0) {
        return index;
      }
    }
  }

  throw new Error('Unbalanced braces in the web theme');
}

/**
 * What the web shows in light and in dark: `:root` and its light-only overrides for light; `:root`
 * then every `.dark` rule, in order, for dark.
 */
export function webTokens(css) {
  const rules = topLevelRules(css, [':root', '.dark', ':root:not(.dark)']);
  const light = new Map();
  const dark = new Map();

  for (const { selector, body } of rules) {
    for (const [name, value] of declarations(body)) {
      if (selector === ':root') {
        light.set(name, value);
        dark.set(name, dark.get(name) ?? value);
      } else if (selector === ':root:not(.dark)') {
        light.set(name, value);
      } else {
        dark.set(name, value);
      }
    }
  }

  return { light, dark };
}

function block(tokens, names, indent) {
  return names
    .filter((name) => tokens.has(name))
    .map((name) => `${indent}--${name}: ${tokens.get(name)};`)
    .join('\n');
}

/** The native theme, as HeroUI Native reads it: shapes under `@theme`, colours per variant. */
export function nativeTheme(css) {
  const { light, dark } = webTokens(css);

  return `/*
 * Written by \`pnpm native:theme\` from packages/ui/theme.css, the one place Mela's tokens are set
 * (decision 987). Don't edit it: change the web theme and run the script again.
 */
@theme {
${block(light, NATIVE_SHAPES, '  ')}
}

@layer theme {
  :root {
    @variant light {
${block(light, NATIVE_COLOURS, '      ')}
    }

    @variant dark {
${block(dark, NATIVE_COLOURS, '      ')}
    }
  }
}
`;
}

/** Whether the committed native theme is what the web theme makes now. */
export function isCurrent() {
  return readFileSync(NATIVE_THEME, 'utf8') === nativeTheme(readFileSync(WEB_THEME, 'utf8'));
}

if (import.meta.main) {
  if (process.argv.includes('--check')) {
    if (!isCurrent()) {
      console.error('packages/native/theme.css is out of date: run pnpm native:theme');
      process.exit(1);
    }
  } else {
    writeFileSync(NATIVE_THEME, nativeTheme(readFileSync(WEB_THEME, 'utf8')));
    console.log('Wrote packages/native/theme.css');
  }
}
