/* Quota honesty harness: the game reports a spent AI allowance without hiding record-backed guesses.

   Round 407, Round 379's third option. The soccer and college grids validate
   through a free tier AI. Round 378 measured the daily quota running out
   after a few dozen new guesses, after which every guess came back
   "Couldn't verify, please try again", which is true for a blip and false
   for the rest of the day, and a player kept clicking into a wall. Now a
   refusal says which it was: the validator returns exhausted: true when the
   AI answered 429 twice, and the hook shows one honest message, remembers
   it for the session. Soccer Grid keeps the search box because its records
   and cache can still judge answers before the AI fallback is reached.

   WHAT THIS HOLDS, all as code with comments stripped:
     1. THE VALIDATORS SAY WHICH. supabase/functions/soccer-grid-validate and
        college-grid-validate carry an unverified(exhausted) helper whose
        refusal names the allowance, retry a 429 once, and return
        unverified(true) on a second 429 before the generic refusal.
     2. THE HOOKS LISTEN. useSoccerGrid.ts (and useCollegeGrid.ts until
        Round 611 moved College Grid off the validator) read
        data.exhausted, set checkingDown, and show the allowance message
        rather than the retry one; the guess is never counted either way.
     3. THE PAGES SHOW THE NOTICE. SoccerGrid.tsx keeps search available below
        the notice. The mounted soccerGridSearchDiscovery test proves the retry.
     4. THE NFL GRID IS NOT IN THIS. useFootballGrid.ts invokes no edge
        function at all (Round 406), so it needs none of the above.
     5. BUILD YOUR XI BLOCKS THE ONE PICK AND KEEPS THE BOX (Round 1138).
        The previous Soccer Grid shape was to remember the allowance and
        take the search box away. In Build Your XI that was wrong
        twice over. One "allowance used up" answer took the box away for the
        rest of the session, when a club pick from the list needs no
        validator at all and the allowance can come back (it is a day's
        allowance; a per minute limit never reaches this branch, the function
        answers that one as a plain retry), and the line said "Your lineup is saved" when
        this game saves nothing. So useLineupBuilder.ts left section 2. What
        this section holds on the hook: it asks through askValidator (the one
        reader that fails closed, src/lib/validatorClient.ts), it still names
        the allowance, it never sets checkingDown, it never says the lineup
        is saved, and it still returns checkingDown (as a constant false)
        for older consumers. The current page shows the error and exposes
        verified squad players while the search stays live.
        This file only fences the source. The behaviour (an
        allowance answer, a failed status, a body that is not a verdict, a
        timeout and a network error each leave one pick uncounted, with the
        slot open and the box wanted) is proved by
        scripts/simLineupValidatorClient.mjs.

   NEGATIVE CONTROLS (house rule: prove each check can fail):
     SIM_QUOTA_CONTROL=blind    removes the second 429 branch from the soccer
                                validator in memory; section 1 must go red.
     SIM_QUOTA_CONTROL=lenient  removes the name guard from the soccer
                                validator in memory; section 1 must go red.
     SIM_QUOTA_CONTROL=mute     removes the exhausted branch from the soccer
                                hook in memory; section 2 must go red.
     SIM_QUOTA_CONTROL=gridwall hides Soccer Grid search after exhaustion;
                                section 3 must go red.
     SIM_QUOTA_CONTROL=pickwall disables search after a Build Your XI error.
     SIM_QUOTA_CONTROL=wall     plants setCheckingDown(true) on the Build
                                Your XI hook's unverified branch in memory
                                (the wall coming back); section 5 must go red.

   Run: node scripts/simQuotaHonesty.mjs
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTROL = process.env.SIM_QUOTA_CONTROL || '';
const failures = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
let section = 1;
const fail = m => { failures[section] += 1; console.error('  FAIL: ' + m); };
const abort = m => { console.error(m); process.exit(1); };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').split('\r\n').join('\n');
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

/* Round 413: validate-player joins them. Build Your XI and the NBA lineup
   builder ran on the same free allowance and said "try again in a second"
   for a whole day after it was spent; the edge log read 429 the moment a
   refusal was logged. It carries no name agreement guard on purpose: its
   prompt resolves nicknames (CR7 to Cristiano Ronaldo), which the guard
   would reject, so nameGuard is false and this list says why. */
