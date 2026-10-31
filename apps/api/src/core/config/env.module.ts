import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { parseEnv } from './env.js';
import { EnvService } from './env.service.js';

@Global()
@Module({
  imports: [ConfigModule.forRoot({ ignoreEnvFile: true, validate: parseEnv })],
  providers: [EnvService],
  exports: [EnvService],
})
export class EnvModule {}
