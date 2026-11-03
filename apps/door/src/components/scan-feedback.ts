const GOOD_TONE = 880;
const BAD_TONE = 220;
const GOOD_SECONDS = 0.15;
const BAD_SECONDS = 0.45;

/** A buzz and a tone you can tell apart without looking. Neither is supported everywhere. */
export function signalScan(isGood: boolean): void {
  // Safari has no vibration, whatever the types say.
  if ('vibrate' in navigator) {
    navigator.vibrate(isGood ? 80 : [120, 80, 120, 80, 120]);
  }

  try {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();

    oscillator.frequency.value = isGood ? GOOD_TONE : BAD_TONE;
    oscillator.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + (isGood ? GOOD_SECONDS : BAD_SECONDS));
    oscillator.onended = () => void audio.close();
  } catch {
    // The screen and the buzz have already said it.
  }
}
