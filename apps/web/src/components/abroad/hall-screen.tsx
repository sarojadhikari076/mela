'use client';

import { Paragraph } from '@heroui/react';
import { abroadControllerScreen, attempt } from '@mela/api-client';
import { hallScreenSchema, type HallScreen } from '@mela/contracts';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser-api';

/** Long enough to read a few lines from across a hall; the newest come round every few minutes. */
const SHOW_MS = 10_000;
/** How often the screen asks for blessings the family has just let through. */
const REFRESH_MS = 30_000;

type Screen = { state: 'loading' } | { state: 'closed' } | { state: 'ready'; screen: HallScreen };

/**
 * Asks for the shown blessings now and every 30 seconds. A refusal closes the screen (the family
 * closed the page); no signal keeps showing what it had, since a hall's TV stays on all evening.
 */
function useHallScreen(key: string): Screen {
  const [screen, setScreen] = useState<Screen>({ state: 'loading' });

  useEffect(() => {
    const run = { isCurrent: true };

    async function ask() {
      const result = await attempt(() =>
        abroadControllerScreen({ client: browserApi, path: { key } }),
      );

      if (!run.isCurrent) {
        return;
      }

      if (result.ok) {
        setScreen({ state: 'ready', screen: hallScreenSchema.parse(result.data) });
      } else if (result.status !== null) {
        setScreen({ state: 'closed' });
      }
    }

    void ask();

    const timer = setInterval(() => void ask(), REFRESH_MS);

    return () => {
      run.isCurrent = false;
      clearInterval(timer);
    };
  }, [key]);

  return screen;
}

/** Which blessing is up: the next every ten seconds, round and round. */
function useCycle(count: number): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (count < 2) {
      return;
    }

    const timer = setInterval(() => {
      setTick((was) => was + 1);
    }, SHOW_MS);

    return () => {
      clearInterval(timer);
    };
  }, [count]);

  return count === 0 ? 0 : tick % count;
}

const FRAME =
  'fixed inset-0 z-50 flex flex-col items-center justify-center gap-10 bg-black px-[6vw] text-center text-white';

/**
 * The hall's screen (doc 22, P2e; moment 6; decision 962), at `/ne/a/<key>/screen`: full screen on
 * the hall's TV, one blessing from abroad at a time, the family's name over it, nothing to press.
 * Only what the host let through, and nothing else from the page.
 */
export function HallScreenView() {
  const t = useTranslations('abroad.screen');
  const occasions = useTranslations('family.occasion');
  const { key } = useParams<{ key: string }>();
  const loaded = useHallScreen(key);
  const blessings = loaded.state === 'ready' ? loaded.screen.blessings : [];
  const index = useCycle(blessings.length);
  const shown = blessings.at(index);

  if (loaded.state !== 'ready') {
    return (
      <div className={FRAME}>
        <Paragraph className="text-[clamp(18px,3vw,64px)] text-white/60">
          {loaded.state === 'closed' ? t('closed') : t('loading')}
        </Paragraph>
      </div>
    );
  }

  return (
    <div aria-live="polite" className={FRAME}>
      <Paragraph className="text-[clamp(14px,2.2vw,48px)] tracking-wide text-white/60">
        {t('title', {
          family: loaded.screen.familyName,
          occasion: occasions(loaded.screen.occasion),
        })}
      </Paragraph>
      {shown ? (
        <figure key={`${shown.at}-${shown.name}`} className="flex max-w-[80vw] flex-col gap-8">
          <blockquote className="text-[clamp(24px,4.5vw,104px)] leading-tight font-semibold whitespace-pre-line">
            {shown.message}
          </blockquote>
          <figcaption className="text-[clamp(16px,2.6vw,56px)] text-white/80">
            {shown.name}
          </figcaption>
        </figure>
      ) : (
        <Paragraph className="text-[clamp(20px,3.5vw,80px)] text-white/70">{t('empty')}</Paragraph>
      )}
      {blessings.length > 1 && (
        <Paragraph className="text-[clamp(12px,1.4vw,28px)] text-white/40 tabular-nums">
          {t('count', { at: index + 1, of: blessings.length })}
        </Paragraph>
      )}
    </div>
  );
}
