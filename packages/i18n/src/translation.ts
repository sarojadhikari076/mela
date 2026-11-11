import {
  isArgumentElement,
  isDateElement,
  isNumberElement,
  isPluralElement,
  isSelectElement,
  isTagElement,
  isTimeElement,
  parse,
  type MessageFormatElement,
} from '@formatjs/icu-messageformat-parser';

/** A message file: words by key, nested by namespace. */
export type MessageTree = { readonly [key: string]: string | MessageTree };

/** Every message, by its dotted key. */
function flatten(tree: MessageTree, prefix = ''): Map<string, string> {
  return new Map(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[`${prefix}${key}`, value]]
        : [...flatten(value, `${prefix}${key}.`)],
    ),
  );
}

/** What a message takes: its values, such as `{amount}`, and the tags it wraps words in. */
type Shape = { values: Set<string>; tags: Set<string> };

/**
 * Read with the ICU parser next-intl uses, so a plural's or a select's branches, such as
 * `one {ticket}` or `up {Up}`, are words a language may change, and never values.
 */
function collect(elements: readonly MessageFormatElement[], shape: Shape): Shape {
  for (const element of elements) {
    if (isSelectElement(element) || isPluralElement(element)) {
      shape.values.add(element.value);

      for (const { value } of Object.values(element.options)) {
        collect(value, shape);
      }
    } else if (isTagElement(element)) {
      shape.tags.add(element.value);
      collect(element.children, shape);
    } else if (
      isArgumentElement(element) ||
      isNumberElement(element) ||
      isDateElement(element) ||
      isTimeElement(element)
    ) {
      shape.values.add(element.value);
    }
  }

  return shape;
}

const listed = (names: Set<string>) => [...names].toSorted().join(', ');

/** Why a translated message doesn't fit its source, or null when it does. */
function mismatch(key: string, source: string, translation: string): string | null {
  let translated: Shape;

  try {
    translated = collect(parse(translation), { values: new Set(), tags: new Set() });
  } catch (error) {
    return `${key} does not parse: ${error instanceof Error ? error.message : String(error)}`;
  }

  const original = collect(parse(source), { values: new Set(), tags: new Set() });

  for (const kind of ['values', 'tags'] as const) {
    if (listed(translated[kind]) !== listed(original[kind])) {
      return `${key} takes ${kind} [${listed(translated[kind])}] where the source takes [${listed(original[kind])}]`;
    }
  }

  return null;
}

/**
 * What is wrong with a translation against its source (decisions 440 to 442): a key missing or
 * extra, an empty message, one that does not parse, or one taking other values or tags than the
 * source's, such as a dropped `{amount}`, which would otherwise fail on someone's page or in their
 * inbox. Empty when the translation is whole. Each app's messages spec holds Nepali to it.
 */
export function translationProblems(source: MessageTree, translation: MessageTree): string[] {
  const original = flatten(source);
  const translated = flatten(translation);
  const problems = [...translated.keys()]
    .filter((key) => !original.has(key))
    .map((key) => `${key} is not in the source`);

  for (const [key, message] of original) {
    const words = translated.get(key);
    const problem =
      words === undefined
        ? `${key} is missing`
        : words.trim() === ''
          ? `${key} is empty`
          : mismatch(key, message, words);

    if (problem !== null) {
      problems.push(problem);
    }
  }

  return problems;
}
