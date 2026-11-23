import type { DeviceKind } from '@mela/contracts';

export type DeviceDescription = { browser: string | null; os: string | null; kind: DeviceKind };

/**
 * Browsers by the token each puts in its user agent, most specific first: Edge, Opera and Samsung
 * Internet all say "Chrome" too, and Chrome says "Safari", so the first match wins.
 */
const BROWSERS: readonly [RegExp, string][] = [
  // The apps, by the name iOS's networking puts first (decision 1017).
  [/^MelaBusiness\//, 'Mela Business'],
  [/^Mela\//, 'Mela'],
  [/\bEdg(?:e|A|iOS)?\//, 'Edge'],
  [/\bOPR\/|\bOpera\b/, 'Opera'],
  [/\bSamsungBrowser\//, 'Samsung Internet'],
  [/\bFirefox\/|\bFxiOS\//, 'Firefox'],
  [/\bChrome\/|\bCriOS\//, 'Chrome'],
  [/\bVersion\/[\d.]+.*\bSafari\//, 'Safari'],
];

const SYSTEMS: readonly [RegExp, string][] = [
  [/\biPad\b/, 'iPadOS'],
  [/\biPhone\b|\biPod\b/, 'iOS'],
  // An app on an iPhone: iOS's networking, which names Darwin but not the device.
  [/\bCFNetwork\/[\d.]+ Darwin\//, 'iOS'],
  [/\bAndroid\b/, 'Android'],
  // An app on Android: React Native's networking library, which names nothing else.
  [/^okhttp\//, 'Android'],
  [/\bCrOS\b/, 'ChromeOS'],
  [/\bWindows\b/, 'Windows'],
  [/\bMac OS X\b|\bMacintosh\b/, 'macOS'],
  [/\bLinux\b/, 'Linux'],
];

function firstMatch(table: readonly [RegExp, string][], text: string): string | null {
  return table.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

/**
 * Which browser on which system a session was signed in from, for Account › Security (decision
 * 843). A short table rather than a parsing library: the list needs a name a person recognises,
 * not a full model of every user agent, and what it can't tell it leaves out.
 */
export function describeDevice(userAgent: string | null): DeviceDescription {
  const text = userAgent ?? '';
  const os = firstMatch(SYSTEMS, text);
  // An Android tablet's browser says no "Mobile"; a phone's does. An app's says neither.
  const isTablet = os === 'iPadOS' || (/\bAndroid\b/.test(text) && !/\bMobile\b/.test(text));
  const isPhone = os === 'iOS' || (os === 'Android' && !isTablet);

  return {
    browser: firstMatch(BROWSERS, text),
    os,
    kind: isTablet ? 'tablet' : isPhone ? 'phone' : 'desktop',
  };
}
