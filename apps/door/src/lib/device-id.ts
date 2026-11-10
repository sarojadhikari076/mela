const DEVICE_KEY = 'mela-door-device';

/** Names the phone in scans, so staff can tell which device let someone in. */
export function deviceId(): string {
  try {
    const known = localStorage.getItem(DEVICE_KEY);

    if (known) {
      return known;
    }

    const made = crypto.randomUUID();

    localStorage.setItem(DEVICE_KEY, made);

    return made;
  } catch {
    return 'unknown-device';
  }
}
