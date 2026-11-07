#!/usr/bin/env node
/**
 * Doc 11's budgets, measured the same way every time.
 *
 * **Why this exists.** Doc 11 used to say "the first-load JavaScript Next.js reports for the
 * route", and Next.js 16 stopped printing a byte column, so that method is gone. The obvious
 * replacement, Lighthouse's `resource-summary:script:size`, turned out not to be stable: it
 * counts whatever the page fetched during the run, and Next.js prefetches the routes whose links
 * are on screen. The same build of the event page measured 344.8 KB over 18 scripts, then 432.0
 * KB over 27, with nothing changed but the run. A budget cannot sit on a number that moves.
 *
 * So this measures the page's **own** first load and nothing else: the scripts the document
 * itself references, plus the chunks it preloads, fetched with `Accept-Encoding: gzip` so the
 * figure is what a browser downloads. A link's prefetch is deliberately not counted — it is the
 * next page's weight, not this one's.
 *
 * **Two numbers, not one** (added 7 November 2026). Thirteen of the event page's seventeen chunks
 * are the same files every other page loads, so a single total says almost nothing about the
 * page: a route rendering one `<main>` and nothing else measured 301.4 KB, and the event page
 * 311.6 KB. `--shared-with <url>` names a reference route, and the output then separates what the
 * whole storefront costs from what this page adds — which is the figure a regression shows up in.
 *
 *   node scripts/measure-page-js.mjs http://localhost:3000/e/riverside-festival-2027
 *   node scripts/measure-page-js.mjs http://localhost:3000/e/riverside-festival-2027 \
 *     --shared-with http://localhost:3000/terms --max 20
 */
import { gzipSync } from 'node:zlib';

const SCRIPT = /<script[^>]+src="([^"]+)"/g;
const PRELOAD = /<link[^>]+rel="(?:modulepreload|preload)"[^>]+href="([^"]+)"[^>]*>/g;
const AS_SCRIPT = /as="script"|rel="modulepreload"/;

async function sizeOf(url) {
  const response = await fetch(url, { headers: { 'Accept-Encoding': 'gzip' } });

  if (!response.ok) {
    throw new Error(`${url} answered ${String(response.status)}`);
  }

  // `fetch` decompresses transparently and does not always pass the compressed length through,
  // so this gzips the body itself. That makes the figure independent of whichever server is in
  // front of the files, which is what a budget wants.
  return gzipSync(Buffer.from(await response.arrayBuffer()), { level: 6 }).byteLength;
}

/** The script URLs a document asks for: its own `<script src>` and the chunks it preloads. */
async function scriptsOf(pageUrl) {
  const page = await fetch(pageUrl, { headers: { 'Accept-Encoding': 'gzip' } });

  if (!page.ok) {
    throw new Error(`${pageUrl} answered ${String(page.status)}`);
  }

  const html = await page.text();
  const origin = new URL(pageUrl).origin;
  const urls = new Set();

  for (const [, src] of html.matchAll(SCRIPT)) {
    urls.add(new URL(src, origin).href);
  }

  for (const [whole, href] of html.matchAll(PRELOAD)) {
    if (AS_SCRIPT.test(whole)) {
      urls.add(new URL(href, origin).href);
    }
  }

  return urls;
}

const args = process.argv.slice(2);
const pageUrl = args.find((arg) => !arg.startsWith('--'));
const numberAfter = (flag) => {
  const at = args.indexOf(flag);

  return at === -1 ? null : Number(args[at + 1]);
};
const valueAfter = (flag) => {
  const at = args.indexOf(flag);

  return at === -1 ? null : args[at + 1];
};
const maxKb = numberAfter('--max');
const sharedWith = valueAfter('--shared-with');

if (!pageUrl || (maxKb !== null && !Number.isFinite(maxKb))) {
  console.error(
    'Usage: node scripts/measure-page-js.mjs <url> [--shared-with <url>] [--max <kilobytes>]',
  );
  process.exit(2);
}

const urls = await scriptsOf(pageUrl);
const shared = sharedWith === null ? new Set() : await scriptsOf(sharedWith);
const sizes = await Promise.all([...urls].map(async (url) => ({ url, bytes: await sizeOf(url) })));

for (const { url, bytes } of sizes.sort((a, b) => b.bytes - a.bytes)) {
  const mark = shared.has(url) ? ' ·' : ' +';

  console.log(`${(bytes / 1024).toFixed(1).padStart(8)} KB${mark} ${url.split('/').pop()}`);
}

const kbOf = (keep) =>
  sizes.filter(({ url }) => keep(url)).reduce((sum, { bytes }) => sum + bytes, 0) / 1024;
const total = kbOf(() => true);
const own = kbOf((url) => !shared.has(url));

console.log('—'.repeat(12));
console.log(`${total.toFixed(1).padStart(8)} KB gzip over ${String(urls.size)} files`);
console.log(`           ${pageUrl}`);

if (sharedWith !== null) {
  console.log(
    `${own.toFixed(1).padStart(8)} KB of that is this page's own (+), the rest (·) is shared`,
  );
  console.log(`           with ${sharedWith}`);
}

// With a reference route the budget is on the page's own weight, because the shared baseline is
// the framework's and no change to this page moves it. See doc 11.
const measured = sharedWith === null ? total : own;

if (maxKb !== null && measured > maxKb) {
  console.error(`\nOver budget: ${measured.toFixed(1)} KB against ${String(maxKb)} KB.`);
  console.error('Doc 11 holds the budgets and what each one is measured against.');
  process.exit(1);
}
