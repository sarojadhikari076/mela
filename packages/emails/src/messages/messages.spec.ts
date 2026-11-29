import { translationProblems } from '@mela/i18n';
import { describe, expect, it } from 'vitest';

import { complaintsNe } from './complaints-ne.js';
import { complaintsEn } from './complaints.js';
import { en } from './en.js';
import { invitationsNe } from './invitations-ne.js';
import { invitationsEn } from './invitations.js';
import { moneyNe } from './money-ne.js';
import { moneyEn } from './money.js';
import { myDataNe } from './my-data-ne.js';
import { myDataEn } from './my-data.js';
import { ne } from './ne.js';
import { pushNe } from './push-ne.js';
import { pushEn } from './push.js';
import { staffNe } from './staff-ne.js';
import { staffEn } from './staff.js';
import { teamNe } from './team-ne.js';
import { teamEn } from './team.js';

/**
 * Decision 441. TypeScript already holds `ne.ts` to English's keys; this holds each Nepali message
 * to the same values and tags, so a dropped `{amount}` or `<link>` fails here rather than in a
 * buyer's inbox.
 */
describe('the buyer’s emails in Nepali', () => {
  it('have every English message, each taking the same values and tags', () => {
    expect(translationProblems(en, ne)).toEqual([]);
  });
});

describe('the team’s and accounts’ emails in Nepali', () => {
  it('have every English message, each taking the same values and tags', () => {
    expect(translationProblems(teamEn, teamNe)).toEqual([]);
    expect(translationProblems(moneyEn, moneyNe)).toEqual([]);
    expect(translationProblems(staffEn, staffNe)).toEqual([]);
    expect(translationProblems(complaintsEn, complaintsNe)).toEqual([]);
    expect(translationProblems(pushEn, pushNe)).toEqual([]);
    expect(translationProblems(invitationsEn, invitationsNe)).toEqual([]);
  });

  it('share no namespace with a buyer’s, so neither overwrites the other', () => {
    const namespaces = [
      ...Object.keys(en),
      ...Object.keys(teamEn),
      ...Object.keys(moneyEn),
      ...Object.keys(staffEn),
      ...Object.keys(complaintsEn),
      ...Object.keys(pushEn),
      ...Object.keys(invitationsEn),
    ];

    expect(namespaces.filter((name, index) => namespaces.indexOf(name) !== index)).toEqual([]);
  });
});

describe('the codes for a buyer’s data in Nepali', () => {
  it('have every English message, each taking the same values and tags', () => {
    expect(translationProblems(myDataEn, myDataNe)).toEqual([]);
  });
});
