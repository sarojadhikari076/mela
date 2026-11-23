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

/**
 * The web's type hierarchy (decision 1064, doc 04). A page's `h1` is `PageTitle` or
 * `DisplayTitle` from `@mela/ui`, so its size and weight come from one place: before them the
 * storefront set its titles six ways and at three weights. And `font-bold` is retired: headings
 * and figures are `font-semibold`, labels `font-medium`. A component that owns a size on purpose,
 * such as the event page's container-sized title, says why beside an `eslint-disable` comment.
 */
const FONT_BOLD = 'Use font-semibold or font-medium: bold is retired on the web (decision 1064).';
export const RESTRICTED_WEB_TYPE = [
  {
    selector:
      "JSXOpeningElement[name.name='Heading']:has(JSXAttribute[name.name='level'] > JSXExpressionContainer > Literal[value=1])",
    message:
      'A page’s title is PageTitle, or DisplayTitle for a hero or a listing, from @mela/ui ' +
      '(decision 1064).',
  },
  { selector: 'Literal[value=/\\bfont-bold\\b/]', message: FONT_BOLD },
  { selector: 'TemplateElement[value.raw=/\\bfont-bold\\b/]', message: FONT_BOLD },
];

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
