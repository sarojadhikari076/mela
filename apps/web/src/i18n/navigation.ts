import { createNavigation } from 'next-intl/navigation';

import { routing } from './routing';

/** Next's own, keeping the buyer in the language they are reading: `/ne` stays on every link. */
export const { Link, usePathname, useRouter, getPathname } = createNavigation(routing);