const VALIDATORS = [
  { file: 'supabase/functions/soccer-grid-validate/index.ts', nameGuard: true },
  { file: 'supabase/functions/college-grid-validate/index.ts', nameGuard: true },
  { file: 'supabase/functions/validate-player/index.ts', nameGuard: false },
];
/* Round 611: useCollegeGrid.ts and CollegeGrid.tsx left these two lists. College
   Grid judges in the browser against its answer key and calls no validator,
   so it has no allowance to run out of (scripts/simCollegeGridPage.mjs fences
   that). Its validator stays in VALIDATORS while v16 is deployed as the
   rollback. */
/* Round 1138: useLineupBuilder.ts left HOOKS for section 5 (see the header). */
const HOOKS = ['src/hooks/useSoccerGrid.ts'];
const PAGES = ['src/pages/SoccerGrid.tsx', 'src/pages/LineupBuilder.tsx'];
const LINEUP_HOOK = 'src/hooks/useLineupBuilder.ts';

section = 1;
console.log('1) The validators say which: exhausted on a second 429, a blip otherwise');
for (const v of VALIDATORS) {
  const f = v.file;
  let code = stripComments(read(f));
  if (CONTROL === 'blind' && f.includes('soccer')) {
    const cut = code.replace(/looksDaily/g, 'neverDaily');
    if (cut === code) abort('control cannot run: the soccer validator does not read the 429 body');
    code = cut;
    console.log('   NEGATIVE CONTROL ON: the soccer validator no longer reads the 429 body, in memory');
  }
  if (CONTROL === 'lenient' && f.includes('soccer')) {
    const cut = code.replace('result.valid && !sameName', 'false');
    if (cut === code) abort('control cannot run: the soccer validator has no name guard to remove');
    code = cut;
    console.log('   NEGATIVE CONTROL ON: the name guard removed from the soccer validator, in memory');
  }
  if (!/const unverified = \(exhausted = false\) =>/.test(code)) fail(`${f}: the refusal helper does not take an exhausted flag`);
  if (!/exhausted,/.test(code) || !/allowance for today/.test(code)) fail(`${f}: the refusal does not carry exhausted or name the allowance`);
  if (!/if \(resp\.status === 429\) \{/.test(code)) fail(`${f}: a 429 is not retried once`);
  /* ROUND 501 REPLACES A CHECK THAT HAD GONE STALE AND WAS ENFORCING A BUG.
     It used to demand the literal one-liner `if (resp.status === 429) return
     unverified(true);`, which ASSUMES a second 429 means the day is gone. Round
     485 proved that assumption wrong from the edge logs: the free tier limits
     per MINUTE and per DAY and both answer 429, the refusals arrived two
     seconds apart (a per-minute window), and a player who hit one was told to
     come back TOMORROW and lost the search box. validate-player was corrected
     to read the body; this check then FAILED THE CORRECTED FILE and passed the
     two that still guessed. A check that fails the fix and passes the bug is
     worse than no check at all.
     What it asks now is the intent: an exhausted DAY still returns
     unverified(true), the day is DECIDED FROM THE RESPONSE BODY rather than
     assumed, and it all comes before the generic refusal. */
  const blind = /if \(resp\.status === 429\)\s*return unverified\(true\);/.test(code);
  if (blind) fail(`${f}: a second 429 is assumed to be the day's allowance without reading the body, so a per-minute limit tells the player to come back tomorrow (Round 485 measured this happening)`);
  if (!/looksDaily/.test(code)) fail(`${f}: nothing reads the 429 body to tell a per-minute limit from a spent day`);
  if (!/return unverified\(true\);/.test(code)) fail(`${f}: a spent day never returns unverified(true)`);
  if (!/return unverified\(day\);/.test(code)) fail(`${f}: after the retry the refusal does not carry what the body actually said`);
  const secondAt = code.indexOf('looksDaily');
  const genericAt = code.indexOf('if (!resp.ok)');
  if (secondAt >= 0 && genericAt >= 0 && secondAt > genericAt) fail(`${f}: the generic refusal comes before the exhausted one, so exhausted can never fire`);
  /* Round 407, the two findings the logs handed back once refusals were
     logged: the model's own reasoning tokens ate a 150 token cap before
     the verdict (every AI judged guess refused as a blip), and a lenient
     prompt mapped a nonsense name onto a real player (a verdict handed to
     a stranger). The cap must leave room, and a verdict must share a name
     token with the guess. */
  const cap = code.match(/max_tokens: (\d+)/);
  if (!cap || Number(cap[1]) < 600) fail(`${f}: max_tokens is ${cap ? cap[1] : 'missing'}, below the 600 the model's reasoning needs before its verdict`);
  if (v.nameGuard && !/const sameName = nameTokens\.length === 0 \|\| nameTokens\.some\(\(t\) => guessTokens\.includes\(t\)\);/.test(code)) fail(`${f}: no name agreement guard on the AI verdict`);
  if (v.nameGuard && !/result\.valid && !sameName/.test(code)) fail(`${f}: a valid verdict is not gated on the name agreeing with the guess`);
}
console.log(`   ${VALIDATORS.length} validators read`);

section = 2;
console.log('2) The hooks listen: data.exhausted sets checkingDown and shows the allowance message');
for (const f of HOOKS) {
  let code = stripComments(read(f));
  if (CONTROL === 'mute' && f.includes('Soccer')) {
    const cut = code.replace(/if \(outcome === 'exhausted'\) \{[\s\S]*?\} else /, '');
    if (cut === code) abort('control cannot run: the soccer hook has no exhausted branch to remove');
    code = cut;
    console.log('   NEGATIVE CONTROL ON: the exhausted branch removed from the soccer hook, in memory');
  }
  if (!/const \[checkingDown, setCheckingDown\] = useState\(false\)/.test(code)) fail(`${f}: no checkingDown state`);
  const verdict = stripComments(read('src/lib/gridAnswer.ts'));
  if (!verdict.includes("if (reply.exhausted) return 'exhausted';") ||
      !code.includes('const outcome = soccerVerdict(data, rowAttr.label, colAttr.label)') ||
      !/if \(outcome === 'exhausted'\) \{\s*setCheckingDown\(true\)/.test(code)) fail(`${f}: the exhausted flag does not reach the notice`);
  if (!/setCheckingDown\(true\)/.test(code)) fail(`${f}: checkingDown is never set`);
  if (!/allowance for today/.test(code)) fail(`${f}: the allowance message is missing`);
  if (/toast\.error\("Couldn't verify that answer, please try again\."\)[\s\S]{0,80}$/.test(code)) fail(`${f}: the blip message is the only one left`);
  if (!/checkingDown,/.test(code.slice(code.lastIndexOf('return {')))) fail(`${f}: checkingDown is not returned to the page`);
}
console.log(`   ${HOOKS.length} hooks read`);

section = 3;
console.log('3) Soccer Grid shows an allowance notice and keeps the search box');
for (const f of PAGES) {
  let code = stripComments(read(f));
  if (f.includes('SoccerGrid')) {
    if (CONTROL === 'gridwall') {
      const blocked = code.replace(/<SoccerGridSearch\b[^>]*\/>/, search => '{!checkingDown && ' + search + '}');
      if (blocked === code) abort('control cannot run: Soccer Grid search anchor is missing');
      code = blocked;
      console.log('   NEGATIVE CONTROL ON: Soccer Grid search hidden after a spent allowance, in memory');
    }
    if (!/\{checkingDown && \([\s\S]*?\)\}\s*<SoccerGridSearch\b/.test(code)) fail(`${f}: search must stay available below the allowance notice`);
    if (!/allowance for today/.test(code)) fail(`${f}: the page carries no allowance notice`);
  } else {
    if (CONTROL === 'pickwall') code = code.replace('const searchDisabled = ', 'const searchDisabled = checkUnavailable || ');
    if (!code.includes('const searchDisabled = isValidating || selectedPositionIndex === null || !currentTeam || isSpinning;') ||
        !/<PlayerAutocomplete\b[\s\S]*?disabled=\{searchDisabled\}/.test(code) || /checkingDown/.test(code))
      fail(`${f}: a failed check must not disable the search box`);
    if (!code.includes('showSquad || checkUnavailable') || !code.includes('<span>{validationError}</span>'))
      fail(`${f}: show the hook's allowance message and offer verified squad records`);
  }
}
console.log(`   ${PAGES.length} pages read`);

section = 4;
console.log('4) The NFL grid is not in this: no edge function call at all');
{
  const code = stripComments(read('src/hooks/useFootballGrid.ts'));
  if (/functions\.invoke\(/.test(code)) fail('useFootballGrid invokes an edge function again');
  console.log('   useFootballGrid read');
}

section = 5;
console.log('5) Build Your XI: an allowance answer blocks only that pick');
{
  let code = stripComments(read(LINEUP_HOOK));
  if (CONTROL === 'wall') {
    const anchor = "setValidationError(unverifiedLine(answer));";
    if (code.split(anchor).length - 1 !== 1) abort('control cannot run: the Build Your XI hook has no unverified branch to plant the wall on');
    code = code.replace(anchor, "setCheckingDown(true); " + anchor);
    console.log('   NEGATIVE CONTROL ON: setCheckingDown(true) planted on the unverified branch of the Build Your XI hook, in memory');
  }
  if (!/\baskValidator\(/.test(code)) fail(`${LINEUP_HOOK}: the validator is not asked through askValidator, the one reader that fails closed`);
  if (!/allowance for today/.test(code)) fail(`${LINEUP_HOOK}: the allowance line is missing`);
  if (!/setCheckUnavailable\(true\);\s*setValidationError\(unverifiedLine\(answer\)\)/.test(code))
    fail(`${LINEUP_HOOK}: the notice and squad fallback must both follow an unavailable check`);
  if (/setCheckingDown\(/.test(code)) fail(`${LINEUP_HOOK}: checkingDown is set again, so one allowance answer takes the search box away for the session`);
  if (/lineup is saved/i.test(code)) fail(`${LINEUP_HOOK}: the hook says the lineup is saved, and this game saves nothing`);
  if (!/\bcheckingDown: false,/.test(code.slice(code.lastIndexOf('return {')))) fail(`${LINEUP_HOOK}: checkingDown is not returned as a constant false, and the page still reads it`);
  console.log('   useLineupBuilder read');
}

const own = { blind: 1, lenient: 1, mute: 2, gridwall: 3, pickwall: 3, wall: 5 }[CONTROL];
const total = failures[1] + failures[2] + failures[3] + failures[4] + failures[5];
if (CONTROL) {
  if (!own) abort(`unknown control "${CONTROL}" (blind, lenient, mute, gridwall, pickwall, wall)`);
  if (failures[own] > 0 && failures[own] === total) { console.log(`\ncontrol "${CONTROL}": ${failures[own]} failure(s) fired in section ${own} as expected, the check works`); process.exit(0); }
  abort(`\ncontrol "${CONTROL}": changed NOTHING in section ${own}, the check is dead`);
}
if (total > 0) { console.error(`\nsimQuotaHonesty: ${total} failure(s)`); process.exit(1); }
console.log('\nsimQuotaHonesty: green. Soccer Grid and Build Your XI keep search available when the AI allowance is gone.');
