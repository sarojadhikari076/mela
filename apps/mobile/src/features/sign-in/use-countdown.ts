import { useEffect, useState } from 'react';

/**
 * Seconds left until something may happen again, such as asking for a new code: started from a
 * number of seconds, it counts down once a second to nothing, and stops.
 */
export function useCountdown() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (seconds <= 0) {
      return;
    }

    const timer = setTimeout(() => {
      setSeconds((left) => Math.max(left - 1, 0));
    }, 1_000);

    return () => {
      clearTimeout(timer);
    };
  }, [seconds]);

  return { seconds, start: setSeconds };
}
