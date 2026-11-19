import { preferencesSchema, updatePreferencesSchema, type Preferences } from '@mela/contracts';
import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PersonalPreferences } from '../application/personal-preferences.js';

class PreferencesDto extends createZodDto(preferencesSchema) {}
class UpdatePreferencesDto extends createZodDto(updatePreferencesSchema) {}

/**
 * The signed-in person's own choices (decisions 845 and 846). No route takes a person's id: the
 * session says whose they are, so nobody can read or change anyone else's.
 */
@ApiTags('Identity')
@ApiCookieAuth()
@ApiProblems('unauthorized')
@Controller('me/preferences')
export class MyPreferencesController {
  constructor(private readonly preferences: PersonalPreferences) {}

  @Get()
  @Authenticated()
  @ZodResponse({ type: PreferencesDto })
  read(@Session() { user }: UserSession): Promise<Preferences> {
    return this.preferences.get(user.id);
  }

  /** One choice at a time, as each switch saves itself; answers with every choice as it now is. */
  @Patch()
  @Authenticated()
  @ZodResponse({ type: PreferencesDto })
  @ApiProblems('unprocessable')
  update(
    @Session() { user }: UserSession,
    @Body() body: UpdatePreferencesDto,
  ): Promise<Preferences> {
    return this.preferences.update(user.id, body);
  }
}
