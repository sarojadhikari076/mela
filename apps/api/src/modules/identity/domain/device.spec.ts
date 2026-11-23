import { describe, expect, it } from 'vitest';

import { describeDevice } from './device.js';

describe('naming the device a session was signed in on', () => {
  it.each([
    [
      'Chrome on a Mac',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
      { browser: 'Chrome', os: 'macOS', kind: 'desktop' },
    ],
    [
      'Safari on an iPhone',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      { browser: 'Safari', os: 'iOS', kind: 'phone' },
    ],
    [
      'Chrome on an Android phone',
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
      { browser: 'Chrome', os: 'Android', kind: 'phone' },
    ],
    [
      'Samsung Internet on a tablet',
      'Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Safari/537.36',
      { browser: 'Samsung Internet', os: 'Android', kind: 'tablet' },
    ],
    [
      'Edge on Windows',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0',
      { browser: 'Edge', os: 'Windows', kind: 'desktop' },
    ],
    [
      'Firefox on Linux',
      'Mozilla/5.0 (X11; Linux x86_64; rv:134.0) Gecko/20100101 Firefox/134.0',
      { browser: 'Firefox', os: 'Linux', kind: 'desktop' },
    ],
    [
      'Safari on an iPad',
      'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      { browser: 'Safari', os: 'iPadOS', kind: 'tablet' },
    ],
    [
      'Chrome on iOS, which names itself CriOS',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/142.0.0.0 Mobile/15E148 Safari/604.1',
      { browser: 'Chrome', os: 'iOS', kind: 'phone' },
    ],
    [
      'Mela Business on an iPhone, which iOS’s networking names (decision 1017)',
      'MelaBusiness/1 CFNetwork/3896.200.61 Darwin/27.2.0',
      { browser: 'Mela Business', os: 'iOS', kind: 'phone' },
    ],
    [
      'Mela on an iPhone',
      'Mela/12 CFNetwork/3896.200.61 Darwin/27.2.0',
      { browser: 'Mela', os: 'iOS', kind: 'phone' },
    ],
    [
      'an app on an Android phone, which its networking library names',
      'okhttp/4.9.2',
      { browser: null, os: 'Android', kind: 'phone' },
    ],
  ])('%s', (_, userAgent, expected) => {
    expect(describeDevice(userAgent)).toEqual(expected);
  });

  it('says nothing it can’t tell, rather than guessing', () => {
    expect(describeDevice(null)).toEqual({ browser: null, os: null, kind: 'desktop' });
    expect(describeDevice('curl/8.7.1')).toEqual({ browser: null, os: null, kind: 'desktop' });
  });
});
