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

/**
 * The values a message takes, such as `{price}` or `{count, plural, …}`, and not the words inside
 * a plural's or a select's branches, such as `one {ticket}` or `=0 {Notifications}`, which a
 * language is free to change. The branch names are the ones these messages use.
 */
const ARGUMENT = /(?<!(?:\b(?:zero|one|two|few|many|other|today|tomorrow)|=\d+)\s*)\{(\w+)\s*[,}]/g;

/** The rich-text tags a message wraps words in, such as `<link>`, which become elements. */
const TAG = /<(\w+)>/g;

function namesIn(message: string, pattern: RegExp): string {
  return [...new Set([...message.matchAll(pattern)].map(([, name]) => name ?? ''))]
    .toSorted()
    .join(', ');
}

/**
 * What is wrong with a translation against its source (decisions 440 to 442): a key missing or
 * extra, an empty message, or one taking other values or tags than the source's, such as a
 * dropped `{amount}`, which would otherwise fail on someone's page or in their inbox. Empty when
 * the translation is whole. Each app's messages spec holds Nepali to it.
 */
export function translationProblems(source: MessageTree, translation: MessageTree): string[] {
  const original = flatten(source);
  const translated = flatten(translation);
  const problems = [...translated.keys()]
    .filter((key) => !original.has(key))
    .map((key) => `${key} is not in the source`);

  for (const [key, message] of original) {
    const words = translated.get(key);

    if (words === undefined) {
      problems.push(`${key} is missing`);
    } else if (words.trim() === '') {
      problems.push(`${key} is empty`);
    } else {
      for (const [kind, pattern] of [
        ['values', ARGUMENT],
        ['tags', TAG],
      ] as const) {
        const wanted = namesIn(message, pattern);
        const found = namesIn(words, pattern);

        if (found !== wanted) {
          problems.push(`${key} takes ${kind} [${found}] where the source takes [${wanted}]`);
        }
      }
    }
  }

  return problems;
}
