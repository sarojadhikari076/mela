import { Global, Injectable, Module } from '@nestjs/common';

/** All time-based logic reads this, so tests can move time without real sleeps. */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}

@Global()
@Module({
  providers: [Clock],
  exports: [Clock],
})
export class ClockModule {}
