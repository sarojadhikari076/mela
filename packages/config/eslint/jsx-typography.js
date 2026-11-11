import { defineConfig } from 'eslint/config';

import { CHECKED_STANDARDS, TEST_FILES } from './base.js';

/**
 * Doc 18's native-JSX restriction, which is about typography (doc 14, decision 325). A native `p`
 * or heading beside HeroUI's `Paragraph` and `Heading` is the same thing written two ways.
 *
 * It is not only inconsistent, it renders differently. `<p className="text-sm">` is Tailwind's
 * `text-sm`, line-height 1.25rem; `<Paragraph size="sm">` is HeroUI's `typography--body-sm`,
 * line-height 1.5rem. So body copy would be set at two different rhythms, and which one a reader
 * got would depend on which file they happened to be looking at.
 *
 * `dl`, `dt`, `dd`, `ul`, `ol` and `li` are **not** restricted: HeroUI 3 ships no list,
 * description-list or timeline component, so those tags are the correct answer.
 *
 * The way out, where a page is genuinely long-form prose, is HeroUI's `Prose`, which styles
 * native `p`, headings, lists, `code`, `a` and `blockquote` inside it. A file that does that, or
 * that owns its own type scale on purpose, turns the rule off for itself with a comment saying
 * why — `apps/web/src/components/legal/legal-document.tsx` is the one doing that today, under
 * decision 303.
 *
 * `no-restricted-syntax` replaces its options rather than merging them, so this carries the base
 * entries with it — including, in the second block, the relaxation `base.js` gives test files for
 * `as unknown` casts. Setting the rule in one block without that would quietly take the
 * relaxation away from every test.
 */
const TAGS = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

const messageFor = (tag) =>
  tag === 'p'
    ? 'Use HeroUI’s `Paragraph` (`size="sm"` for `text-sm`), not a native `p`: the two set ' +
      'different line heights. Long-form prose goes inside `Prose` instead.'
    : `Use HeroUI’s \`Heading level={${tag[1]}}\`, not a native \`${tag}\`. ` +
      'Long-form prose goes inside `Prose` instead.';

export const RESTRICTED_TAGS = TAGS.map((tag) => ({
  selector: `JSXOpeningElement[name.type='JSXIdentifier'][name.name='${tag}']`,
  message: messageFor(tag),
}));

/** `base.js` drops the two cast rules for tests and keeps the named-shape ones. */
const FOR_TESTS = CHECKED_STANDARDS['no-restricted-syntax'].slice(3);

export const jsxTypography = defineConfig(
  {
    files: ['**/*.tsx'],
    ignores: TEST_FILES,
    rules: {
      'no-restricted-syntax': [...CHECKED_STANDARDS['no-restricted-syntax'], ...RESTRICTED_TAGS],
    },
  },
  {
    files: TEST_FILES.filter((glob) => glob.includes('tsx')),
    rules: { 'no-restricted-syntax': ['error', ...FOR_TESTS, ...RESTRICTED_TAGS] },
  },
);
