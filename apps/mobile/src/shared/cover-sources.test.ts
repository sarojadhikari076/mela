import { describe, expect, it } from '@jest/globals';

import { coverSources } from './cover-sources';

describe('an event’s cover on a phone', () => {
  it('is asked of the storefront’s resizer at each width it serves, never the stored file', () => {
    const sources = coverSources(
      'https://files.melatickets.com/covers/a b.jpg',
      'https://melatickets.com',
    );

    expect(sources.map(({ width }) => width)).toEqual([384, 640, 828, 1080, 1920]);
    expect(sources[1]).toEqual({
      uri: 'https://melatickets.com/_next/image?url=https%3A%2F%2Ffiles.melatickets.com%2Fcovers%2Fa%20b.jpg&w=640&q=75',
      width: 640,
      cacheKey: 'https://files.melatickets.com/covers/a b.jpg@640',
    });
  });
});
