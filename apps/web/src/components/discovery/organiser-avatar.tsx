import { AvatarFallback, AvatarImage, AvatarRoot } from '@heroui/react';

const SIZES = { sm: 'size-8 text-sm', lg: 'size-16 text-2xl' } as const;

export type OrganiserAvatarProps = {
  name: string;
  logoUrl: string | null;
  size?: keyof typeof SIZES;
};

/** An organiser's logo, or the first letter of their name when they have none. */
export function OrganiserAvatar({ name, logoUrl, size = 'lg' }: OrganiserAvatarProps) {
  return (
    <AvatarRoot aria-hidden className={`shrink-0 ${SIZES[size]}`}>
      {logoUrl && <AvatarImage alt="" src={logoUrl} />}
      <AvatarFallback className="font-display font-black">
        {name.trim().charAt(0).toUpperCase()}
      </AvatarFallback>
    </AvatarRoot>
  );
}
