/* Release AZ: the inverse of Round 1250's world seed, for attribution only. It is composed NOWHERE by default.
 *
 * WHAT IT DOES. Since Round 1250 (the other lane's PR224) startCareer gives every new Club Manager save a
 * worldSeed, keyed on the save's own start, and from the second season a seeded career plays a world that
 * develops with some variety. A save with no seed plays the projected world it always had, and by the lead's
 * ruling Y1 it never writes a ledger either (recordActualRosterTransfer returns at once). So taking the seed
 * block out of startCareer makes every new save a save from before the release again: a harness that plays new
 * careers must then replay as on the first parent of the merge (b6eb78e7). That is the proof that whatever moved
 * moved for the seed and for nothing else.
 *
 * ONE EDIT, failing closed: the block of startCareer that writes state.worldSeed, from `  if (!world) {` with the
 * line under it (the entropy) to the `  }` that closes its else branch, right above `  return state;`. The pair
 * must stand exactly once in the source, and the block must end where it is expected to, or nothing is changed
 * and the caller is told (exit 2 from the command line, a thrown error from the function). Since Round 1508 a second,
 * smaller cut goes with it: startNextSeason's line that adopts a career with no seed at its next summer, when the tree
 * has it (once at most).
 *
 *   import { withoutWorldSeed } from './lib/cmWorldSeed1250.mjs';    source => source without the seed block
 *   node scripts/lib/cmWorldSeed1250.mjs --apply                      the same edit IN PLACE, for a runner or a
 *                                                                     throwaway checkout only; it refuses a file
 *                                                                     with uncommitted changes. The way back:
 *                                                                     git checkout -- src/lib/clubManager.ts
 *   node scripts/lib/cmWorldSeed1250.mjs --check                      says whether the edit can be made (exit 0)
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADOPT } from './cmNoAdoption1508.mjs';

export const FILE = 'src/lib/clubManager.ts';
export const ANCHOR = '  if (!world) {\n    const entropy = JSON.stringify([state.eraId, state.startYear, state.clubName,\n';
const CLOSE = '    state.worldSeed = world.worldSeed;\n  }\n';
/* Round 1344: startCareer's last line records the opening window's deals once the seed is drawn (the post seed
   flush). With the seed block cut there is no seed and that line hands back the same state, so the inverse still
   makes every new save a save from before Release AZ. Either last line is accepted, so the legs that apply this
   in throwaway checkouts of older commits still run.
   Round 1502 (the critic's correction 3, the one agreed shape): the seed block may be followed by the rounds'
   named blocks, each kept as it is, then one of the last lines. Round 1502's is the watched Champions League,
   opened on the seed; with the seed block cut it keys on the save's own start instead, a different slice, so a
   harness comparing whole states across the inverse strips worldComps on both arms. */
const AFTERS = ['  return state;\n}\n', '  return recordAiDeals(state, unrecorded);\n}\n'];
const NAMED_BLOCKS = [
  // Historical English squads set lower-division strengths after seeding.
  // Keep the complete block in place, in its original order.
  `  if (englishField && lower) {
    const sides = state.historicalEfl ? [...englishField.championship2020, ...englishField.leagueOne2020, ...englishField.leagueTwo2020] : lower;
    for (const club of sides) {
      state.clubStrengths[club] = rosterXIAvg(additionalHistoricSquad(state, club, 0) ?? []) ?? 65;
    }
  }
`,
  '  /* Round 1502: a club not in the Champions League watches it, opened after the seed it is keyed on. */\n  openWorldUclOnStart(state, world);\n',
  /* Round 1510 (the lead's ruling 2d): the domestic super cup's season one edition, keyed on the seed the same way. */
  "  /* Round 1510: the country's super cup, season one's edition, followed, opened after the seed it is keyed on. */\n  openOneOffsOnStart(state, world);\n",
  "  if (state.worldComps?.ucl?.me === state.clubName) insertWorldNights(state, 'ucl');\n",
  /* Round 1600 fix: the stamped ledger of a new seeded career on today's world; with the seed block cut it writes none. */
  "  /* Round 1600 fix: a new seeded career on today's world as it reads now (never the dailies' curve 1 view) starts a stamped ledger, so its identity stays exact (nearAges). */\n  if (!world && state.worldSeed !== undefined && (state.eraId ?? 'now') === 'now' && cmWorldReadsAge()) state.worldRoster = { version: 1, eraId: 'now', records: [], curve: CM_AGE_CURVE };\n",
];
// The loan snapshot uses a guarded ledger initializer. Preserve the whole
// pair. Accept the older initializer on trees that predate the loan.
const oldLedger = NAMED_BLOCKS.at(-1);
const loanLedger = oldLedger.replace('!world && state.worldSeed', '!world && state.worldRoster === undefined && state.worldSeed')
  + "  if (awayOnLoan && worldRosterOwner(state, LJUBICIC_LOAN.key) === undefined) {\n"
  + "    const player = state.loanedOut?.find(loan => loan.player.worldRosterKey === LJUBICIC_LOAN.key)?.player;\n"
  + "    if (player) state.worldRoster = recordWorldRosterTransfer(state, {\n"
  + "      player, from: LJUBICIC_LOAN.parent, to: LJUBICIC_LOAN.parent, kind: 'snapshot', since: awayOnLoan.since,\n"
  + "    }).worldRoster;\n  }\n";
