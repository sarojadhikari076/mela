import { randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { orderTicketsSchema } from '@mela/contracts';
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import QRCode from 'qrcode';

export { expect };
export type { Page };

/**
 * Where the apps are. `pnpm test:e2e` sets these to its own port block, so a run can sit beside a
 * `pnpm dev`. The defaults are the dev stack's, which `pnpm test:e2e:dev` drives.
 */
const STOREFRONT = process.env.WEB_URL ?? 'http://localhost:3000';
export const DOOR_APP = process.env.DOOR_URL ?? 'http://localhost:3002';
export const API = `${process.env.API_URL ?? 'http://localhost:4000'}/v1`;

/** From `pnpm db:seed`: on Riverside at the Main gate, and on Moonlight at any gate. */
export const DOOR = { email: 'door@mela.com', name: 'Dee Door' };

/** Where emailed codes land on this machine (ADR 0015): nobody has a password. */
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';

/**
 * Stands in for the camera with a canvas showing whatever `window.showQr` was last given, so the
 * real reader decodes real frames. Each page gets it before any of the app's code runs.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => {
      const canvas = document.createElement('canvas');
      let picture: HTMLImageElement | null = null;

      canvas.width = 640;
      canvas.height = 640;
      Object.assign(window, {
        showQr: async (source: string | null) => {
          if (!source) {
            picture = null;
            return;
          }

          const next = new Image();

          next.src = source;
          await next.decode();
          picture = next;
        },
      });

      const draw = () => {
        const context = canvas.getContext('2d');

        if (context) {
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);

          if (picture) {
            context.drawImage(picture, 80, 80);
          }
        }

        requestAnimationFrame(draw);
      };

      draw();
      navigator.mediaDevices.getUserMedia = () => Promise.resolve(canvas.captureStream(10));
    });
    await provide(page);
  },
});

/** Puts a ticket in front of the camera. Null clears it, so the same code can be shown again. */
export async function showTicket(page: Page, credential: string | null) {
  const image = credential ? await QRCode.toDataURL(credential, { width: 480, margin: 4 }) : null;

  await page.evaluate(async (source) => {
    await (window as unknown as { showQr: (value: string | null) => Promise<void> }).showQr(source);
  }, image);
}

/** A real free order on Moonlight Jazz Night, and what its ticket's QR code holds. */
export async function buyTicket(page: Page) {
  const buyer = await page.context().newPage();
  const name = `Guest ${randomUUID().slice(0, 6)}`;

  await buyer.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

  const tickets = buyer.getByRole('region', { name: 'Tickets' });

  await tickets.getByRole('button', { name: 'One more Free Pre-show Talk' }).click();
  await tickets.getByRole('button', { name: 'Continue' }).click();
  await buyer.getByLabel('First name').fill(name.split(' ')[0] ?? 'Guest');
  await buyer.getByLabel('Last name').fill(name.split(' ')[1] ?? 'One');
  await buyer
    .getByLabel('Email', { exact: true })
    .fill(`door-${randomUUID().slice(0, 8)}@example.com`);
  await buyer.getByLabel('Phone').fill('07700 900123');
  // The event is 18+, which every ticket in it now asks for, whatever the ticket's own age (553).
  await buyer.getByText(/Everyone in this order will be 18 or over/).click();
  await buyer.getByRole('button', { name: 'Get tickets' }).click();
  await buyer.getByRole('link', { name: 'View your tickets' }).click();
  await expect(buyer).toHaveURL(/\/orders\/ML-/);

  const { pathname, hash } = new URL(buyer.url());
  const code = pathname.split('/').pop() ?? '';
  // A busy machine answers with a problem before the order exists, so only a 200 is read, and
  // anything else is waited out rather than parsed.
  const read = async () => {
    const response = await fetch(`${API}/orders/${code}`, {
      headers: { 'x-order-token': hash.slice(1) },
    });

    return response.ok ? orderTicketsSchema.parse(await response.json()) : null;
  };

  await expect.poll(async () => (await read())?.tickets.length).toBe(1);

  const ticket = (await read())?.tickets[0];

  await buyer.close();

  return {
    name,
    credential: ticket?.credential ?? '',
    manualCode: ticket?.manualCode ?? '',
    ticketId: ticket?.id ?? '',
  };
}

/**
 * The sign-in code emailed to an address, read from Mailpit, where every email a dev or test stack
 * sends lands. It is in the subject, "123456 is your code to sign in to Mela". Called after
 * `clearCodes`, so the only code there is the one just asked for.
 */
async function emailedCode(email: string): Promise<string> {
  const query = new URLSearchParams({
    query: `to:"${email}" subject:"is your code to sign in to Mela"`,
  });
  let code = '';

  await expect
    .poll(
      async () => {
        const reply = await fetch(`${MAILPIT}/api/v1/search?${query.toString()}`);
        const { messages = [] } = reply.ok
          ? ((await reply.json()) as { messages?: { Subject: string }[] })
          : {};

        code = /^\d{6}/.exec(messages[0]?.Subject ?? '')?.[0] ?? '';

        return code;
      },
      { message: `a sign-in code emailed to ${email}`, timeout: 30_000 },
    )
    .toMatch(/^\d{6}$/);

  return code;
}

/**
 * Empties an address's mail before a code is asked for. Reading "the newest since a moment ago"
 * instead picked up the previous sign-in's code while the new one was still on its way, and the
 * door refused it (doc 20, 29 Nov).
 */
async function clearCodes(email: string): Promise<void> {
  const query = new URLSearchParams({ query: `to:"${email}"` });

  await fetch(`${MAILPIT}/api/v1/search?${query.toString()}`, { method: 'DELETE' });
}

/**
 * Runs `work` alone for one address, across the suite's workers. A new code replaces the one sent
 * before it, so two workers signing the same person in at once each read a code the other had
 * spent, and one sign-in failed until its retry (doc 20, 29 Nov). The dashboard's suite holds the
 * same lock, by the same name.
 */
async function oneAtATime<T>(email: string, work: () => Promise<T>): Promise<T> {
  const lock = path.join(os.tmpdir(), `mela-e2e-${email.replaceAll(/\W/g, '_')}.lock`);
  const waitingSince = Date.now();

  for (;;) {
    try {
      await mkdir(lock);
      break;
    } catch {
      // A sign-in takes seconds, so a lock held for two minutes was left by a worker that died.
      if (Date.now() - waitingSince > 120_000) {
        await rm(lock, { recursive: true, force: true });
      }

      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  try {
    return await work();
  } finally {
    await rm(lock, { recursive: true, force: true });
  }
}

/** Signs an API session in by an emailed code, as the apps do (ADR 0015), for a second person. */
export function apiSignIn(request: APIRequestContext, email: string) {
  return oneAtATime(email, () => apiSignInNow(request, email));
}

async function apiSignInNow(request: APIRequestContext, email: string) {
  const headers = { Origin: DOOR_APP };

  await clearCodes(email);
  const sent = await request.post(`${API}/auth/email-otp/send-verification-otp`, {
    data: { email, type: 'sign-in' },
    headers,
  });

  expect(sent.ok()).toBe(true);

  const signedIn = await request.post(`${API}/auth/sign-in/email-otp`, {
    data: { email, otp: await emailedCode(email) },
    headers,
  });

  expect(signedIn.ok()).toBe(true);
}

/** Signs a seeded person in on the sign-in page: their address, then the code Mailpit holds. */
export async function signInAs(page: Page, email: string) {
  await page.goto('/');

  await oneAtATime(email, async () => {
    await clearCodes(email);
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Email me a code' }).click();
    await page.getByLabel('Code').fill(await emailedCode(email));
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Your events' })).toBeVisible();
  });
}

export function signIn(page: Page) {
  return signInAs(page, DOOR.email);
}

/** Opens Moonlight and waits until its guest list is on the phone. */
export async function openMoonlight(page: Page) {
  await page.getByRole('button', { name: /Moonlight Jazz Night/ }).click();
  // The list is on the phone once the header says Live.
  await expect(page.getByRole('status').filter({ hasText: /Live/ })).toBeVisible({
    timeout: 20_000,
  });
}

/** The full-screen answer, not Next's route announcer, which is also an alert. */
export const resultOf = (page: Page) => page.getByRole('button').getByRole('alert');
