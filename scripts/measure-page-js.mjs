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
 *   node scripts/measure-page-js.mjs http://localhost:3000/e/riverside-festival-2027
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

const args = process.argv.slice(2);
const pageUrl = args.find((arg) => !arg.startsWith('--'));
const maxAt = args.indexOf('--max');
const maxKb = maxAt === -1 ? null : Number(args[maxAt + 1]);

if (!pageUrl || (maxAt !== -1 && !Number.isFinite(maxKb))) {
  console.error('Usage: node scripts/measure-page-js.mjs <url> [--max <kilobytes>]');
  process.exit(2);
}

const page = await fetch(pageUrl, { headers: { 'Accept-Encoding': 'gzip' } });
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

const sizes = await Promise.all([...urls].map(async (url) => ({ url, bytes: await sizeOf(url) })));
const total = sizes.reduce((sum, { bytes }) => sum + bytes, 0);

for (const { url, bytes } of sizes.sort((a, b) => b.bytes - a.bytes)) {
  console.log(`${(bytes / 1024).toFixed(1).padStart(8)} KB  ${url.split('/').pop()}`);
}

const kb = total / 1024;

console.log('—'.repeat(12));
console.log(`${kb.toFixed(1).padStart(8)} KB gzip over ${String(urls.size)} files`);
console.log(`           ${pageUrl}`);

if (maxKb !== null && kb > maxKb) {
  console.error(`\nOver budget: ${kb.toFixed(1)} KB against ${String(maxKb)} KB.`);
  console.error('Doc 11 holds the budgets and doc 18 Phase 6 the work to meet them.');
  process.exit(1);
}
