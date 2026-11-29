import type { ReactNode } from 'react';

import { FunctionConsole } from '../../../../../../components/me/functions/function-console';

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ occasionId: '__build-check__' }];
}

export type FunctionLayoutProps = { children: ReactNode };

/** One function's console: read once in the browser, its header and its pages as tabs. */
export default function FunctionLayout({ children }: FunctionLayoutProps) {
  return <FunctionConsole>{children}</FunctionConsole>;
}
