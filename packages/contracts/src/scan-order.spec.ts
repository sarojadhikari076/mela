import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { SCAN_OUTCOMES } from './checkin.js';
import { SCAN_ADMISSION_ORDER, SCAN_DECISION_ORDER } from './scan-order.js';

/**
 * Doc 18's Phase 5: `checkin` is 1,316 lines with no unit specs and **no test that its server
 * rules agree with the door's**. This is that test.
 *
 * It reads both implementations rather than running them, because running them is not the gap:
 * the server's judge needs a database and the phone's needs a manifest, and both are already
 * exercised where they live. What nothing checked is that the two ask their questions in the
 * **same order** — and order is the whole difficulty here. A void ticket presented at the wrong
 * gate must read `VOID`, not `WRONG_GATE`, because being refunded is true at every gate and is
 * the fact the person at the door needs. A ticket outside its window must be refused before it
 * is admitted, not after, or somebody is inside and a scan has to be undone.
 *
 * Reading the source is a blunt instrument and it is the right one here: the thing that goes
 * wrong is a new outcome added to one ladder and not the other, and that is exactly what a
 * reading catches. The regexes are anchored on the outcome names, which the compiler already
 * keeps honest through `Record<ScanOutcome, …>` in the door app.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const SERVER = join(HERE, '../../../apps/api/src/modules/checkin/application/checkin.service.ts');
const DOOR = join(HERE, '../../../apps/door/src/lib/door-state.ts');

/**
 * Every outcome the file decides on, in the order it decides. `NOT_VALID` is dropped: both ends
 * answer it from a constant rather than as a step, so it appears at the top of each file and
 * says nothing about the ladder.
 */
function ladderIn(path: string): string[] {
  const source = readFileSync(path, 'utf8');
  const seen: string[] = [];

  for (const [, outcome] of source.matchAll(/outcome: '([A-Z_]+)'/g)) {
    if (outcome && SCAN_OUTCOMES.includes(outcome as never) && !seen.includes(outcome)) {
      seen.push(outcome);
    }
  }

  return seen.filter((outcome) => outcome !== 'NOT_VALID');
}

/** What the door can reach. A phone holds one event, so it never says `WRONG_EVENT`. */
const onThePhone = SCAN_DECISION_ORDER.filter((outcome) => outcome !== 'WRONG_EVENT');

describe('the order a scan is judged in', () => {
  it('finds both ladders where it expects them', () => {
    expect(ladderIn(SERVER).length).toBeGreaterThan(4);
    expect(ladderIn(DOOR).length).toBeGreaterThan(3);
  });

  it('covers every outcome a door can reach', () => {
    // `NOT_VALID` is answered from a constant rather than as a step: there is no decision to make
    // about a code that is not a ticket. Everything else is either a question in the ladder or
    // one of the two ways an admission can end.
    expect(
      [...SCAN_DECISION_ORDER, ...SCAN_ADMISSION_ORDER.server, 'NOT_VALID'].toSorted(),
    ).toEqual([...SCAN_OUTCOMES].toSorted());
  });

  it('has the server ask in the written order', () => {
    expect(ladderIn(SERVER)).toEqual([...SCAN_DECISION_ORDER, ...SCAN_ADMISSION_ORDER.server]);
  });

  it('has the phone ask in the same order, minus what it cannot know', () => {
    expect(ladderIn(DOOR)).toEqual([...onThePhone, ...SCAN_ADMISSION_ORDER.door]);
  });

  it('keeps the one deliberate difference, and only that one', () => {
    // The server admits atomically and learns "already" from the write returning nothing, which
    // is how a race between two doors is settled (doc 11's must-have 8). A phone has no race to
    // settle, so it looks first. Everything before this point must match.
    expect(
      ladderIn(SERVER)
        .filter((outcome) => outcome !== 'WRONG_EVENT')
        .slice(0, -2),
    ).toEqual(ladderIn(DOOR).slice(0, -2));
    expect([...SCAN_ADMISSION_ORDER.server].toReversed()).toEqual([...SCAN_ADMISSION_ORDER.door]);
  });

  it('refuses a void ticket before it looks at the gate, at both ends', () => {
    for (const path of [SERVER, DOOR]) {
      const ladder = ladderIn(path);

      expect(ladder.indexOf('VOID')).toBeLessThan(ladder.indexOf('WRONG_GATE'));
    }
  });

  it('refuses a ticket outside its window before admitting it, at both ends', () => {
    for (const path of [SERVER, DOOR]) {
      const ladder = ladderIn(path);

      expect(ladder.indexOf('OUTSIDE_WINDOW')).toBeLessThan(ladder.indexOf('ADMITTED'));
    }
  });
});
