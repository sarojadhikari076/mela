import { Module } from '@nestjs/common';

import { AuditController } from './api/audit.controller.js';
import { AuditRepository } from './infrastructure/audit.repository.js';

@Module({ controllers: [AuditController], providers: [AuditRepository] })
export class AuditModule {}
