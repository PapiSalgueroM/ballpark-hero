/* College Grid page harness: the page judges in memory, charges only a no, offers the key's names and says only what the key holds.

   Round 611. College Grid used to send every guess to an AI validator that
   runs out of its free allowance for most of the US day; a guess it could
   not confirm was never counted, so boards could be neither won nor lost.
   The page now judges against the answer key in memory. This fence reads the
   page's code with comments stripped (a guard that reads its own prose
   proves nothing) so the old path cannot come back one line at a time.

   WHAT THIS HOLDS:
     1. JUDGED IN MEMORY. src/hooks/useCollegeGrid.ts imports @/lib/collegeGrid,
        calls the local judge for each mode and fetchCollegeGridData, and carries no
        functions.invoke(, no exhausted and no checkingDown. The page carries
        no checkingDown either. Round 1105: the key comes through the static
        door. The hook calls fetchCollegeGridData(COLLEGE_KEY_URLS), the lib's
        fetchCollegeGridData hands the engine a staticSource decoded by
        decodeCollegeKey, and neither src/lib/collegeGrid.ts nor
        src/lib/gridEngine.ts carries a ?url import (node harnesses bundle
        both with esbuild).
     2. ONLY A NO COSTS A GUESS. In submitGuess, the not-found and duplicate
        branches and the unknown branch all return without calling
        addDailyGuess; every addDailyGuess call sits after the unknown branch;
        the no branch adds { t: 'x' }; the catch adds only on a yes. Round
        1105: a pick made while the key is missing is unverified. After the
        awaited key load a null key returns before the verdict, tells the
        player, and holds no addDailyGuess.
     3. THE KEY'S NAMES. src/components/college-grid/CollegeGridSearch.tsx
        searches COLLEGE_GRID_PLAYER_SOURCE with validateOnly and never
        imports the hand typed nflCareerPlayers list. Round 1105: the source
        comes from @/lib/collegeGridKey, and collegeSearchSource in the lib
        defines local rows and no ilikeLimit, so a search makes no request.
     4. THE COPY ONLY ASKS WHAT THE POOL OFFERS. The '/college-grid' guide
        entry, the page, the how to play dialog and the hook's messages name
        no retired label, no 2000 to 2026 pool and no "any name you can
        spell". Every (player, school, criterion) the copy states judges yes
        against the committed key, and each named player is first asserted to
        still be in that copy. The page's examples are parsed out of the page
        itself; the prose claims are listed below with the file they live in.
        Every criterion the guide, the page or the dialog names (First Round
        Pick, Top 5 Pick and so on) is dealt on at least one board, so the
        copy never promises a column the pool cannot deal.
     5. A SAVE FROM ANOTHER BOARD IS NOT SHOWN. Both action shapes carry the
        board id, every addDailyGuess call passes it, and a restored log with
        a different id is compared, cleared with reset(), held off the screen
        while it clears, and cannot be played on.
     6. RETURNING PLAYERS SEE THE REWRITTEN RULES ONCE. The page marks the
        Classic rules seen under RULES_SEEN_KEY, which is not 'cg-rules-seen'
        (the flag players already hold from the pre-611 rules), and reads
        and writes both modes' separate flags through safe storage.
     7. THE HEISMAN UNKNOWN TOAST ONLY SAYS WHAT IS TRUE. The sentence the hook
        prints when Heisman Winner cannot be settled is read out of the hook,
        and its claim is tested on every player in the key the toast can show
        for (heismanOpen). A winner's surname at one of his schools opens the
        label too, so "shares his name" is false for DaShaun White.
     8. KEY READINESS BY MODE. Classic opens immediately once daily progress
        is ready (Round 1105). Draft Windows waits for its verified key. A key
        error releases the loader so the page can show its fallback.

   NEGATIVE CONTROLS. Every one runs on EVERY invocation, in memory, and each
   refuses to run unless its target text appears exactly once:
     invoke         plants a functions.invoke of college-grid-validate in the hook   section 1
     pagedread      removes the staticSource line from fetchCollegeGridData          section 1
     chargeunknown  plants an addDailyGuess x in the unknown branch                  section 2
     notfound       removes the unknown-name early return                            section 2
     duplicate      removes the already-used player's early return                   section 2
     acceptmissing  plants an addDailyGuess ok in the missing key branch             section 2
     typedlist      plants the nflCareerPlayers import in the search box             section 3
     remotesearch   plants the old remote source back in collegeSearchSource         section 3
     copy           plants "SEC Conference" into the guide intro                     section 4
     undealt        plants a criterion no board deals into the guide intro           section 4
     noboardid      removes the board id comparison from the hook                    section 5
     oldseenkey     sets the rules flag back to 'cg-rules-seen'                      section 6
     heismanname    sets the Heisman sentence back to "shares his name"              section 7
     gateboard      makes Classic wait for gridData                                   section 8
     unverifieddraft removes the Draft Windows key gate                               section 8
   SIM_CGPAGE_CONTROL=<name> runs just that control and exits 0 only if it fired.

   Run: node scripts/simCollegeGridPage.mjs
*/
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readKeyFile } from './genCollegeGridData.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOOK = 'src/hooks/useCollegeGrid.ts';
const PAGE = 'src/pages/CollegeGrid.tsx';
const DIALOG = 'src/components/college-grid/CollegeGridHowToPlay.tsx';
const SEARCH = 'src/components/college-grid/CollegeGridSearch.tsx';
const GUIDE = 'src/data/gameContent/college.ts';
const LIB = 'src/lib/collegeGrid.ts';
const ENGINE = 'src/lib/gridEngine.ts';

