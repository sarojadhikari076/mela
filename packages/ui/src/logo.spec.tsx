import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { CanopyMark, LOCKUP, Logo } from './logo.js';

describe('the lockup', () => {
  // Tailwind needs its classes spelled out, so `Logo` can't read `LOCKUP`: this keeps the page's
  // lockup and the share cards' one shape.
  it('spells the shared proportions in its classes', () => {
    const markup = renderToStaticMarkup(<Logo />);

    expect(markup).toContain(`h-[${LOCKUP.mark.toFixed(3)}em] w-[${LOCKUP.mark.toFixed(3)}em]`);
    expect(markup).toContain(`translate-y-[${LOCKUP.drop.toFixed(3)}em]`);
    expect(markup).toContain(`gap-[${String(LOCKUP.gap)}em]`);
  });

  it('puts the ridge on the cap line and the feet on the baseline', () => {
    // The mark's ridge is at 16 of its 64 units and its feet at 59, measured from its top edge.
    const ridgeAboveBaseline = LOCKUP.mark * ((59 - 16) / 64);
    const feetAboveEdge = LOCKUP.mark * ((64 - 59) / 64);

    expect(ridgeAboveBaseline).toBeCloseTo(0.7, 6);
    expect(LOCKUP.drop).toBeCloseTo(feetAboveEdge, 6);
  });
});

describe('CanopyMark', () => {
  // A share card is drawn by Satori, which reads no classes: an SVG with no size of its own is
  // drawn at its viewBox's 64, whatever box it sits in. The card's mark was, for a day.
  it('is the size it was asked for, without a class to say so', () => {
    const markup = renderToStaticMarkup(<CanopyMark size={47} />);

    expect(markup).toMatch(/<svg[^>]* height="47"/);
    expect(markup).toMatch(/<svg[^>]* width="47"/);
  });

  // Decision 1054: one master, so a favicon's mark is the app icon's and the header's.
  it("keeps the valance's ticket bites at every size", () => {
    expect(renderToStaticMarkup(<CanopyMark size={16} />)).toContain('a3.75 3.75');
    expect(renderToStaticMarkup(<CanopyMark size={47} />)).toContain('a3.75 3.75');
  });
});
