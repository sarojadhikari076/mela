import { NATIVE_APP_HEADER, parseNativeAppHeader } from '@mela/contracts';
import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

import { EnvService } from '../config/env.service.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF protection from docs/09-security-privacy-compliance.md. Browsers always send `Origin` on
 * a cross-origin mutation. Requests with no cookie, such as Stripe webhooks, carry no session
 * for a forged request to borrow, so they pass.
 *
 * Mela's native apps send their session with no `Origin`, as any app does, and name themselves in
 * `x-mela-app` (decision 975). A browser can't forge that from another site: a custom header needs
 * a preflight, which CORS refuses to every origin but Mela's own, and a form can't set one. So a
 * request with no `Origin` and a well-formed app header is an app's, and one with another site's
 * `Origin` is refused whatever else it carries.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(private readonly env: EnvService) {}

  canActivate(context: ExecutionContext): boolean {
    const { method, headers } = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(method) || !headers.cookie) {
      return true;
    }

    if (
      [this.env.get('WEB_URL'), this.env.get('DASHBOARD_URL'), this.env.get('DOOR_URL')].includes(
        headers.origin ?? '',
      )
    ) {
      return true;
    }

    const app = headers[NATIVE_APP_HEADER];

    if (
      headers.origin === undefined &&
      parseNativeAppHeader(Array.isArray(app) ? undefined : app)
    ) {
      return true;
    }

    throw new ForbiddenException();
  }
}
