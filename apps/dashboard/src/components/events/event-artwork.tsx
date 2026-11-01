import Image from 'next/image';

const HUE_RANGE = 220;

/**
 * Stable for an event, so its card keeps its look until the organiser adds real artwork. The range
 * stops short of purple, which doc 04 rules out.
 */
function hueOf(id: string): number {
  let hash = 0;

  for (const character of id) {
    hash = (hash * 31 + character.charCodeAt(0)) % HUE_RANGE;
  }

  return hash;
}

export function EventArtwork({
  id,
  name,
  imageUrl,
  className,
}: {
  id: string;
  name: string;
  imageUrl: string | null;
  className?: string;
}) {
  // Already re-encoded and sized by the API, so Next has nothing to add.
  if (imageUrl) {
    return (
      <div aria-hidden className={`relative overflow-hidden ${className ?? ''}`}>
        <Image fill unoptimized alt="" className="object-cover" src={imageUrl} />
      </div>
    );
  }

  const hue = hueOf(id);

  return (
    <div
      aria-hidden
      className={`flex items-end overflow-hidden p-3 ${className ?? ''}`}
      style={{
        backgroundImage: `linear-gradient(135deg, oklch(0.5 0.1 ${String(hue)}), oklch(0.3 0.08 ${String(hue + 50)}))`,
      }}
    >
      <span className="text-5xl leading-none font-bold text-white/25">{name.charAt(0)}</span>
    </div>
  );
}