// The historic draw and dated Italian competitions bracket the existing
// opening checks in 8ae2ef355. Preserve both exact blocks, or neither on
// earlier trees. A new statement, a changed guard or a reorder must fail.
const openingFields = { length: 1958, sha256: '0d81769c7f1c49f74003e61096f0648b6c3ad8eb4960df94a665a43753985dbe' };
const italianDates = { length: 4736, sha256: '47d5eabd708797a0809571630612a79280b17d6726717badb49c8e7281c2d826' };
// The 2014, 2015 and 2016 editions each add a creation guard and a copy on a job
// change. Match a whole edition, keeping both statements in place while
// removing the independent seed block.
const italianMerger = { length: 4989, sha256: '85d3291fd5352e0f6fc779a6aaeaa977fed7ae2243981398b6d82488f5fa7290' };
const italianLega2015 = { length: 5245, sha256: '1bdbe605de1af0fa5f1231d02ff14aa2daef713b56f5fcf804b77fb7808f6f5d' };
const italianLega2016 = { length: 5498, sha256: 'ac5c8ad8bed1b782a27b3d0a10b223341f69e3b80357b7edac674d5df3a8dc7c' };
const italianLega2017 = { length: 5751, sha256: '69f103fcd5a26083331c9c1c4f10aea9de30db494cdb27eb1ee9d1bead66b58e' };
const italianLega2018 = { length: 6131, sha256: 'a7d166e8106a2d25536aa33807dfc78bef8fb47826aa0833e5d17402d1933bcb' };
function matchesBlock(text, start, block) {
  return createHash('sha256').update(text.slice(start, start + block.length)).digest('hex') === block.sha256;
}
const afterSeedBlock = (text, end) => {
  let at = end;
  if (matchesBlock(text, at, openingFields)) {
    at += openingFields.length;
    for (const block of NAMED_BLOCKS.slice(0, -1)) {
      if (!text.startsWith(block, at)) return false;
      at += block.length;
    }
    const dates = [italianDates, italianMerger, italianLega2015, italianLega2016, italianLega2017, italianLega2018].find(block => matchesBlock(text, at, block));
    if (!dates) return false;
    at += dates.length;
    return text.startsWith(loanLedger + AFTERS[1], at);
  }
  for (const block of NAMED_BLOCKS.slice(0, -1)) {
    if (text.startsWith(block, at)) at += block.length;
  }
  if (text.startsWith(loanLedger, at)) at += loanLedger.length;
  else if (text.startsWith(oldLedger, at)) at += oldLedger.length;
  return AFTERS.some(after => text.startsWith(after, at));
};
/* Round 1508: the line of startNextSeason that adopts a career with no seed into the living world (one source). */
export { ADOPT };

/** The source of clubManager.ts with the seed block of startCareer taken out. Line endings are read as LF. */
export function withoutWorldSeed(source) {
  const text = source.split('\r\n').join('\n');
  const count = text.split(ANCHOR).length - 1;
  if (count !== 1) throw new Error(`cmWorldSeed1250: the seed block's anchor is in ${FILE} ${count} times, it must be exactly once`);
  const start = text.indexOf(ANCHOR);
  const close = text.indexOf(CLOSE, start);
  if (close < 0) throw new Error(`cmWorldSeed1250: the seed block in ${FILE} does not end with its else branch`);
  const end = close + CLOSE.length;
  if (!afterSeedBlock(text, end)) throw new Error(`cmWorldSeed1250: the seed block in ${FILE} is not the last thing startCareer does`);
  const block = text.slice(start, end);
  if (block.split('\n').length > 14 || !block.includes('state.worldSeed = Math.floor(')) throw new Error(`cmWorldSeed1250: the cut in ${FILE} is not the seed block`);
  let out = text.slice(0, start) + text.slice(end);
  if (out === text) throw new Error('cmWorldSeed1250: the edit changed nothing');
  /* Round 1508: a save from before the release also never joins the living world at its next summer, so the line
     that adopts it (startNextSeason's first) comes out too. A tree older than that round has no such line. */
  const adopt = out.split(ADOPT).length - 1;
  if (adopt > 1) throw new Error(`cmWorldSeed1250: the adoption line is in ${FILE} ${adopt} times, it must be once at most`);
  if (adopt === 1) out = out.replace(ADOPT, () => '');
  return out;
}

const here = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === here) {
  const root = path.resolve(path.dirname(here), '../..');
  const file = path.join(root, FILE);
  const mode = process.argv[2];
  try {
    const out = withoutWorldSeed(readFileSync(file, 'utf8'));
    if (mode === '--check') { console.log(`cmWorldSeed1250: the seed block stands once in ${FILE} and can be taken out`); process.exit(0); }
    if (mode !== '--apply') { console.error('cmWorldSeed1250: say --check or --apply'); process.exit(2); }
    const dirty = spawnSync('git', ['status', '--porcelain', '--', FILE], { cwd: root, encoding: 'utf8' });
    if (dirty.status !== 0 || dirty.stdout.trim()) { console.error(`cmWorldSeed1250: ${FILE} has uncommitted changes (or git could not say). Nothing was changed.`); process.exit(2); }
    writeFileSync(file, out);
    console.log(`cmWorldSeed1250: the seed block is out of ${FILE}. The way back: git checkout -- ${FILE}`);
  } catch (e) {
    console.error(`${e.message}. Nothing was changed.`);
    process.exit(2);
  }
}
