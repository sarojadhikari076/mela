type Environment = Readonly<Record<string, string | undefined>>;

/**
 * A deployment serving the seeded demo, not real events (decision 781): it asks search engines to
 * stay away, lists nothing in its sitemap and says on every page that its tickets aren't real.
 * Off unless `DEMO_MODE=on`, so a real deployment can't be hidden by accident.
 */
export function isDemoMode(env: Environment = process.env): boolean {
  return env.DEMO_MODE === 'on';
}
