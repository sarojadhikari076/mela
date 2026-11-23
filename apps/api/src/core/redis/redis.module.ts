import { Global, Module } from '@nestjs/common';

import { JsonCache } from './json-cache.js';
import { RedisService } from './redis.service.js';

@Global()
@Module({
  providers: [JsonCache, RedisService],
  exports: [JsonCache, RedisService],
})
export class RedisModule {}
