/**
 * Up to two letters for an avatar, the first of each of the first two words: "Sita Sharma" is
 * "SS", "सीता शर्मा" is "सश". The dashboard's account menu and Mela Business draw them (decision 991).
 */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => (Array.from(word)[0] ?? '').toUpperCase())
    .join('');
}
