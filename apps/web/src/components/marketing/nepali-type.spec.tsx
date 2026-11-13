import { Heading } from '@heroui/react';
import { describe, expect, it } from 'vitest';

import { render } from '../../../test/render';

import { SectionHeading } from './layout';

/**
 * Decision 617: Nepali is set as the share cards set it (587), at 1.2 and with no letter-spacing.
 *
 * **Why a test.** The rule lives in `globals.css`, keyed on `:lang(ne)`, and nothing beside a
 * heading's `leading-[0.95]` says it is overridden. So the thing most likely to undo it is a change
 * to the cascade nobody connects with Nepali: the rule moved into `base`, where every utility
 * beats it, or made less specific than one class. Only a real browser computing the real
 * stylesheet can tell, which is what these component tests run in (`test/setup.ts`).
 */
type PageProps = { lang: string };

/** A page's hero heading, a section's eyebrow and heading, and a code, as the pages set them. */
function Page({ lang }: PageProps) {
  return (
    <div data-theme="stage" lang={lang}>
      <Heading level={1} className="text-5xl leading-[0.95] text-balance sm:text-6xl">
        सबै टिकट बेच्नुहोस्
      </Heading>
      <SectionHeading eyebrow="कसरी चल्छ" id="how" title="पहिलो सोचदेखि सबै टिकट बिक्रीसम्म" />
      <div className="font-mono">
        <span className="tracking-widest">ML-8KQ2MD</span>
      </div>
    </div>
  );
}

const styleOf = (element: Element) => getComputedStyle(element);

/** Line height as a multiple of the font size, as the classes write it. */
const leadingOf = (element: Element) =>
  parseFloat(styleOf(element).lineHeight) / parseFloat(styleOf(element).fontSize);

/** Letter-spacing in ems, or 0 for `normal`. */
const trackingOf = (element: Element) => {
  const { letterSpacing, fontSize } = styleOf(element);
  return letterSpacing === 'normal' ? 0 : parseFloat(letterSpacing) / parseFloat(fontSize);
};

async function renderPage(lang: string) {
  const screen = await render(<Page lang={lang} />);

  return {
    hero: screen.getByRole('heading', { level: 1 }).element(),
    section: screen.getByRole('heading', { level: 2 }).element(),
    eyebrow: screen.getByText('कसरी चल्छ').element(),
    code: screen.getByText('ML-8KQ2MD').element(),
  };
}

describe('Nepali type on the Stage theme', () => {
  it('sets a display heading at 1.2, whatever leading it was given for capitals', async () => {
    const { hero, section } = await renderPage('ne-NP');

    expect(leadingOf(hero)).toBeCloseTo(1.2, 2);
    expect(leadingOf(section)).toBeCloseTo(1.2, 2);
  });

  it("spaces no letters, neither an eyebrow's nor a heading's", async () => {
    const { hero, section, eyebrow } = await renderPage('ne-NP');

    expect(trackingOf(eyebrow)).toBe(0);
    expect(trackingOf(hero)).toBe(0);
    expect(trackingOf(section)).toBe(0);
  });

  it('keeps the spacing of a code in the mono face, which is never Nepali', async () => {
    const { code } = await renderPage('ne-NP');

    expect(trackingOf(code)).toBeCloseTo(0.1, 3);
  });

  it('leaves English as it was', async () => {
    const { hero, section, eyebrow } = await renderPage('en-GB');

    expect(leadingOf(hero)).toBeCloseTo(0.95, 2);
    expect(leadingOf(section)).toBeCloseTo(1.05, 2);
    expect(trackingOf(eyebrow)).toBeCloseTo(0.14, 3);
    expect(trackingOf(section)).toBeCloseTo(-0.025, 3);
  });
});
