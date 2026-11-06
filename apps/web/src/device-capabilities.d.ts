/**
 * Two capability hints the DOM types don't carry. Both are Chromium-only and both are optional
 * here, so code that reads them has to cope with `undefined` — which is also what every other
 * browser gives. Declared rather than cast, because doc 11 allows neither `any` nor a cast
 * through `unknown` in shipped code.
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- a type cannot merge
  interface Navigator {
    /** Network Information API. `saveData` is the browser's data-saver setting. */
    readonly connection?: { readonly saveData?: boolean };
    /** Device Memory API: RAM in GiB, rounded down to a power of two and capped at 8. */
    readonly deviceMemory?: number;
  }
}

// `declare global` only augments the global scope from inside a module, so this file is one.
export {};
