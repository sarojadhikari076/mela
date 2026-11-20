import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isCurrent, nativeTheme, webTokens } from './native-theme.mjs';

const WEB = `
@import 'tailwindcss';
:root {
  --radius: 0.125rem;
  --background: white;
  --muted: grey;
  --danger: red;
}
.dark {
  --background: black;
  --danger: darkred;
}
:root:not(.dark) {
  --muted: lightgrey;
}
.dark {
  --danger: crimson;
}
.card { --background: pink; }
@layer components {
  :root { --background: green; }
}
`;

test('light takes the root and its light-only overrides', () => {
  const { light } = webTokens(WEB);

  assert.equal(light.get('background'), 'white');
  assert.equal(light.get('muted'), 'lightgrey');
  assert.equal(light.get('danger'), 'red');
});

test('dark takes every dark rule in order, over the root', () => {
  const { dark } = webTokens(WEB);

  assert.equal(dark.get('background'), 'black');
  assert.equal(dark.get('danger'), 'crimson');
  assert.equal(dark.get('muted'), 'grey');
});

test('component rules and layers never reach the tokens', () => {
  assert.equal(webTokens(WEB).light.get('background'), 'white');
});

test("the native theme is HeroUI Native's shape", () => {
  const css = nativeTheme(WEB);

  assert.match(css, /@theme \{\n {2}--radius: 0\.125rem;\n\}/);
  assert.match(css, /@variant light \{\n {6}--background: white;/);
  assert.match(css, /@variant dark \{\n {6}--background: black;/);
});

test('the committed native theme matches the web theme (run pnpm native:theme if not)', () => {
  assert.equal(isCurrent(), true);
});
