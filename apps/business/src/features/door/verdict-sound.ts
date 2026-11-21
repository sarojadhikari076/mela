import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import admit from '../../../assets/sounds/admit.wav';
import refuse from '../../../assets/sounds/refuse.wav';
import warn from '../../../assets/sounds/warn.wav';

import type { Tone } from './verdict-card';

/** Two rising notes to let in, one to send elsewhere, two low ones for no (decision 1007). */
const SOUNDS: Record<Tone, number> = { success: admit, warning: warn, danger: refuse };

const players = new Map<Tone, AudioPlayer>();

/**
 * A verdict heard, for a door looking at the queue rather than the phone. Each sound is loaded
 * once and played from its start; the phone's silent switch is respected.
 */
export function playVerdict(tone: Tone): void {
  let player = players.get(tone);

  if (!player) {
    player = createAudioPlayer(SOUNDS[tone]);
    players.set(tone, player);
  }

  const sound = player;

  sound
    .seekTo(0)
    .then(() => {
      sound.play();
    })
    .catch(() => undefined);
}
