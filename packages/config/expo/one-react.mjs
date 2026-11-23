/**
 * Fails an app's build if a bundle holds two copies of a package that must be one (decision 968),
 * run from the app's folder after its `expo export` (`node ../../packages/config/expo/one-react.mjs`).
 * React Native refuses any React but its renderer's, and two copies of a library that keeps state
 * in a React context break it at runtime, on a phone, long after the bundle was made. Metro's resolver
 * already sends these to the app's own copy (`./metro.cjs`); this reads every bundle's source
 * map after `expo export` and proves it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** React, React Native, and every library that keeps state in a React context. */
const SINGLETONS = [
  'react',
  'react-dom',
  'react-native',
  '@tanstack/react-query',
  'heroui-native',
  'uniwind',
  'react-native-gesture-handler',
  'react-native-reanimated',
  'react-native-safe-area-context',
  'react-native-screens',
  'expo-router',
];
const BUNDLES = path.resolve(process.cwd(), 'dist/_expo/static/js');

/** The installed copy a source path comes from, such as `.pnpm/react@19.3.0/node_modules/react`. */
function copyOf(source, name) {
  const marker = `/node_modules/${name}/`;
  const at = source.lastIndexOf(marker);

  return at === -1 ? undefined : source.slice(0, at + marker.length);
}

const problems = [];
let checked = 0;

for (const platform of readdirSync(BUNDLES)) {
  const maps = readdirSync(path.join(BUNDLES, platform)).filter((file) => file.endsWith('.map'));

  for (const map of maps) {
    const { sources } = JSON.parse(readFileSync(path.join(BUNDLES, platform, map), 'utf8'));

    checked += 1;

    for (const name of SINGLETONS) {
      const copies = new Set(sources.map((source) => copyOf(source, name)).filter(Boolean));

      if (copies.size > 1) {
        problems.push(
          `${platform}: ${name} is bundled ${copies.size} times:\n  ${[...copies].join('\n  ')}`,
        );
      }
    }
  }
}

if (checked === 0) {
  problems.push('No source maps to read: export with --source-maps.');
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}

console.log(`One copy each of ${SINGLETONS.join(', ')} in ${checked} bundles.`);
