/* global process, fetch, console */
// Renders every email to `preview/`, with an index to flick through them. With `--send`, it also
// delivers each to Mailpit, so they can be checked in a real mail client's rendering.
//   pnpm emails:preview          writes the files
//   pnpm emails:preview --send   and sends them to MAILPIT_URL (http://localhost:8025)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { EMAIL_FIXTURES, NEPALI_FIXTURES } from '../dist/fixtures.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const out = join(root, 'preview');
const mailpit = process.env.MAILPIT_URL ?? 'http://localhost:8025';
const shouldSend = process.argv.includes('--send');

// Any square image stands in for a ticket's QR code.
const standIn = await readFile(join(root, '../../apps/web/public/icon-192.png'));
const standInUri = `data:image/png;base64,${standIn.toString('base64')}`;

await mkdir(out, { recursive: true });

const rendered = [];

const fixtures = [
  ...Object.entries(EMAIL_FIXTURES),
  ...Object.entries(NEPALI_FIXTURES).map(([name, render]) => [`ne-${name}`, render]),
];

for (const [name, render] of fixtures) {
  const email = await render();
  const imageIds = [...email.html.matchAll(/src="cid:([^"]+)"/g)].map(([, id]) => id);

  await writeFile(join(out, `${name}.html`), email.html.replaceAll(/cid:[^"]+/g, standInUri));
  await writeFile(join(out, `${name}.txt`), email.text);
  rendered.push({ name, subject: email.subject });

  if (shouldSend) {
    const response = await fetch(`${mailpit}/api/v1/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        From: { Email: 'tickets@mela.local', Name: 'Mela' },
        To: [{ Email: 'preview@example.com' }],
        Subject: email.subject,
        HTML: email.html,
        Text: email.text,
        Tags: ['preview', name],
        Attachments: imageIds.map((id) => ({
          Filename: `${id}.png`,
          Content: standIn.toString('base64'),
          ContentType: 'image/png',
          ContentID: id,
        })),
      }),
    });

    if (!response.ok) {
      throw new Error(`Mailpit refused ${name}: ${String(response.status)}`);
    }
  }
}

const links = rendered
  .map(
    ({ name, subject }) =>
      `<li><a href="${name}.html" target="email">${name}</a><small>${subject.replaceAll('<', '&lt;')}</small></li>`,
  )
  .join('');

await writeFile(
  join(out, 'index.html'),
  `<!doctype html><meta charset="utf-8"><title>Mela emails</title>
<style>body{margin:0;display:grid;grid-template-columns:300px 1fr;height:100vh;font:14px system-ui}
ul{margin:0;padding:12px;list-style:none;overflow:auto;border-right:1px solid #ddd}
li{padding:8px}a{font-weight:600;color:#111}small{display:block;color:#666;margin-top:2px}
iframe{border:0;width:100%;height:100%}</style>
<ul>${links}</ul><iframe name="email" src="${rendered[0]?.name}.html"></iframe>`,
);

console.log(
  `Wrote ${String(rendered.length)} emails to ${out}${shouldSend ? `, and sent them to ${mailpit}` : ''}`,
);
