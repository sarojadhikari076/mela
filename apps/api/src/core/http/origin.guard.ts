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

    throw new ForbiddenException();
  }
}
