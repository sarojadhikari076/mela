import {
  contactDetailSchema,
  contactInputSchema,
  contactListSchema,
  contactSchema,
  importContactsSchema,
  importedContactsSchema,
  type Contact,
  type ContactDetail,
  type ContactList,
  type ImportedContacts,
} from '@mela/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { ContactsService } from '../application/contacts.service.js';

class ContactInputDto extends createZodDto(contactInputSchema) {}
class ContactDto extends createZodDto(contactSchema) {}
class ContactListDto extends createZodDto(contactListSchema) {}
class ContactDetailDto extends createZodDto(contactDetailSchema) {}
class ImportContactsDto extends createZodDto(importContactsSchema) {}
class ImportedContactsDto extends createZodDto(importedContactsSchema) {}

/**
 * The signed-in account's own contacts (ADR 0014, decision 1126): the households it keeps to
 * invite. Any account's, as anyone plans a function; another account's are a 404.
 */
@ApiTags('Contacts')
@ApiProblems('unauthorized')
@Controller('contacts')
export class ContactsController {
  constructor(private readonly contacts: ContactsService) {}

  @Get()
  @Authenticated()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: ContactListDto })
  list(@Session() { user }: UserSession): Promise<ContactList> {
    return this.contacts.list(user.id);
  }

  @Post()
  @Authenticated()
  @ZodResponse({ status: 201, type: ContactDto })
  @ApiProblems('unprocessable')
  add(@Session() { user }: UserSession, @Body() body: ContactInputDto): Promise<Contact> {
    return this.contacts.add(user.id, body);
  }

  /** Those picked from the phone's address book, each once (ADR 0015). */
  @Post('import')
  @Authenticated()
  @ZodResponse({ status: 201, type: ImportedContactsDto })
  @ApiProblems('unprocessable')
  import(
    @Session() { user }: UserSession,
    @Body() body: ImportContactsDto,
  ): Promise<ImportedContacts> {
    return this.contacts.import(user.id, body);
  }

  @Get(':contactId')
  @Authenticated()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: ContactDetailDto })
  @ApiProblems('notFound')
  read(
    @Session() { user, session }: UserSession,
    @Param('contactId') contactId: string,
  ): Promise<ContactDetail> {
    return this.contacts.read(user, new Date(session.createdAt), contactId);
  }

  @Patch(':contactId')
  @Authenticated()
  @ZodResponse({ type: ContactDto })
  @ApiProblems('notFound', 'unprocessable')
  change(
    @Session() { user }: UserSession,
    @Param('contactId') contactId: string,
    @Body() body: ContactInputDto,
  ): Promise<Contact> {
    return this.contacts.change(user.id, contactId, body);
  }

  @Delete(':contactId')
  @Authenticated()
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('notFound')
  remove(@Session() { user }: UserSession, @Param('contactId') contactId: string): Promise<void> {
    return this.contacts.remove(user.id, contactId);
  }
}