const CONTROLS = { invoke: 1, pagedread: 1, chargeunknown: 2, notfound: 2, duplicate: 2, acceptmissing: 2, typedlist: 3, remotesearch: 3, copy: 4, undealt: 4, noboardid: 5, oldseenkey: 6, heismanname: 7, gateboard: 8, unverifieddraft: 8 };
const ONLY = process.env.SIM_CGPAGE_CONTROL || '';
if (ONLY && !CONTROLS[ONLY]) {
  console.error(`SIM_CGPAGE_CONTROL=${ONLY} is not a control this harness knows (${Object.keys(CONTROLS).join(', ')})`);
  process.exit(1);
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'simcgpage-'));
process.on('exit', () => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* best effort */ } });

let failures = 0;
const fail = m => { failures += 1; console.error('  FAIL: ' + m); };
const abort = m => { console.error(m); process.exit(1); };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').split('\r\n').join('\n');
const stripComments = s => s.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

function mustReplace(text, from, to, what) {
  const n = text.split(from).length - 1;
  if (n !== 1) abort(`control cannot run: ${what} carries ${n} copies of ${JSON.stringify(from.slice(0, 70))}, not exactly one, so this control would prove nothing`);
  return text.replace(from, to);
}

/** The text from the first "{" at or after `at` to its matching "}", or null. */
function blockFrom(text, at) {
  const open = text.indexOf('{', at);
  if (open < 0) return null;
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}') { depth -= 1; if (depth === 0) return { start: open, end: i + 1, body: text.slice(open, i + 1) }; }
  }
  return null;
}

function guideEntry(content) {
  const start = content.indexOf("'/college-grid': {");
  if (start < 0) return '';
  const end = content.indexOf("\n  '/", start + 1);
  return content.slice(start, end < 0 ? content.length : end);
}

const source = {
  hook: stripComments(read(HOOK)),
  page: stripComments(read(PAGE)),
  dialog: stripComments(read(DIALOG)),
  search: stripComments(read(SEARCH)),
  guide: guideEntry(read(GUIDE)),
  lib: stripComments(read(LIB)),
  engine: stripComments(read(ENGINE)),
};
if (!source.guide) abort(`${GUIDE} has no '/college-grid' entry; NOTHING WAS CHECKED`);

// ---------------------------------------------------------------------------
// The sections, each a function of the source it reads so a control can feed it a planted copy
// ---------------------------------------------------------------------------

