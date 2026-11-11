'use client';

import { useEffect, useRef } from 'react';

/**
 * Cloudflare Turnstile, on the one step that starts a purchase. Doc 18's Phase 7, item 2.
 *
 * **It renders nothing, and loads nothing, without a site key** — which is how a deployment with
 * no keys, meaning every one of them until the owner has some, behaves exactly as it did before
 * this existed. The API is the other half: it requires a token only when it has a secret key, so
 * the two switch on together and neither can be left half-wired.
 *
 * Managed mode with `interaction-only`, so most buyers never see anything: the challenge passes
 * in the background and the widget shows itself only when Cloudflare wants a tick. A token is
 * single-use and lasts five minutes, which is why `reset` exists — a failed checkout has spent
 * its token and the next press needs a new one.
 *
 * The script is loaded here rather than through `next/script`, and the API is waited for by
 * polling for `window.turnstile`. Two other spellings were tried and both fail, which is worth
 * writing down because each looks right:
 *
 * - `next/script` with `onReady`: that fires when the tag has run, which is not the moment the
 *   API is usable, so the effect gave up and the page ended with `window.turnstile` defined and
 *   **no widget on it**.
 * - `turnstile.ready()`, which Cloudflare documents for exactly this: it **throws** when the
 *   script was loaded with `async` or `defer` — "Remove async/defer from the Turnstile api.js
 *   script tag before using turnstile.ready()". It is for code that runs *before* the script,
 *   which is the opposite of this. Once `window.turnstile` is there, the API is ready.
 *
 * `challenges.cloudflare.com` is in the storefront's content security policy only when a site key
 * is set, so a deployment with no bot check does not carry the allowance for one.
 */
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const SCRIPT_ID = 'cf-turnstile';
const POLL_MS = 50;
/** A blocked or failed script never defines the API, so the wait ends, as the API's own would. */
const GIVE_UP_MS = 15_000;

type TurnstileOptions = {
  sitekey: string;
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
  theme: 'auto';
  appearance: 'interaction-only';
};

type TurnstileApi = {
  render: (element: HTMLElement, options: TurnstileOptions) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  // A global declaration has to use `var`; `let` and `const` cannot declare one.
  var turnstile: TurnstileApi | undefined;
}

/**
 * Resolves with the API once it is on the window, loading the script on the first caller, or with
 * null if the script fails, takes too long, or the caller stops waiting. A failed script is taken
 * off the page, so the next caller loads it afresh.
 */
function turnstileApi(isWanted: () => boolean): Promise<TurnstileApi | null> {
  let script = document.getElementById(SCRIPT_ID);

  if (!script) {
    const added = document.createElement('script');

    added.id = SCRIPT_ID;
    added.src = SCRIPT_URL;
    added.async = true;
    document.head.append(added);
    script = added;
  }

  const loading = script;
  const deadline = performance.now() + GIVE_UP_MS;
  let hasFailed = false;

  loading.addEventListener(
    'error',
    () => {
      hasFailed = true;
    },
    { once: true },
  );

  return new Promise<TurnstileApi | null>((resolve) => {
    const check = () => {
      if (globalThis.turnstile) {
        resolve(globalThis.turnstile);
        return;
      }

      if (hasFailed || performance.now() > deadline) {
        loading.remove();
        resolve(null);
        return;
      }

      if (!isWanted()) {
        resolve(null);
        return;
      }

      globalThis.setTimeout(check, POLL_MS);
    };

    check();
  });
}

export type BotCheckProps = {
  /** From `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. Nothing happens without it. */
  siteKey: string | undefined;
  /** Called with a fresh token, or with null when it expires or fails. */
  onToken: (token: string | null) => void;
  /** Set by the parent so a failed checkout can ask for a new token. */
  resetRef?: { current: (() => void) | null };
};

export function BotCheck({ siteKey, onToken, resetRef }: BotCheckProps) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(onToken);

  // Through a ref, so a parent passing an inline callback does not tear the widget down and build
  // it again — which would ask the buyer to prove themselves twice.
  useEffect(() => {
    latest.current = onToken;
  }, [onToken]);

  useEffect(() => {
    const element = container.current;

    if (!siteKey || !element) {
      return;
    }

    let widgetId: string | null = null;
    let isGone = false;

    void turnstileApi(() => !isGone).then((api) => {
      if (isGone) {
        return;
      }

      // No widget, so no token: the API refuses the purchase in its own words.
      if (!api) {
        latest.current(null);
        return;
      }

      widgetId = api.render(element, {
        sitekey: siteKey,
        callback: (token) => {
          latest.current(token);
        },
        'expired-callback': () => {
          latest.current(null);
        },
        'error-callback': () => {
          latest.current(null);
        },
        theme: 'auto',
        appearance: 'interaction-only',
      });

      if (resetRef) {
        resetRef.current = () => {
          if (widgetId !== null) {
            api.reset(widgetId);
          }
        };
      }
    });

    return () => {
      isGone = true;

      if (resetRef) {
        resetRef.current = null;
      }

      if (widgetId !== null) {
        globalThis.turnstile?.remove(widgetId);
      }
    };
  }, [siteKey, resetRef]);

  return siteKey ? <div ref={container} /> : null;
}