function sectionOne(hook, page, lib, engine) {
  const out = [];
  if (!/from '@\/lib\/collegeGrid'/.test(hook)) out.push('the hook does not import @/lib/collegeGrid');
  if (!/return draftBoard \? judgeDraftWindow\([^;]+\) : judgeCollegeCell\([^;]+\);/.test(hook)) out.push('the hook does not route each mode to its local judge');
  /* Round 1105: the key comes through the static door, by the two addresses
     src/lib/collegeGridKey.ts hands over, and never out of the table. */
  if (!/fetchCollegeGridData\(COLLEGE_KEY_URLS\)/.test(hook)) out.push('the hook does not load the key through its two shipped files (fetchCollegeGridData(COLLEGE_KEY_URLS))');
  const loadAt = lib.indexOf('export async function fetchCollegeGridData(urls: { search: string; judge: string })');
  const load = loadAt >= 0 ? blockFrom(lib, lib.indexOf(')', loadAt)) : null;
  if (!load) out.push('fetchCollegeGridData in the lib no longer takes the two addresses');
  else {
    if (!/fetchFranchiseGridData\(/.test(load.body)) out.push('fetchCollegeGridData no longer goes through the shared grid engine');
    if (!/\bstaticSource: \{ urls: \[urls\.search, urls\.judge\], toRows: decodeCollegeKey \}/.test(load.body)) out.push('the config fetchCollegeGridData hands the engine names no staticSource, so the key would be paged out of the table again');
    if (/markCollegeNamesakes\(/.test(load.body)) out.push('fetchCollegeGridData marks namesakes itself; the flags ride in the judge file');
  }
  if (/\?url\b/.test(lib)) out.push(`${LIB} carries a ?url import; node harnesses bundle it with esbuild, which would read the file itself`);
  if (/\?url\b/.test(engine)) out.push(`${ENGINE} carries a ?url import; node harnesses bundle it with esbuild, which would read the file itself`);
  if (/functions\.invoke\(/.test(hook)) out.push('the hook invokes an edge function; the page must judge in memory');
  if (/exhausted/i.test(hook)) out.push('the hook still reads an exhausted flag');
  if (/checkingDown/.test(hook)) out.push('the hook still carries checkingDown');
  if (/checkingDown/.test(page)) out.push('the page still carries checkingDown');
  return out;
}

const KEY_BRANCH_GONE = 'submitGuess no longer returns on a missing key after awaiting the key load (if (!data) after await Promise.race)';
const KEY_BRANCH_CHARGES = 'the missing key branch calls addDailyGuess: a pick nobody checked is put on the guess log (accept on error)';
const FINAL_VERDICT = 'const verdict = verdictOf(player);';

function sectionTwo(hook) {
  const out = [];
  const at = hook.indexOf('const submitGuess');
  const submit = at >= 0 ? blockFrom(hook, hook.indexOf('async (playerName', at)) : null;
  if (!submit) return ['no submitGuess body found in the hook'];
  const body = submit.body;
  const judgeAt = body.indexOf(FINAL_VERDICT);
  if (judgeAt < 0 || body.lastIndexOf(FINAL_VERDICT) !== judgeAt) return ['submitGuess must have one final verdict from the same judge used for namesakes'];
  if (!/const verdictOf = \(p: CollegeJudgeEntry\) => judgePick\(p, capturedCell\);/.test(body)) out.push('submitGuess does not judge the captured square through the shared mode dispatcher');
  const before = body.slice(0, judgeAt);
  if (!/if \(!player\) \{[^}]*return;/.test(before)) out.push('a name the key does not carry no longer returns before judging');
  if (!/already on your board[\s\S]*?return;/.test(before)) out.push('a player already on the board no longer returns before judging');
  if (/addDailyGuess\(/.test(before)) out.push('a guess is added before the verdict (the not-found or duplicate branch charges)');
  /* Round 1105: a pick made while the key is missing. After the awaited key
     load, a null key returns before the verdict and adds nothing. */
  const raceAt = before.indexOf('await Promise.race(');
  const missingAt = raceAt >= 0 ? before.indexOf('if (!data) {', raceAt) : -1;
  const missing = missingAt >= 0 ? blockFrom(before, missingAt) : null;
  if (!missing) out.push(KEY_BRANCH_GONE);
  else {
    if (!/return;/.test(missing.body)) out.push('the missing key branch does not return, so a pick nobody checked falls through to the judge');
    if (/addDailyGuess\(/.test(missing.body)) out.push(KEY_BRANCH_CHARGES);
    if (!/toast\(KEY_UNVERIFIED\)/.test(missing.body)) out.push('the missing key branch no longer tells the player the pick was not checked');
  }
  const unknownAt = body.indexOf("if (verdict === 'unknown')");
  const unknown = unknownAt >= 0 ? blockFrom(body, unknownAt) : null;
  if (!unknown) out.push("no if (verdict === 'unknown') branch in submitGuess");
  else {
    if (/addDailyGuess\(/.test(unknown.body)) out.push('the unknown branch calls addDailyGuess, so a guess the records cannot settle is charged');
    if (!/return;/.test(unknown.body)) out.push('the unknown branch does not return, so it falls through to a charge');
    const calls = [...body.matchAll(/addDailyGuess\(/g)].map(m => m.index);
    if (calls.some(i => i < unknown.end)) out.push('an addDailyGuess call sits before the end of the unknown branch');
  }
  const yesAt = body.indexOf("if (verdict === 'yes') {");
  const yes = yesAt >= 0 ? blockFrom(body, yesAt) : null;
  const rest = yes ? body.slice(yes.end) : '';
  const elseBlock = /^\s*else\s*\{/.test(rest) ? blockFrom(rest, 0) : null;
  if (!yes || !elseBlock) out.push("no if (verdict === 'yes') { ... } else { ... } pair in submitGuess");
  else {
    if (!/addDailyGuess\(\{ t: 'x'/.test(elseBlock.body)) out.push("the no branch does not add { t: 'x' }");
    if (!/addDailyGuess\(\{ t: 'ok'/.test(yes.body)) out.push("the yes branch does not add { t: 'ok' }");
  }
  const xCalls = (body.match(/addDailyGuess\(\{ t: 'x'/g) || []).length;
  if (xCalls !== 1) out.push(`submitGuess adds a miss in ${xCalls} places; only the no branch may`);
  const catchAt = body.indexOf('catch');
  const catchBlock = catchAt >= 0 ? blockFrom(body, catchAt) : null;
  if (catchBlock && /addDailyGuess\(/.test(catchBlock.body) && !/if \(verdict === 'yes'\) addDailyGuess\(\{ t: 'ok'/.test(catchBlock.body)) out.push('the catch adds a guess that is not a yes');
  return out;
}

function sectionThree(search, lib) {
  const out = [];
  if (!/import \{[^}]*\bCOLLEGE_GRID_PLAYER_SOURCE\b[^}]*\} from '@\/lib\/collegeGridKey';/.test(search)) out.push('the search box does not take COLLEGE_GRID_PLAYER_SOURCE from @/lib/collegeGridKey');
  /* Round 1105: the names are held in memory, so a search makes no request. */
  const sourceAt = lib.indexOf('export function collegeSearchSource(');
  const src = sourceAt >= 0 ? blockFrom(lib, lib.indexOf(')', sourceAt)) : null;
  if (!src) out.push('the lib has no collegeSearchSource');
  else {
    if (!/\blocal: async \(/.test(src.body)) out.push('collegeSearchSource defines no local rows, so every search would go to the table');
    if (/\bilikeLimit\b/.test(src.body)) out.push('collegeSearchSource carries ilikeLimit, the mark of a source searched in the table');
  }
  if (!/source: COLLEGE_GRID_PLAYER_SOURCE/.test(search)) out.push('the search box does not search COLLEGE_GRID_PLAYER_SOURCE');
  if (!/\bvalidateOnly\b/.test(search)) out.push('the search box lets free text through (validateOnly is gone)');
  if (/nflCareerPlayers/.test(search)) out.push('the search box imports the hand typed nflCareerPlayers list again');
  if (/localNames=/.test(search)) out.push('the search box hands a local names list to the autocomplete');
  return out;
}

const RETIRED = [
  [/conference/i, 'a conference'], [/\b(SEC|Big Ten|Pac-12|ACC|Big 12)\b/, 'a conference name'],
  [/pro bowl/i, 'Pro Bowler'], [/hall of fame/i, 'Hall of Famer'], [/\bMVP\b/i, 'NFL MVP'], [/super bowl/i, 'Won a Super Bowl'],
  [/national champ/i, 'National Champion'], [/all-american/i, 'All-American'], [/outland/i, 'Outland Trophy'],
  [/doak walker/i, 'Doak Walker Award'], [/thorpe/i, 'Jim Thorpe Award'], [/butkus/i, 'Butkus Award'],
  [/undrafted/i, 'Went Undrafted'], [/10\+|ten or more (nfl )?seasons|played 10/i, 'Played 10+ NFL Seasons'],
  [/transferred schools/i, 'Transferred Schools'], [/two sports/i, 'Played Two Sports'],
  [/defensive end/i, 'Defensive End'], [/defensive tackle/i, 'Defensive Tackle'], [/cornerback/i, 'Cornerback'], [/\bsafety\b/i, 'Safety'],
  [/\b2000\b[^.\n]{0,12}\b2026\b/, 'the 2000 to 2026 pool'], [/any name you can spell/i, "'any name you can spell'"],
];

/** The hook's string literals only: its code names fields like entry.undrafted. */
const stringLiterals = code => [...code.matchAll(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g)].map(m => m[0]).join('\n');

/* The prose claims, each with the file whose copy states it. The page's own
   examples array is parsed rather than listed. */
const PROSE_CLAIMS = [
  [DIALOG, 'Deion Sanders', 'Florida State', 'Defensive Back'],
  [DIALOG, 'Jalen Hurts', 'Alabama', 'Quarterback'],
  [DIALOG, 'Jalen Hurts', 'Oklahoma', 'Quarterback'],
  [GUIDE, 'Derrick Henry', 'Alabama', 'Heisman Winner'],
  [GUIDE, 'Chase Young', 'Ohio State', 'First Round Pick'],
  [GUIDE, 'Chase Young', 'Ohio State', 'Defensive Lineman'],
  [GUIDE, 'Chase Young', 'Ohio State', 'Linebacker'],
  [GUIDE, 'Scott Frost', 'Nebraska', 'Quarterback'],
  [GUIDE, 'Scott Frost', 'Nebraska', 'Defensive Back'],
  [GUIDE, 'JaMarcus Russell', 'LSU', 'Quarterback'],
  [GUIDE, 'JaMarcus Russell', 'LSU', '1st Overall Pick'],
  [GUIDE, 'Joe Burrow', 'LSU', 'Quarterback'],
  [GUIDE, 'Joe Burrow', 'Ohio State', 'Quarterback'],
  [GUIDE, 'Jalen Hurts', 'Alabama', 'Quarterback'],
  [GUIDE, 'Jalen Hurts', 'Oklahoma', 'Quarterback'],
];
/* Facts the guide's prose states beside a claim: Henry "won it in 2015", Russell "the first overall pick in 2007". */
const PROSE_FACTS = [
  [GUIDE, 'Derrick Henry', 'won it in 2015', e => e.heismanYear === 2015, e => `heisman_year ${e.heismanYear}`],
  [GUIDE, 'JaMarcus Russell', 'first overall pick in 2007', (e, p) => e.bestPick === 1 && p.draft_best_year === 2007, (e, p) => `best_pick ${e.bestPick} in ${p.draft_best_year}`],
];

let judge = null;
async function loadJudge() {
  const entry = path.join(TMP, 'entry.mjs');
  const bundle = path.join(TMP, 'bundle.mjs');
  const abs = f => path.join(ROOT, f).replaceAll('\\', '/');
  fs.writeFileSync(entry, `
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
export const lib = await import('${abs('src/lib/collegeGrid.ts')}');
export const engine = await import('${abs('src/lib/gridEngine.ts')}');
export const puzzles = await import('${abs('src/data/collegeGridPuzzles.ts')}');
`);
  const r = spawnSync(`"${path.join(ROOT, 'node_modules', '.bin', 'esbuild')}" "${entry}" --bundle --format=esm --platform=node --outfile="${bundle}" --log-level=error`, { shell: true, encoding: 'utf8' });
  if (r.status !== 0) abort(`esbuild could not bundle the College Grid judge:\n${r.stderr || r.stdout}`);
  const { lib, engine, puzzles } = await import(pathToFileURL(bundle).href);
  const raws = readKeyFile(JSON.parse(read('scripts/data/collegeGridPlayers.json')));
  const entries = lib.indexCollegeEntries(raws);
  const byName = new Map(entries.map(e => [engine.normalizeGridName(e.name), e]));
  const proofById = new Map(raws.map(p => [p.id, p.proof]));
  const dealt = new Set(puzzles.collegeGridPuzzles.flatMap(b => [...b.rows, ...b.cols].map(a => a.label)));
  return { lib, engine, entries, byName, proofById, size: entries.length, dealt, boards: puzzles.collegeGridPuzzles.length };
}

function sectionFour(texts) {
  const out = [];
  const places = [['the guide entry', texts.guide], [PAGE, texts.page], [DIALOG, texts.dialog], [`${HOOK} strings`, stringLiterals(texts.hook)]];
  for (const [where, text] of places) {
    for (const [re, label] of RETIRED) {
      const m = text.match(re);
      if (m) out.push(`${where} names a retired label (${label}): "${text.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\s+/g, ' ')}"`);
    }
  }
  /* A column the copy promises has to be one a board deals (1st Overall Pick
     clears the floor at one school, so no board can carry it). */
  const named = [];
  for (const l of judge.lib.CRITERIA_LABELS) {
    for (const [where, text] of places.slice(0, 3)) {
      if (!text.includes(l.label)) continue;
      named.push(l.label);
      if (!judge.dealt.has(l.label)) out.push(`${where} names ${l.label}, which none of the ${judge.boards} boards deals`);
    }
  }
  const examples = texts.page.match(/examples=\{\[([\s\S]*?)\]\}/);
  const claims = [];
  if (!examples) out.push(`${PAGE} has no examples array to check`);
  else {
    for (const m of examples[1].matchAll(/"([^"]+)"|'([^']+)'/g)) {
      const line = m[1] ?? m[2];
      const parsed = line.match(/^(.+?) \+ (.+?) = (.+)$/);
      if (!parsed) { out.push(`${PAGE} example "${line}" is not "School + Criterion = Name, Name"`); continue; }
      for (const name of parsed[3].split(',').map(s => s.trim()).filter(Boolean)) claims.push([PAGE, name, parsed[1].trim(), parsed[2].trim()]);
    }
    if (claims.length < 6) out.push(`${PAGE} examples yield only ${claims.length} claims`);
  }
  const textOf = f => (f === GUIDE ? texts.guide : f === DIALOG ? texts.dialog : texts.page);
  let judged = 0;
  for (const [f, name, row, col] of [...claims, ...PROSE_CLAIMS]) {
    if (!textOf(f).includes(name)) { out.push(`${f} no longer names ${name}; drop or update the claim ${name} x ${row} x ${col} in this harness`); continue; }
    const e = judge.byName.get(judge.engine.normalizeGridName(name));
    if (!e) { out.push(`${f} names ${name}, and the key has no such player`); continue; }
    if (e.name !== name) out.push(`${f} names ${name}, and the key spells him ${e.name}`);
    if (!judge.lib.labelOf(row) || !judge.lib.labelOf(col)) { out.push(`${f}: "${row}" or "${col}" is not a College Grid label`); continue; }
    const v = judge.lib.judgeCollegeCell(e, row, col);
    if (v !== 'yes') out.push(`${f} says ${name} fits ${row} x ${col}, and the key judges ${v}`);
    judged += 1;
  }
  for (const [f, name, phrase, ok, what] of PROSE_FACTS) {
    const text = textOf(f);
    if (!text.includes(name) || !text.includes(phrase)) { out.push(`${f} no longer says ${name} ... "${phrase}"; update this fact`); continue; }
    const e = judge.byName.get(judge.engine.normalizeGridName(name));
    const p = e && judge.proofById.get(e.id);
    if (!e || !ok(e, p)) out.push(`${f} says ${name} ${phrase}, and the key holds ${e ? what(e, p) : 'no such player'}`);
  }
  return { out, judged, parsed: claims.length, named: new Set(named).size };
}

/* Players who saw the pre-611 dialog ("Retry costs a guess", "Players from
   2000 to 2026") hold cg-rules-seen=1, so the rewritten rules need a new flag. */
const OLD_RULES_SEEN_KEY = 'cg-rules-seen';

function sectionSix(page) {
  const out = [];
  const m = page.match(/const RULES_SEEN_KEY = '([^']+)';/);
  if (!m) return ['the page has no RULES_SEEN_KEY constant for its rules dialog'];
  if (m[1] === OLD_RULES_SEEN_KEY) out.push(`the rules dialog is marked seen under '${OLD_RULES_SEEN_KEY}', the flag players set on the pre-611 rules, so returning players never see the new ones`);
  if (page.split(`'${OLD_RULES_SEEN_KEY}'`).length > 1) out.push(`the page still reads or writes '${OLD_RULES_SEEN_KEY}'`);
  const effect = page.match(/useEffect\(\(\) => \{\s*const rulesKey = draft \? '([^']+)' : RULES_SEEN_KEY;\s*if \(!safeLocalStorage\.getItem\(rulesKey\)\) \{\s*setShowRules\(true\);\s*safeSetItem\(rulesKey, '1'\);\s*\}\s*\}, \[draft\]\);/);
  if (!effect) out.push('the rules effect does not open once per mode using the safe storage helpers');
  else if (effect[1] === m[1]) out.push('Classic and Draft Windows share a rules flag');
  return out;
}

/* What each Heisman sentence the toast may print claims about the player, as a
   test over the key. heismanOpen is set by a winner's full folded name OR by a
   lone winner's surname at one of his schools, so only a surname claim is true
   for every open entry. */
const HEISMAN_CLAIMS = [
  [/shares his name/i, 'a winner has his folded name', (e, winners) => winners.some(w => w.nameNorm === e.nameNorm)],
  [/last name/i, 'a winner has his last name', (e, winners) => winners.some(w => w.nameNorm.split(' ').pop() === e.nameNorm.split(' ').pop())],
];

function sectionSeven(hook) {
  const out = [];
  const m = hook.match(/l\.kind === 'heisman'\) \{\s*facts\.push\('([^']+)'\);/);
  if (!m) return ["the hook's Heisman unknown branch no longer pushes one plain sentence; update this check"];
  const claim = HEISMAN_CLAIMS.find(([re]) => re.test(m[1]));
  if (!claim) return [`the Heisman unknown sentence "${m[1]}" makes a claim this check does not know; add it to HEISMAN_CLAIMS`];
  const winners = judge.entries.filter(e => e.heismanYear !== null);
  const open = judge.entries.filter(e => e.heismanOpen);
  const untrue = open.filter(e => !claim[2](e, winners));
  if (untrue.length) out.push(`the toast says "${m[1]}" (${claim[1]}), which is false for ${untrue.length} of ${open.length} players it can show for: ${untrue.slice(0, 5).map(e => `${e.name} [${e.colleges.join('/')}]`).join('; ')}`);
  return { out, sentence: m[1], open: open.length };
}

function sectionFive(hook) {
  const out = [];
  if (!/\{ t: 'ok';[^}]*\bboard: string[^}]*\}/.test(hook)) out.push("the ok action shape does not carry board: string");
  if (!/\{ t: 'x';[^}]*\bboard: string[^}]*\}/.test(hook)) out.push("the x action shape does not carry board: string");
  const calls = [...hook.matchAll(/addDailyGuess\((\{[^}]*\})\)/g)].map(m => m[1]);
  if (calls.length < 2) out.push(`only ${calls.length} addDailyGuess calls found`);
  for (const c of calls) if (!/\bboard\b/.test(c)) out.push(`addDailyGuess(${c}) does not pass the board id`);
  const stale = hook.match(/const staleLog = ([^;]+);/);
  if (!stale || !/\.board !== puzzle\.id/.test(stale[1])) out.push('no restored action is compared with the board id (staleLog)');
  if (!/useEffect\(\(\) => \{\s*if \(staleLog\) reset\(\);\s*\}/.test(hook)) out.push('a stale log is not cleared with reset()');
  if (!/const isLoading = [^;]*\bstaleLog\b/.test(hook)) out.push('a stale log is not held off the screen while it clears');
  if (!/if \([^)]*\bstaleLog\b[^)]*\) return;/.test(hook)) out.push('submitGuess can play on a stale log');
  return out;
}

const CLASSIC_WAITS = 'Classic waits for the player key again';
const DRAFT_BYPASSES = 'Draft Windows can open before the player key is verified';
const LOADING_LINE = 'const isLoading = dailyLoading || staleLog || (draft && !gridData && !dataError);';

function sectionEight(hook) {
  const out = [];
  const m = hook.match(/const isLoading = ([^;]+);/);
  if (!m) return ['the hook has no const isLoading statement'];
  const flags = ['dailyLoading', 'staleLog', 'draft', 'gridData', 'dataError'];
  const knownTokens = /\b(?:dailyLoading|staleLog|draft|gridData|dataError)\b|[\s!&|()]/g;
  if (m[1].replace(knownTokens, '')) return ['isLoading no longer uses only the known readiness flags'];
  const loading = new Function(...flags, `return Boolean(${m[1]});`);
  if (!loading(true, false, false, null, false)) out.push('Classic can open while daily progress is loading');
  if (!loading(false, true, false, null, false)) out.push('Classic can show a stale board while its save is clearing');
  if (loading(false, false, false, null, false)) out.push(CLASSIC_WAITS);
  if (!loading(false, false, true, null, false)) out.push(DRAFT_BYPASSES);
  if (loading(false, false, true, {}, false)) out.push('Draft Windows stays loading after the verified key arrives');
  if (loading(false, false, true, null, true)) out.push('Draft Windows stays loading when it needs to show the key error');
  return out;
}

// ---------------------------------------------------------------------------

judge = await loadJudge();
const report = (n, title, out, extra) => {
  console.log(`\n${n}) ${title}`);
  out.forEach(fail);
  if (extra) console.log(`   ${extra}`);
};

if (!ONLY) {
  report(1, 'Judged in memory: the hook imports the lib, judges locally, and never invokes the validator', sectionOne(source.hook, source.page, source.lib, source.engine), 'hook, page, lib and engine read as code; the key comes through the static door');
  report(2, 'Only a no costs a guess', sectionTwo(source.hook), 'submitGuess read branch by branch');
  report(3, "The key's names: COLLEGE_GRID_PLAYER_SOURCE with validateOnly, no typed list", sectionThree(source.search, source.lib), 'search box and its source read as code; the names are held in memory');
  const four = sectionFour(source);
  report(4, 'The copy only asks what the pool offers', four.out, `${four.parsed} example claims parsed from the page and ${PROSE_CLAIMS.length} prose claims, ${four.judged} judged against the ${judge.size} row key; ${PROSE_FACTS.length} stated facts read; ${four.named} criteria named in the copy, each checked against the labels the ${judge.boards} boards deal`);
  report(5, 'A save from another board is not shown', sectionFive(source.hook), 'action shapes, guesses and the stale log read');
  report(6, 'Returning players see the rewritten rules once', sectionSix(source.page), `both modes have safe, independent flags and ignore '${OLD_RULES_SEEN_KEY}'`);
  const seven = sectionSeven(source.hook);
  report(7, 'The Heisman unknown toast only says what is true', Array.isArray(seven) ? seven : seven.out, Array.isArray(seven) ? '' : `"${seven.sentence}" checked against all ${seven.open} players it can show for`);
  report(8, 'Classic opens immediately and Draft Windows waits for its verified key', sectionEight(source.hook), 'the loading rule exercised for each mode and the Draft fallback');
}

const fired = [];
const grade = (name, out) => {
  if (out.length) { fired.push(name); console.log(`   fired: ${out[0].slice(0, 160)}`); } else fail(`control ${name} changed nothing: section ${CONTROLS[name]} stayed green`);
};
const want = name => !ONLY || ONLY === name;
console.log('\nNegative controls');

if (want('invoke')) {
  console.log('\ninvoke) a functions.invoke of college-grid-validate planted in the hook');
  const hook = mustReplace(source.hook, FINAL_VERDICT,
    `${FINAL_VERDICT}\n      await supabase.functions.invoke('college-grid-validate', { body: { playerName } });`, HOOK);
  grade('invoke', sectionOne(hook, source.page, source.lib, source.engine));
}
if (want('pagedread')) {
  console.log('\npagedread) the staticSource line removed from fetchCollegeGridData, so the engine would page the table');
  const lib = mustReplace(source.lib, '    staticSource: { urls: [urls.search, urls.judge], toRows: decodeCollegeKey },\n', '', LIB);
  grade('pagedread', sectionOne(source.hook, source.page, lib, source.engine));
}
if (want('chargeunknown')) {
  console.log('\nchargeunknown) an addDailyGuess x planted in the unknown branch');
  const hook = mustReplace(source.hook, "if (verdict === 'unknown') {", "if (verdict === 'unknown') {\n        addDailyGuess({ t: 'x', board: puzzle.id });", HOOK);
  grade('chargeunknown', sectionTwo(hook));
}
for (const [name, anchor, expected] of [
  ['notfound', "toast.error('Pick a player from the suggestions.');\n        return;", 'a name the key does not carry no longer returns before judging'],
  ['duplicate', 'toast.error(`${player.name} is already on your board.`);\n        return;', 'a player already on the board no longer returns before judging'],
]) {
  if (!want(name)) continue;
  console.log(`\n${name}) the no-charge early return removed`);
  const hook = mustReplace(source.hook, anchor, anchor.replace('\n        return;', ''), HOOK);
  const out = sectionTwo(hook);
  if (out.length !== 1 || out[0] !== expected) abort(`control ${name} did not fail only its intended early-return assertion`);
  grade(name, out);
}
if (want('acceptmissing')) {
  console.log('\nacceptmissing) an addDailyGuess of an ok action planted in the missing key branch');
  const hook = mustReplace(source.hook, 'toast(KEY_UNVERIFIED);', "addDailyGuess({ t: 'ok', cellIndex: capturedCell, playerName, rarity: 50, board });\n          toast(KEY_UNVERIFIED);", HOOK);
  const out = sectionTwo(hook);
  if (!out.includes(KEY_BRANCH_CHARGES)) abort('control acceptmissing did not trip the missing key branch assertion itself');
  grade('acceptmissing', out);
}
if (want('typedlist')) {
  console.log('\ntypedlist) the nflCareerPlayers import planted in the search box');
  const search = mustReplace(source.search, "import { COLLEGE_GRID_PLAYER_SOURCE, warmCollegeSearch } from '@/lib/collegeGridKey';",
    "import { COLLEGE_GRID_PLAYER_SOURCE, warmCollegeSearch } from '@/lib/collegeGridKey';\nimport { nflCareerPlayers } from '@/data/nflCareerPlayers';", SEARCH);
  grade('typedlist', sectionThree(search, source.lib));
}
if (want('remotesearch')) {
  console.log('\nremotesearch) the old remote source planted back in collegeSearchSource');
  const lib = mustReplace(source.lib, "    table: '(memory)',\n    nameColumn: 'display_name',\n    prominenceColumn: 'rank',\n    local: async (",
    "    table: 'college_grid_players',\n    nameColumn: 'display_name',\n    prominenceColumn: 'seasons',\n    ilikeLimit: 200,\n    prominenceLimit: 1000,\n    unused: async (", LIB);
  grade('remotesearch', sectionThree(source.search, lib));
}
if (want('copy')) {
  console.log('\ncopy) "SEC Conference" planted into the guide intro');
  const guide = mustReplace(source.guide, '    intro: [\n', '    intro: [\n      "Rows can be the SEC Conference.",\n', `${GUIDE} '/college-grid' entry`);
  grade('copy', sectionFour({ ...source, guide }).out);
}
if (want('undealt')) {
  const label = judge.lib.CRITERIA_LABELS.map(l => l.label).find(l => !judge.dealt.has(l));
  if (!label) abort('control undealt cannot run: every criterion is dealt on some board, so there is no undealt label to plant');
  console.log(`\nundealt) "${label}", which no board deals, planted into the guide intro`);
  const guide = mustReplace(source.guide, '    intro: [\n', `    intro: [\n      "Columns include ${label}.",\n`, `${GUIDE} '/college-grid' entry`);
  const hits = texts => sectionFour(texts).out.filter(m => m.startsWith(`the guide entry names ${label}, which none`));
  const before = hits(source).length;
  const after = hits({ ...source, guide });
  grade('undealt', after.length > before ? after : []);
}
if (want('oldseenkey')) {
  console.log(`\noldseenkey) the rules flag set back to '${OLD_RULES_SEEN_KEY}'`);
  const page = mustReplace(source.page, "const RULES_SEEN_KEY = 'cg-rules-seen-611';", `const RULES_SEEN_KEY = '${OLD_RULES_SEEN_KEY}';`, PAGE);
  grade('oldseenkey', sectionSix(page));
}
if (want('heismanname')) {
  console.log('\nheismanname) the Heisman unknown sentence set back to "A Heisman winner shares his name."');
  const m = source.hook.match(/l\.kind === 'heisman'\) \{\s*facts\.push\('([^']+)'\);/);
  if (!m) abort('control heismanname cannot run: no Heisman sentence in the hook');
  const hook = mustReplace(source.hook, `facts.push('${m[1]}');`, "facts.push('A Heisman winner shares his name.');", HOOK);
  const r = sectionSeven(hook);
  grade('heismanname', Array.isArray(r) ? r : r.out);
}
if (want('noboardid')) {
  console.log('\nnoboardid) the board id comparison removed from the hook');
  const hook = mustReplace(source.hook, 'dailyActions.some((a) => a.board !== puzzle.id)', 'false', HOOK);
  grade('noboardid', sectionFive(hook));
}
for (const [name, replacement, expected] of [
  ['gateboard', LOADING_LINE.replace(' || (draft', ' || (!draft && !gridData) || (draft'), CLASSIC_WAITS],
  ['unverifieddraft', 'const isLoading = dailyLoading || staleLog;', DRAFT_BYPASSES],
]) {
  if (!want(name)) continue;
  console.log(`\n${name}) ${expected}`);
  const hook = mustReplace(source.hook, LOADING_LINE, replacement, HOOK);
  const out = sectionEight(hook);
  if (out.length !== 1 || out[0] !== expected) abort(`control ${name} did not fail only its intended mode's key assertion`);
  grade(name, out);
}

console.log('');
if (ONLY) {
  if (failures > 0) abort(`control "${ONLY}": did NOT fire in section ${CONTROLS[ONLY]}, the check is dead`);
  console.log(`control "${ONLY}": fired in section ${CONTROLS[ONLY]} as expected, the check works`);
  process.exit(0);
}
if (failures > 0) {
  console.error(`simCollegeGridPage: red, ${failures} failure${failures === 1 ? '' : 's'} above.`);
  process.exit(1);
}
console.log(`simCollegeGridPage: green. The page judges in memory, offers the key's names, drops another board's save, opens Classic immediately and requires the key for Draft Windows. All ${fired.length} of ${Object.keys(CONTROLS).length} controls fired.`);
