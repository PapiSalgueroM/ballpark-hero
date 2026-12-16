/**
 * Round 1142: a storage write must not be able to take a page down.
 *
 * WHY THIS EXISTS. With storage full (every write throws, reads work) the
 * browser harness scripts/playStorageBlocked.mjs measured /footle and
 * /build-your-xi falling to "This page broke". Each one sets a "rules seen"
 * flag in a mount effect with a bare localStorage.setItem, the write threw,
 * and React took the route down. A read of src found the same shape 29 times
 * in 24 files (fifteen more pages that died as they mounted, the World Cup
 * predictor's four save effects, two daily games whose first answer threw
 * before the vote was sent). All 29 now call safeSetItem from
 * src/lib/safeStorage.ts.
 *
 * The browser harness walks 28 routes. The site has more than 120, and a
 * check written for the known offenders cannot find the next one, so this
 * reads every source file instead.
 *
 * WHAT IT HOLDS, on the TypeScript syntax tree (code, never comments or
 * strings):
 *   1. Every call of .setItem(...) in src outside the tests sits inside the
 *      try block of its own function, calls an unshadowed safeStorage import,
 *      or is on the short ALLOWED list with
 *      the reason it is safe and a check that the reason is still true.
 *      A try around the place a function is DEFINED does not count: it has
 *      to be between the call and the function it runs in.
 *   2. src/main.tsx imports ./lib/safeStorage before anything else. The seam
 *      stands in for blocked storage on window, and it can only do that for
 *      modules that load after it.
 *   3. src/integrations/supabase/client.ts hands the seam to the auth client
 *      and never names localStorage itself. That one line is what killed the
 *      whole site under blocked storage.
 *   4. src/lib/safeStorage.ts only READS as it loads. Its first cut probed
 *      with a write and a remove on both stores at module scope, so every
 *      import of the Supabase client wrote to storage, and three committed
 *      browser checks that pin the auth client's own probe as the only such
 *      write went red (scripts/playInboxCard.mjs and the two Club Manager
 *      walks under scripts/qa). The write probe is a function the notice
 *      calls on a game page now, and nothing module scope reaches may write.
 *
 *   5. (Round 1144) A browser that stores normally is written to by the seam
 *      at most once a visit. The seam has two functions that write a probe:
 *      probeStorageWrites, whose write must sit under its own once flag, and
 *      recheckStorageWrites (which takes "full" back when the browser takes
 *      writes again), whose write must sit under "the seam already says
 *      full". No other function in the seam may name the probe key in a
 *      write. Without the second guard every press on a game page would
 *      write to everybody's storage and fire a storage event in every other
 *      tab, which is what section 4 and the three browser checks exist to
 *      stop.
 *
 *   6. (Round 1144 review) "Full" is taken back in exactly one place, the
 *      recheck, and the recheck returns first while a game holds a refused
 *      save. The first cut took it back on any write the browser took, and
 *      a full store still takes a write that needs no room (a page saving
 *      what it loaded), so in a real Chromium the line left while every
 *      save was still refused. src/test/safeStorageQuota.test.ts and the
 *      quota journeys of scripts/playUsCareerSaveSeam.mjs hold the
 *      behaviour; this holds the shape.
 *
 * MEASURED on this tree (Round 1144): 124 .setItem calls in 90 files, 122
 * inside a try that has a catch, of their own function, 2 allowed (see
 * ALLOWED), 0 offenders, 0 of them in a try with only a finally; and in the
 * seam 13 write, remove or clear calls, none reachable as it loads, 4 of
 * them on the probe key, 2 in each of the two functions that may. The header
 * is refreshed by hand; the summary line prints the live numbers. Each
 * control turns one section red, except nocatch (1 and 7: an unsafe writer
 * also loses its listed refusal catch) and probe, which turns two (4 and 5: a
 * probe written in resolve runs as the seam loads AND is a probe outside the
 * two functions that may write one).
 *
 * NEGATIVE CONTROLS, each one changes a file IN MEMORY only, asserts the text
 * it is about to change is really there, and must turn the harness red:
 *   SIM_STORAGE_WRITES_CONTROL=unguard  puts the bare write back in Footle.
 *   SIM_STORAGE_WRITES_CONTROL=order    moves the seam off the first import.
 *   SIM_STORAGE_WRITES_CONTROL=client   puts `storage: localStorage` back.
 *   SIM_STORAGE_WRITES_CONTROL=caller   takes the try off one writeIndex call,
 *                                        so the ALLOWED reason stops being true.
 *   SIM_STORAGE_WRITES_CONTROL=nocatch  turns the storage seam's try and catch
 *                                        into a try and finally, which still throws.
 *   SIM_STORAGE_WRITES_CONTROL=rawconsent changes a safe consent write to a
 *                                        bare native write.
 *   SIM_STORAGE_WRITES_CONTROL=shadowseam shadows the safe import with native
 *                                        storage inside the consent writer.
 *   SIM_STORAGE_WRITES_CONTROL=seamraw  rebinds the seam export to native
 *                                        storage, so safe imports cannot qualify.
 *   SIM_STORAGE_WRITES_CONTROL=sessionseamraw rebinds the session seam export
 *                                        to native session storage.
 *   SIM_STORAGE_WRITES_CONTROL=probe    puts the write probe back in resolve,
 *                                        which runs as the seam loads.
 *   SIM_STORAGE_WRITES_CONTROL=recheck  (Round 1144) takes "the seam already
 *                                        says full" off the recheck, so it
 *                                        would write in every browser.
 *   SIM_STORAGE_WRITES_CONTROL=once     (Round 1144) takes the once flag off
 *                                        the first probe.
 *   SIM_STORAGE_WRITES_CONTROL=unlearn  (Round 1144 review) a safeSetItem the
 *                                        browser takes takes "full" back again.
 *   SIM_STORAGE_WRITES_CONTROL=held     (Round 1144 review) takes the held
 *                                        save's guard off the recheck.
 *
 *   7. (Round 1210) A save a game REMEMBERS was refused is named to the seam,
 *      or is listed with the reason it need not be. The seam lets a game name
 *      a save the browser refused (holdPendingSave), and everything that
 *      reloads the page on the app's own account asks it first, so a new
 *      build's reload cannot throw away progress that only the open page
 *      holds. One game did that (the US career board). Others keep a refused
 *      save in the page and say so on screen without telling the seam.
 *      The sites are taken from the WRITE, never from what a state is called
 *      (a check written for a known offender cannot find the next one; the
 *      first cut looked for names with "save" and "fail" in them and could
 *      not see "storageNotice" on a line that reads "this browser could not
 *      save it"). Three detectors, in union, each giving keys a file:
 *        state:<name>   a guarded storage write whose catch calls a state
 *                       setter (the state the setter sets), or a useState
 *                       pair whose name says a save failed;
 *        write:<owner>  a guarded storage write whose catch does anything
 *                       else at all (answers false, sets a flag or a ref,
 *                       returns a word), by the function it runs in. A
 *                       function's second such write is write:<owner>#2, a
 *                       key of its own, so a new refusal in a function that
 *                       is already listed has to be answered for too;
 *        keeps:<callee> one hop on: a call that keeps the answer of a
 *                       function whose catch answers false (and of
 *                       safeSetItem, which answers the same question).
 *      A write whose catch is empty remembers nothing and is not a site.
 *      Every key is covered by exactly one entry of three lists, each entry
 *      with a reason a reader can check:
 *        NAMED         the save is named to the seam. Judged at the hold, one
 *                      key at a time: the function that calls
 *                      holdPendingSave (the innermost one, an effect's own
 *                      callback) must read the state or a const made from
 *                      it, in its body or in its hook's dependency list; for
 *                      an entry with no state, the save function by name.
 *                      The enclosing component or hook does not count (it
 *                      declares every state, so it "reads" them all), so one
 *                      hold cannot pass for three refused saves. What this
 *                      cannot see is whether the hold's condition is the
 *                      right way round: src/test/usSeasonCentreEntry.test.tsx
 *                      holds that for the US board.
 *        NOTHING_HELD  the game refused the action, or the write is not game
 *                      progress, so a reload loses nothing: the line that
 *                      shows it is in the entry.
 *        OWED          unsaved progress lives in the open page and the seam
 *                      is not told: the owner and the day it was listed.
 *      A key on no list fails, so the next game that learns to remember a
 *      refused save cannot ship without an answer. OWED is a ratchet like
 *      RAW_RANDOM_BASELINE: the summary prints "owed: N" on every run, and an
 *      entry whose file now names that save fails as stale, with the entry
 *      to delete spelled out. An entry that keeps two saves and has one of
 *      them named is PARTLY stale: the message says which key moves to NAMED
 *      and which stays owed, never "move the entry". An entry whose key the
 *      scan no longer finds is stale the same way.
 *      MEASURED (Round 1210, origin/main 074a9054 plus this round): 122
 *      guarded writes, 85 with an empty catch, 37 that do something; the
 *      union is in the summary line. Fewer keys than SITE_FLOOR means the
 *      scanner is broken, not that the games stopped remembering.
 *   SIM_STORAGE_WRITES_CONTROL=unnamed  (Round 1210) removes the US career
 *                                        board's retry and both in-flight
 *                                        holds: section 7 must find no hold
 *                                        for its NAMED entry.
 *   SIM_STORAGE_WRITES_CONTROL=newsite  (Round 1210) plants a guarded write
 *                                        whose catch calls a setter in a file
 *                                        that has no storage write: section 7
 *                                        must name it as on no list.
 *   SIM_STORAGE_WRITES_CONTROL=stale    (Round 1210) plants a holdPendingSave
 *                                        that reads the state of the first
 *                                        OWED entry: section 7 must call that
 *                                        entry stale.
 *   The six below came out of the review of Round 1210 (2026-10-10), which
 *   moved a hold into a function that reads nothing and stayed green:
 *   SIM_STORAGE_WRITES_CONTROL=deadhold moves the US board's retry hold into
 *                                        a nested function of the same effect
 *                                        that reads nothing. The in-flight
 *                                        holds still exist. Section 7 must
 *                                        say NAMED names nothing.
 *   SIM_STORAGE_WRITES_CONTROL=partial  plants a hook that keeps two refused
 *                                        saves and holds one, with one OWED
 *                                        entry for both: section 7 must call
 *                                        it PARTLY stale, the first key
 *                                        named and the second still owed.
 *   SIM_STORAGE_WRITES_CONTROL=second   plants a function with two guarded
 *                                        writes and an entry for the first:
 *                                        the second, write:<owner>#2, must
 *                                        be named as on no list.
 *   SIM_STORAGE_WRITES_CONTROL=twolists puts the first NAMED key on OWED as
 *                                        well: "on two lists".
 *   SIM_STORAGE_WRITES_CONTROL=gone     lists a key no write gives: the
 *                                        entry must be called stale.
 *   SIM_STORAGE_WRITES_CONTROL=floor    narrows the scan to one known file: the
 *                                        floor must refuse the count.
 *      Each of the nine prints FIRED or DID NOT FIRE on the last line, since
 *      a control that aborts exits red just like one that fires (exit 1 is a
 *      control that fired, 2 a refusal to run, 3 one that did not fire).
 *      Shown once on 2026-10-10 with the old judgement put back in a copy:
 *      the climb through every enclosing function leaves deadhold and
 *      partial at DID NOT FIRE, "any state of the entry" leaves partial
 *      there, and one key a function leaves second there.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const CONTROL = process.env.SIM_STORAGE_WRITES_CONTROL ?? '';
const rel = f => path.relative(ROOT, f).replace(/\\/g, '/');

let failures = 0;
const ok = msg => console.log('   ok    ' + msg);
const fail = msg => { failures += 1; console.log('   FAIL  ' + msg); };

/** Files the control rewrites, in memory only. */
const overrides = new Map();
function control(file, from, to, unique = false) {
  const full = path.join(ROOT, file);
  const text = overrides.get(full) ?? fs.readFileSync(full, 'utf8');
  if (!text.includes(from) || (unique && text.split(from).length !== 2)) {
    console.error(`REFUSING TO RUN: control ${CONTROL} wants to change "${from}" in ${file} and it is not there.`);
    process.exit(2);
  }
  overrides.set(full, text.replace(from, to));
  console.log(`   control ${CONTROL}: ${file} changed in memory ("${from.slice(0, 50)}" is now "${to.slice(0, 50)}")`);
}
if (CONTROL === 'unguard') control('src/pages/Footle.tsx', "safeSetItem('footle-rules-seen', '1')", "localStorage.setItem('footle-rules-seen', '1')");
else if (CONTROL === 'order') control('src/main.tsx', 'import "./lib/safeStorage";', 'import "./lib/translateGuard";');
else if (CONTROL === 'client') control('src/integrations/supabase/client.ts', 'storage: safeLocalStorage,', 'storage: localStorage,');
else if (CONTROL === 'caller') control('src/lib/clubManagerSlots.ts', 'try { writeIndex(from); } catch {', '{ writeIndex(from); } {');
else if (CONTROL === 'nocatch') control('src/lib/safeStorage.ts', 'try { below.setItem(k, v); kept.delete(k); return; } catch { onRefused?.(roomNeeded(below, k, v)); }', 'try { below.setItem(k, v); kept.delete(k); return; } finally { onRefused?.(roomNeeded(below, k, v)); }', true);
else if (CONTROL === 'rawconsent') control('src/lib/consentPreferences.ts', 'safeLocalStorage.setItem(CONSENT_KEY, JSON.stringify(next));', 'window.localStorage.setItem(CONSENT_KEY, JSON.stringify(next));', true);
else if (CONTROL === 'shadowseam') control('src/lib/consentPreferences.ts', 'function writeConsentPreferences(purposes: ConsentPurposes): ConsentPreferences {', 'function writeConsentPreferences(purposes: ConsentPurposes, safeLocalStorage = window.localStorage): ConsentPreferences {', true);
else if (CONTROL === 'seamraw') control('src/lib/safeStorage.ts', 'export const safeLocalStorage: Storage = local.storage;', 'export const safeLocalStorage: Storage = window.localStorage;', true);
else if (CONTROL === 'sessionseamraw') control('src/lib/safeStorage.ts', 'export const safeSessionStorage: Storage = session.storage;', 'export const safeSessionStorage: Storage = window.sessionStorage;', true);
else if (CONTROL === 'probe') control('src/lib/safeStorage.ts', 'real.getItem(PROBE_KEY);', "real.setItem(PROBE_KEY, '1'); real.removeItem(PROBE_KEY);");
else if (CONTROL === 'recheck') control('src/lib/safeStorage.ts', 'if (refusedWrite && !raw && local.real) {', 'if (!raw && local.real) {');
else if (CONTROL === 'once') control('src/lib/safeStorage.ts', 'if (!probedWrites && !raw && local.real) {', 'if (!raw && local.real) {');
else if (CONTROL === 'unlearn') control('src/lib/safeStorage.ts', 'localStorage.setItem(key, value);', 'localStorage.setItem(key, value); setRefusedWrite(false);');
else if (CONTROL === 'held') control('src/lib/safeStorage.ts', 'if (pendingSaves.size > 0) return getStorageTrouble();', '');
else if (CONTROL === 'unnamed' || CONTROL === 'deadhold') {
  const file = 'src/components/us-career/UsCareerBoard.tsx';
  control(file, 'return holdPendingSave(() => { retrySave(); return pendingSave.current === null; });',
    CONTROL === 'unnamed' ? 'return undefined;' : 'const dead = () => holdPendingSave(() => true); void dead; return undefined;', true);
  if (CONTROL === 'unnamed') {
    control(file, 'const stopWaiting = holdPendingSave(() => pendingSave.current === null);', 'const stopWaiting = () => {};', true);
    control(file, 'const stopWaiting = holdPendingSave(() => false);', 'const stopWaiting = () => {};', true);
  }
}
else if (CONTROL === 'nativeunlink') control('src/components/nrl-manager/NrlWorldCup.tsx', "setSaveFailed(outcome === 'failed');", 'setSaveFailed(false);', true);
else if (CONTROL === 'classic-nba-hold') {
  const file = 'src/components/nba-front-office/NbaFrontOfficeBoard.tsx';
  control(file, 'saveHold.current ??= holdPendingSave(retrySave);', '', true);
  control(file, 'if (saveWriteFailed && !hasCareerSaveLock()) return holdPendingSave(retrySave);', '', true);
}
else if (CONTROL === 'aussie-hold') control('src/hooks/useAussieRulesLeague.ts',
  'saveHold.current ??= holdPendingSave(() => {', 'saveHold.current ??= ((ignored: () => boolean) => () => { void ignored; })(() => {', true);
else if (CONTROL === 'soccer-draft-unlink') control('src/hooks/useSoccerPerfectSeason.ts',
  'if (next && !persistRun(next)) settled = false;', 'if (next) settled = false;', true);
else if (['newsite', 'stale', 'partial', 'second', 'twolists', 'gone', 'floor'].includes(CONTROL)) { /* set up in section 7, once the scan knows where */ }
else if (CONTROL) { console.error(`unknown SIM_STORAGE_WRITES_CONTROL=${CONTROL}`); process.exit(2); }
/** Section 7's planted controls add text at the end of a file, in memory only. */
function plant(file, addition) {
  const full = path.join(ROOT, file);
  const text = overrides.get(full) ?? fs.readFileSync(full, 'utf8');
  if (text.includes(addition)) {
    console.error(`REFUSING TO RUN: control ${CONTROL} wants to plant text in ${file} that is already there.`);
    process.exit(2);
  }
  overrides.set(full, text + '\n' + addition + '\n');
  console.log(`   control ${CONTROL}: ${file} has this added at its end, in memory: ${addition.slice(0, 110)}`);
}
/** What a section 7 control was aimed at, and whether section 7 said so. */
const aim = { what: '', fired: false };

const read = full => overrides.get(full) ?? fs.readFileSync(full, 'utf8');
const parse = full => ts.createSourceFile(full, read(full), ts.ScriptTarget.Latest, true, full.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const isFunction = n => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n)
  || ts.isMethodDeclaration(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n) || ts.isConstructorDeclaration(n);

/** True when the node is inside the try block, of a try that has a CATCH, of the
 *  function it runs in. A try with only a finally still throws, so it does not
 *  count and the climb carries on to the next try out (review finding: the
 *  first cut counted any try). */
function guarded(node) {
  for (let n = node; n.parent; n = n.parent) {
    const p = n.parent;
    if (ts.isTryStatement(p) && p.tryBlock === n && p.catchClause) return true;
    if (isFunction(p)) return false;
  }
  return false;
}
/** The name of the function a node runs in, as far as one can be read off the tree. */
function ownerName(node) {
  for (let n = node.parent; n; n = n.parent) {
    if (!isFunction(n)) continue;
    if (n.name && ts.isIdentifier(n.name)) return n.name.text;
    if (n.parent && ts.isVariableDeclaration(n.parent) && ts.isIdentifier(n.parent.name)) return n.parent.name.text;
    return '';
  }
  return '';
}
const isInsideFunction = node => { for (let n = node.parent; n; n = n.parent) if (isFunction(n)) return true; return false; };
function calls(sf, test) {
  const found = [];
  const walk = n => { if (ts.isCallExpression(n) && test(n)) found.push(n); ts.forEachChild(n, walk); };
  walk(sf);
  return found;
}
const lineOf = (sf, n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
/** Only the actual nonthrowing seam, never an object with the same spelling.
 *  A second binding anywhere in the file fails closed rather than guessing
 *  which scope owns the receiver. The seam's native writes remain audited. */
function safeSeamImports(sf, exports) {
  const names = new Set();
  for (const statement of sf.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)
      || statement.moduleSpecifier.text !== '@/lib/safeStorage' || statement.importClause?.isTypeOnly) continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const item of bindings.elements) {
      if (!item.isTypeOnly && exports.has((item.propertyName ?? item.name).text)) names.add(item.name.text);
    }
  }
  const counts = new Map([...names].map(name => [name, 0]));
  const walk = node => {
    if ((ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isBindingElement(node)
      || ts.isImportSpecifier(node) || ts.isImportClause(node) || ts.isNamespaceImport(node)
      || ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)
      || ts.isClassDeclaration(node) || ts.isClassExpression(node) || ts.isEnumDeclaration(node))
      && node.name && ts.isIdentifier(node.name) && counts.has(node.name.text)) {
      counts.set(node.name.text, counts.get(node.name.text) + 1);
    }
    ts.forEachChild(node, walk);
  };
  walk(sf);
  return new Set([...names].filter(name => counts.get(name) === 1));
}
/** The imported name must still lead to the caught memory-backed writer.
 *  The raw browser branch is reserved for the existing explicit test switch. */
function safeSeamBindingHolds() {
  const sf = parse(path.join(SRC, 'lib', 'safeStorage.ts'));
  const nodes = [];
  const walk = node => { nodes.push(node); ts.forEachChild(node, walk); };
  walk(sf);
  const initializer = name => {
    const found = nodes.filter(n => ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === name);
    return found.length === 1 ? found[0].initializer : undefined;
  };
  const text = node => node?.getText(sf).replace(/\s+/g, '');
  const fn = name => sf.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === name);
  const ownReturns = owner => nodes.filter(n => {
    if (!ts.isReturnStatement(n)) return false;
    let parent = n.parent;
    while (parent && !isFunction(parent)) parent = parent.parent;
    return parent === owner;
  });
  const resolver = fn('resolve'), constructor = fn('createMemoryStorage');
  const returnedStorage = ownReturns(resolver).map(n => n.expression && ts.isObjectLiteralExpression(n.expression)
    ? n.expression.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText(sf) === 'storage')?.initializer : undefined);
  const store = initializer('store');
  const writer = store && ts.isObjectLiteralExpression(store)
    ? store.properties.find(n => ts.isMethodDeclaration(n) && n.name.getText(sf) === 'setItem') : undefined;
  const writes = writer ? calls(writer, n => ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'setItem') : [];
  const returns = ownReturns(constructor);
  const held = new Set();
  const caught = returnedStorage.length === 2 && text(returnedStorage[0]) === 'createMemoryStorage(real,onRefused)'
    && text(returnedStorage[1]) === 'memory' && text(initializer('memory')) === 'createMemoryStorage()'
    && returns.length === 1 && text(returns[0].expression) === 'storeasStorage'
    && writes.length === 1 && guarded(writes[0]);
  if (!caught) return held;
  if (text(initializer('safeLocalStorage')) === 'local.storage'
    && text(initializer('local')) === "raw?{storage:window.localStorage,real:null,blocked:false}:resolve('localStorage',noteRefusedWrite)") {
    held.add('safeLocalStorage');
  }
  const session = initializer('session');
  if (text(initializer('safeSessionStorage')) === 'session.storage' && session && ts.isConditionalExpression(session)
    && text(session.condition) === 'raw' && text(session.whenTrue) === '{storage:window.sessionStorage,real:null,blocked:false}'
    && ts.isCallExpression(session.whenFalse) && text(session.whenFalse.expression) === 'resolve') {
    const [name, onRefused] = session.whenFalse.arguments;
    if (session.whenFalse.arguments.length === 2 && ts.isStringLiteral(name) && name.text === 'sessionStorage'
      && ts.isArrowFunction(onRefused) && ts.isBlock(onRefused.body) && onRefused.body.statements.length === 0) {
      held.add('safeSessionStorage');
    }
  }
  return held;
}
const FENCE_MODULE = '@/lib/saveFence';
const only = entries => entries.length === 1 ? entries[0] : undefined;
const hasModifier = (node, kind) => node.modifiers?.some(modifier => modifier.kind === kind);
const synchronous = fn => !fn.asteriskToken && !hasModifier(fn, ts.SyntaxKind.AsyncKeyword);
function matchingNodes(root, test) {
  const found = [];
  const walk = node => { if (test(node)) found.push(node); ts.forEachChild(node, walk); };
  walk(root);
  return found;
}
function boundName(node) {
  return (ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isBindingElement(node)
    || ts.isImportSpecifier(node) || ts.isImportClause(node) || ts.isNamespaceImport(node)
    || ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)
    || ts.isClassDeclaration(node) || ts.isClassExpression(node) || ts.isEnumDeclaration(node)
    || ts.isImportEqualsDeclaration(node) || ts.isModuleDeclaration(node))
    && node.name && ts.isIdentifier(node.name) ? node.name.text : undefined;
}
function containingFunction(node) {
  for (let parent = node.parent; parent; parent = parent.parent) if (isFunction(parent)) return parent;
}

/** Verify the object the exported factory returns and the caught invocation in its write method. */
function fenceWriteContract(sf) {
  const factory = only(sf.statements.filter(node => ts.isFunctionDeclaration(node) && node.name?.text === 'createSaveFence'));
  if (!factory?.body || !hasModifier(factory, ts.SyntaxKind.ExportKeyword)
    || hasModifier(factory, ts.SyntaxKind.DefaultKeyword) || !synchronous(factory)) return;
  const refs = matchingNodes(sf, node => ts.isIdentifier(node) && node.text === factory.name.text);
  if (!refs.every(ref => ref === factory.name || ts.isCallExpression(ref.parent) && ref.parent.expression === ref)) return;
  if (matchingNodes(factory, node => node.kind === ts.SyntaxKind.ThisKeyword || ts.isIdentifier(node) && node.text === 'eval').length) return;
  const result = only(matchingNodes(factory.body, node => ts.isReturnStatement(node) && containingFunction(node) === factory));
  if (!result?.expression || !ts.isObjectLiteralExpression(result.expression)) return;
  const methods = new Set();
  let write;
  for (const member of result.expression.properties) {
    if (!member.name || !ts.isIdentifier(member.name) || methods.has(member.name.text)) return;
    const name = member.name.text;
    if (ts.isMethodDeclaration(member)) {
      if (name === 'write') write = member;
    } else if (ts.isShorthandPropertyAssignment(member)) {
      const local = only(matchingNodes(factory.body, node => boundName(node) === name));
      if (!local || !ts.isVariableDeclaration(local) || !ts.isVariableDeclarationList(local.parent)
        || !(local.parent.flags & ts.NodeFlags.Const) || !local.initializer || !ts.isArrowFunction(local.initializer)
        || local.parent.parent.parent !== factory.body) return;
    } else return;
    methods.add(name);
  }
  const parameter = write?.parameters[1]?.name;
  if (!parameter || !ts.isIdentifier(parameter) || !write.body || !synchronous(write)) return;
  if (matchingNodes(write, node => ts.isIdentifier(node) && node.text === 'arguments').length) return;
  const reference = only(matchingNodes(write, node => ts.isIdentifier(node) && node.text === parameter.text && node !== parameter));
  if (!reference || !ts.isCallExpression(reference.parent) || reference.parent.expression !== reference
    || containingFunction(reference) !== write || !guarded(reference)) return;
  const guard = only(write.body.statements.filter(node => ts.isTryStatement(node)
    && node.tryBlock.pos <= reference.pos && reference.end <= node.tryBlock.end));
  const compact = node => node.getText(sf).replace(/\s+/g, '');
  if (!guard?.catchClause || guard.finallyBlock || guard.tryBlock.statements.length !== 1
    || guard.catchClause.block.statements.length !== 1
    || compact(guard.tryBlock.statements[0]) !== 'ok=' + parameter.text + '()===true;'
    || compact(guard.catchClause.block.statements[0]) !== 'ok=false;') return;
  return { guard, methods };
}

/** Only count an inline synchronous callback on a local const that never escapes. */
function fenceImportForWrite(node, contract) {
  if (!contract) return;
  const callback = containingFunction(node);
  if (!callback || !ts.isArrowFunction(callback) && !ts.isFunctionExpression(callback) || !synchronous(callback)) return;
  const call = callback.parent;
  if (!ts.isCallExpression(call) || call.arguments[1] !== callback || call.questionDotToken) return;
  const method = call.expression;
  if (!ts.isPropertyAccessExpression(method) || method.name.text !== 'write' || method.questionDotToken
    || !ts.isIdentifier(method.expression)) return;
  const sf = node.getSourceFile();
  const owner = method.expression.text;
  const receiver = only(matchingNodes(sf, entry => boundName(entry) === owner));
  if (!receiver || !ts.isVariableDeclaration(receiver) || !ts.isVariableDeclarationList(receiver.parent)
    || !(receiver.parent.flags & ts.NodeFlags.Const)) return;
  const statement = receiver.parent.parent;
  if (!ts.isVariableStatement(statement) || hasModifier(statement, ts.SyntaxKind.ExportKeyword) || statement.end > call.getStart(sf)) return;
  const scope = statement.parent;
  if (!ts.isBlock(scope) && !ts.isSourceFile(scope)) return;
  let ancestor = call.parent;
  while (ancestor && ancestor !== scope) ancestor = ancestor.parent;
  if (!ancestor || calls(scope, entry => ts.isIdentifier(entry.expression) && entry.expression.text === 'eval').length) return;
  const initializer = receiver.initializer;
  if (!initializer || !ts.isCallExpression(initializer) || initializer.questionDotToken || !ts.isIdentifier(initializer.expression)) return;
  const factory = only(matchingNodes(sf, entry => boundName(entry) === initializer.expression.text));
  if (!factory || !ts.isImportSpecifier(factory) || factory.isTypeOnly || (factory.propertyName ?? factory.name).text !== 'createSaveFence') return;
  const clause = factory.parent.parent;
  if (!ts.isImportClause(clause) || clause.isTypeOnly || !ts.isImportDeclaration(clause.parent)) return;
  const specifier = clause.parent.moduleSpecifier;
  if (!ts.isStringLiteral(specifier) || specifier.text !== FENCE_MODULE) return;
  const refs = matchingNodes(sf, entry => ts.isIdentifier(entry) && entry.text === owner);
  if (!refs.every(ref => {
    if (ref === receiver.name) return true;
    const access = ref.parent;
    return ts.isPropertyAccessExpression(access) && access.expression === ref && contract.methods.has(access.name.text)
      && ts.isCallExpression(access.parent) && access.parent.expression === access;
  })) return;
  return specifier;
}

/** Give the scanner a different in-memory source tree for each control. */
function copyWithReplacement(node, replacement) {
  const sf = node.getSourceFile();
  const start = node.getStart(sf);
  const original = sf.text.slice(start, node.end);
  if (original === replacement) throw new Error('storage write control must change source');
  return ts.createSourceFile(sf.fileName, sf.text.slice(0, start) + replacement + sf.text.slice(node.end),
    ts.ScriptTarget.Latest, true, sf.scriptKind);
}

/** Every file under src that ships: no test, no spec, no outcomes file and
 *  nothing under a test folder. A path is put on forward slashes before the
 *  filter reads it, so this PC and the Linux runner scan the same files
 *  (review of Round 1210: the folder test asked for a forward slash on both
 *  sides, so it never matched src/test itself and never matched on Windows).
 *  Sections 1 and 7 both read this one list. */
const sourceFiles = () => fs.readdirSync(SRC, { recursive: true }).map(f => String(f).replace(/\\/g, '/'))
  .filter(f => /\.(ts|tsx)$/.test(f) && !/\.test\.|\.spec\.|(^|\/)test\/|\.outcomes\.|\.d\.ts$|__control_/.test(f))
  .map(f => path.join(SRC, f)).sort();

/**
 * The writes that may stay bare, each with why, and a check that the why
 * still holds. `owner` is the function the write runs in.
 */
const ALLOWED = [
  {
    file: 'src/lib/clubManagerSlots.ts',
    owner: 'writeIndex',
    why: 'every caller wraps writeIndex in a try and rolls the slot switch back on the throw (Round 634, fail closed)',
    holds(sf) {
      const uses = calls(sf, n => ts.isIdentifier(n.expression) && n.expression.text === 'writeIndex');
      const bare = uses.filter(n => !guarded(n));
      return uses.length >= 2 && bare.length === 0
        ? null
        : `${bare.length} of ${uses.length} writeIndex calls are outside a try (line ${bare.map(n => lineOf(sf, n)).join(', ') || 'none'})`;
    },
  },
  {
    file: 'src/lib/safeStorage.ts',
    owner: 'safeSetItem',
    why: 'the raw switch, which exists so the browser harness can put the old unguarded write back as its control',
    holds(sf, node) {
      let n = node;
      while (n.parent && !ts.isIfStatement(n.parent) && !isFunction(n.parent)) n = n.parent;
      const cond = n.parent && ts.isIfStatement(n.parent) ? n.parent.expression.getText(sf) : '';
      return cond === 'raw' ? null : `the bare write in safeSetItem is not under "if (raw)" (found "${cond}")`;
    },
  },
];

let consentControlFired = false;
let sessionControlFired = false;
console.log('1. every storage write is caught, uses a verified storage seam or fence, or is allowed with a reason that still holds');
{
  const files = sourceFiles();
  const seamBindings = safeSeamBindingHolds();
  const brokenSeams = ['safeLocalStorage', 'safeSessionStorage'].filter(name => !seamBindings.has(name));
  if (brokenSeams.length) fail('cannot verify the caught memory-backed writer for ' + brokenSeams.join(' and '));
  let total = 0;
  let inTry = 0;
  let viaSeam = 0;
  let allowed = 0;
  let withWrites = 0;
  const offenders = [];
  const localFences = [];
  const fence = fenceWriteContract(parse(path.join(SRC, 'lib', 'saveFence.ts')));
  for (const full of files) {
    if (!read(full).includes('.setItem(')) continue;
    const sf = parse(full);
    const safeImports = safeSeamImports(sf, seamBindings);
    const writes = calls(sf, n => ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'setItem');
    if (!writes.length) continue;
    withWrites += 1;
    for (const w of writes) {
      total += 1;
      if (guarded(w)) { inTry += 1; continue; }
      if (ts.isIdentifier(w.expression.expression) && safeImports.has(w.expression.expression.text)) { viaSeam += 1; continue; }
      const fenceModule = fenceImportForWrite(w, fence);
      if (fenceModule) {
        localFences.push({ w, fenceModule, site: rel(full) + ':' + lineOf(sf, w) });
        continue;
      }
      const entry = ALLOWED.find(a => a.file === rel(full) && a.owner === ownerName(w));
      if (!entry) {
        offenders.push(`${rel(full)}:${lineOf(sf, w)}  ${w.getText(sf).slice(0, 80)}`);
        if (rel(full) === 'src/lib/consentPreferences.ts' && ownerName(w) === 'writeConsentPreferences') consentControlFired = true;
        if (rel(full) === 'src/components/missing-xi/FullXiRecall.tsx' && w.getText(sf) === 'safeSessionStorage.setItem(selectionKey, id)') sessionControlFired = true;
        continue;
      }
      const broken = entry.holds(sf, w);
      if (broken) offenders.push(`${rel(full)}:${lineOf(sf, w)}  allowed because ${entry.why}, but ${broken}`);
      else allowed += 1;
    }
  }
  if (localFences.length) {
    // Removing the catch from the actual factory must expose each accepted write.
    const unguarded = fenceWriteContract(copyWithReplacement(fence.guard, fence.guard.tryBlock.getText()));
    let rejectedBindings = 0;
    for (const { w, fenceModule, site } of localFences) {
      if (unguarded) fail('local fence catch-removal control did not expose ' + site);
      // Keep the callback and its receiver spelling, but import the factory from a different module.
      const wrongModule = "'./untrustedFence'";
      const copy = copyWithReplacement(fenceModule, wrongModule);
      const start = w.getStart();
      const offset = fenceModule.end < start ? start + wrongModule.length - fenceModule.getWidth() : start;
      const copiedWrite = only(calls(copy, call => call.getStart() === offset && call.getText() === w.getText()));
      if (!copiedWrite || guarded(copiedWrite) || fenceImportForWrite(copiedWrite, fence)) {
        fail('local fence wrong-binding control did not expose ' + site);
      } else rejectedBindings += 1;
    }
    console.log('           ' + localFences.length + ' writes through verified local fences: ' + localFences.map(item => item.site).join(', '));
    if (!unguarded && rejectedBindings === localFences.length) ok('local fence controls rejected catch removal and wrong binding at all ' + localFences.length + ' sites');
  }
  if (total < 100) fail(`only ${total} .setItem calls found in src: the scan is not reading the tree it thinks it is`);
  if (offenders.length) {
    fail(`${offenders.length} storage write(s) that can throw into a render, an effect or a handler:`);
    for (const o of offenders) console.log('           ' + o);
    console.log('           use safeSetItem from @/lib/safeStorage, or guard the write where it is made');
  } else ok(`${total} .setItem calls in ${withWrites} files: ${inTry} inside a try of their own function, ${viaSeam} through the unshadowed safe seam, ${localFences.length} through a verified fence, ${allowed} allowed, 0 that can throw`);
}

console.log('2. the storage seam is the first thing src/main.tsx imports');
{
  const full = path.join(SRC, 'main.tsx');
  const sf = parse(full);
  const first = sf.statements.find(ts.isImportDeclaration);
  const spec = first && ts.isStringLiteral(first.moduleSpecifier) ? first.moduleSpecifier.text : '';
  if (sf.statements[0] === first && spec === './lib/safeStorage') ok('main.tsx starts with import "./lib/safeStorage"');
  else fail(`main.tsx starts with "${spec || sf.statements[0].getText(sf).slice(0, 40)}": a module that reads localStorage as it loads would run before the seam`);
}

console.log('3. the Supabase client takes its auth storage from the seam');
{
  const full = path.join(SRC, 'integrations', 'supabase', 'client.ts');
  const sf = parse(full);
  let storage = '';
  let namesLocal = 0;
  const walk = n => {
    if (ts.isPropertyAssignment(n) && ts.isIdentifier(n.name) && n.name.text === 'storage') storage = n.initializer.getText(sf);
    if (ts.isIdentifier(n) && n.text === 'localStorage') namesLocal += 1;
    ts.forEachChild(n, walk);
  };
  walk(sf);
  if (storage === 'safeLocalStorage' && namesLocal === 0) ok('auth.storage is safeLocalStorage and the file never names localStorage');
  else fail(`auth.storage is "${storage}" and the file names localStorage ${namesLocal} time(s): reading it there throws under blocked storage and nothing after it runs`);
}

console.log('4. the storage seam only READS as it loads: no write, remove or clear at module scope or in what module scope calls');
{
  const full = path.join(SRC, 'lib', 'safeStorage.ts');
  const sf = parse(full);
  const WRITES = new Set(['setItem', 'removeItem', 'clear']);
  /* what runs as the module loads: its top level statements, and the functions they call by name */
  const atLoad = new Set(calls(sf, n => ts.isIdentifier(n.expression) && ownerName(n) === '' && !isInsideFunction(n)).map(n => n.expression.text));
  const hits = calls(sf, n => ts.isPropertyAccessExpression(n.expression) && WRITES.has(n.expression.name.text));
  const early = hits.filter(n => !isInsideFunction(n) || atLoad.has(ownerName(n)));
  if (!atLoad.has('resolve')) fail(`safeStorage.ts no longer calls resolve at module scope (it calls ${[...atLoad].join(', ') || 'nothing'}): this check is not reading the file it thinks it is`);
  else if (hits.length < 4) fail(`only ${hits.length} write, remove or clear calls found in safeStorage.ts: the scan is not reading the seam`);
  else if (early.length) fail(`${early.length} storage write(s) run as the seam loads (line ${early.map(n => lineOf(sf, n)).join(', ')}): every import of the Supabase client would write, which three committed browser checks forbid`);
  else ok(`${hits.length} write, remove or clear calls in the seam, 0 of them at module scope or in ${[...atLoad].sort().join(', ')}`);
}

console.log('5. the seam writes its probe only under the once flag (the first probe) or while it already says full (the recheck)');
{
  const full = path.join(SRC, 'lib', 'safeStorage.ts');
  const sf = parse(full);
  const WRITES = new Set(['setItem', 'removeItem']);
  /* every write whose first argument is the probe key, by the function it runs in */
  const probes = calls(sf, n => ts.isPropertyAccessExpression(n.expression) && WRITES.has(n.expression.name.text)
    && n.arguments.length > 0 && ts.isIdentifier(n.arguments[0]) && n.arguments[0].text === 'PROBE_KEY');
  /* the guards between a write and its function: the conditions of every if it sits inside, split on && */
  const guardsOf = node => {
    const out = [];
    for (let n = node; n.parent && !isFunction(n.parent); n = n.parent) {
      const p = n.parent;
      if (ts.isIfStatement(p) && p.thenStatement === n) out.push(...p.expression.getText(sf).split('&&').map(s => s.trim()));
    }
    return out;
  };
  const NEED = { probeStorageWrites: '!probedWrites', recheckStorageWrites: 'refusedWrite' };
  const bad = [];
  const seen = {};
  for (const w of probes) {
    const owner = ownerName(w);
    seen[owner] = (seen[owner] ?? 0) + 1;
    if (!(owner in NEED)) { bad.push(`line ${lineOf(sf, w)}: ${owner || 'module scope'} writes the probe key, and only ${Object.keys(NEED).join(' and ')} may`); continue; }
    if (!guardsOf(w).includes(NEED[owner])) bad.push(`line ${lineOf(sf, w)}: the probe write in ${owner} is not under "${NEED[owner]}" (it is under "${guardsOf(w).join(' && ') || 'nothing'}")`);
  }
  for (const owner of Object.keys(NEED)) if (!seen[owner]) bad.push(`${owner} writes no probe: this check is not reading the seam it thinks it is`);
  /* the once flag has to be set by the probe, or "once" is a word */
  const sets = [];
  const walk = n => { if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && n.left.getText(sf) === 'probedWrites' && n.right.getText(sf) === 'true') sets.push(ownerName(n)); ts.forEachChild(n, walk); };
  walk(sf);
  if (!sets.includes('probeStorageWrites')) bad.push('probeStorageWrites never sets probedWrites, so its probe would run on every call');
  if (bad.length) { fail(`${bad.length} probe write(s) that an ordinary browser would get more than once a visit:`); for (const b of bad) console.log('           ' + b); }
  else ok(`${probes.length} probe writes: ${Object.keys(NEED).map(o => `${seen[o]} in ${o} under "${NEED[o]}"`).join(', ')}`);
}

console.log('6. "full" is taken back in one place, the recheck, and never while a game holds a refused save');
{
  const full = path.join(SRC, 'lib', 'safeStorage.ts');
  const sf = parse(full);
  /* every call that takes "full" back, by the function it runs in */
  const unlearns = calls(sf, n => ts.isIdentifier(n.expression) && n.expression.text === 'setRefusedWrite'
    && n.arguments.length === 1 && n.arguments[0].kind === ts.SyntaxKind.FalseKeyword);
  const elsewhere = unlearns.filter(n => ownerName(n) !== 'recheckStorageWrites');
  /* the held save's guard: an if on pendingSaves that returns, ahead of the first unlearn in the recheck */
  const first = unlearns.find(n => ownerName(n) === 'recheckStorageWrites');
  let guard = null;
  const walk = n => {
    if (ts.isIfStatement(n) && ownerName(n) === 'recheckStorageWrites' && n.expression.getText(sf) === 'pendingSaves.size > 0'
      && ts.isReturnStatement(n.thenStatement)) guard = n;
    ts.forEachChild(n, walk);
  };
  walk(sf);
  if (!unlearns.length) fail('nothing in the seam takes "full" back: this check is not reading the seam it thinks it is');
  else if (elsewhere.length) fail(`"full" is taken back outside the recheck (line ${elsewhere.map(n => `${lineOf(sf, n)} in ${ownerName(n) || 'module scope'}`).join(', ')}): a full store still takes a write that needs no room, so a taken write proves nothing`);
  else if (!first || !guard || guard.getStart(sf) > first.getStart(sf)) fail('the recheck does not return on "pendingSaves.size > 0" before it takes "full" back: the line would leave while a game still holds a refused save');
  else ok(`${unlearns.length} place takes "full" back, in recheckStorageWrites (line ${lineOf(sf, first)}), behind the held save's guard (line ${lineOf(sf, guard)})`);
}

/* ─── Section 7: a remembered refusal is named to the seam ──────────────── */

/* The lists. An entry covers one remembered refusal: a file and the keys the
   scan gives it there. Reasons name the line that shows them, as read on
   2026-10-10; the keys, not the lines, are what the harness holds. */
const NAMED = [
  { file: 'src/hooks/useGame.ts', keys: ['state:saveFailed'],
    why: 'each Footle practice or Unlimited draft holds its exact bytes and checks the previous local save before retrying' },
  { file: 'src/hooks/useAussieRulesManager.ts', keys: ['state:storageNotice'],
    why: 'the short season holds its exact refused bytes for an explicit retry and the app reload seam until the saved source moves' },
  { file: 'src/lib/connectionsDraftStorage.ts', keys: ['write:writeDraft'],
    why: 'each Daily or Unlimited key holds the exact refused notes and retries while its accepted source still matches' },
  { file: 'src/pages/RankEm.tsx', keys: ['keeps:saveCircuit'],
    why: 'queued and refused circuit results stay held until the exact prepared bytes are accepted or another tab owns the slot' },
  { file: 'src/hooks/useStadiumTycoon.ts', keys: ['state:ticketSaveFailed', 'write:writeStadium'],
    why: 'the ticket retry uses the original stadium key and checked owner while the app waits on the refused save' },
  { file: 'src/pages/WhoAmI.tsx', keys: ['state:saveRefused', 'write:writeRound'],
    why: 'the refresh hold retries the exact current round or releases it after a newer tab owns the slot' },
  { file: 'src/pages/FantasyDraft.tsx', keys: ['state:pickRetry'],
    why: 'the current draft holds the same pick or final removal until storage reads back' },
  { file: 'src/pages/NrlTeamManager.tsx', keys: ['state:saveFailed', 'keeps:persist'],
    why: 'a refused NRL season mutation holds its exact current draft through the same locked writer' },
  { file: 'src/components/game/CareerShortlist.tsx', keys: ['state:saveRefused', 'keeps:safeSetItem'],
    why: 'the latest shortlist stays held and the retry compares it with the original accepted keys' },
  { file: 'src/components/higher-lower/ConfidenceChallenge.tsx', keys: ['state:saveRefused', 'keeps:safeSetItem'],
    why: 'the complete guess and score remain held until the exact bytes or a newer peer record read back' },
  { file: 'src/components/game/FinalsSprintPreview.tsx', keys: ['state:practiceSaveRefused', 'keeps:safeSetItem'],
    why: 'the practice receipt holds a refused write for exact retry, and Daily reveals each step after its own confirmed write' },
  { file: 'src/components/tycoon/MatchdayDirector.tsx', keys: ['state:saveRefused', 'keeps:safeSetItem', 'keeps:retrySave'],
    why: 'the current receipt and source stay paired during retry even while the director room is hidden' },
  { file: 'src/hooks/useSoccerPerfectSeason.ts', keys: ['keeps:safeSetItem'],
    why: 'the refresh callback retries the active or final save separately for each mode against its accepted bytes' },
  { file: 'src/hooks/useContractChaos.ts', keys: ['keeps:safeSetItem'],
    why: 'the held signing retries under its lock and only shows the career after exact acceptance or a matching recent receipt' },
  { file: 'src/lib/tycoonRewards.ts', keys: ['write:saveLedger'],
    why: 'refused gem receipts and pack dismissals wait for exact acceptance or a matching receipt from another tab' },
  { file: 'src/hooks/useGamePicks.ts', keys: ['write:savePaths', 'keeps:savePaths'],
    why: 'the tab keeps only the refused changes and retries them against the newest saved picks before app refresh' },
  { file: 'src/hooks/useAussieRulesLeague.ts', keys: ['write:savePrepared'],
    why: 'ordinary play and retry retain exact prepared bytes until a checked write or ownership moves' },
  { file: 'src/components/us-career/UsCareerBoard.tsx', keys: ['state:saveFailure'],
    why: 'the refusal effect retries the same pending athlete bytes or removal with a source check under the career lock; the shorter in-flight holds only protect queued work' },
  { file: 'src/pages/SoccerCareer.tsx', keys: ['state:saveFailed'],
    why: 'the page retries the latest fenced career save before an app refresh while the save warning is active' },
  { file: 'src/hooks/useLocalCareerSave.ts', keys: ['write:mutate'],
    why: 'the shared local writer holds queued and refused career bytes until its checked retry writes them or discovers a moved slot' },
  { file: 'src/components/college-dynasty/CollegeDynastyBoard.tsx', keys: ['write:commitDraft', 'keeps:retrySave'],
    why: 'the retry holds and compares the source before committing the same draft under the shared save lock' },
  { file: 'src/components/nrl-manager/NrlWorldCup.tsx', keys: ['state:saveFailed', 'keeps:safeSetItem'],
    why: 'the verdict sets the save warning and holds the same refused World Cup run before a reload' },
  { file: 'src/hooks/useClubManager.ts', keys: ['state:saveFailed', 'keeps:saveCareer', 'keeps:persist', 'keeps:retrySave'],
    why: 'the ordinary and rollover writers hold the latest career until it is acknowledged or the slot moves' },
  { file: 'src/hooks/useHallOfChampions.ts', keys: ['keeps:retrySave'],
    why: 'the museum holds its latest snapshot through the save lock and a refused write' },
  { file: 'src/components/nba-front-office/NbaFrontOfficeBoard.tsx', keys: ['state:saveWriteFailed', 'keeps:writeFranchiseSave'],
    why: 'the pending native franchise writer and the legacy refusal effect both retain the exact prepared snapshot' },
  { file: 'src/hooks/useRebuild.ts', keys: ['keeps:persist'],
    why: 'the queued writer holds the latest draft through a refusal and retries through the same queue' },
];
const NOTHING_HELD = [
  /* the seam and the pieces around it: none of them is a game's progress */
  { file: 'src/lib/safeStorage.ts', keys: ['write:setItem', 'write:flush', 'write:probeStorageWrites', 'write:safeSetItem'],
    why: 'the seam itself: its catches are how it learns the store is full' },
  { file: 'src/lib/freshBuild.ts', keys: ['write:check', 'write:reloadOnceForStaleChunk', 'keeps:reloadOnceForStaleChunk'],
    why: 'reload once markers in session storage; a refused marker means no reload, and it asks settlePendingSaves first' },
  { file: 'src/lib/usCareerCreatorDraft.ts', keys: ['keeps:safeSetItem'],
    why: 'the checked writer returns a result without staging an overlay; useUsCareerCreatorDraftSave holds the pending setup and checks its source again before retrying' },
  { file: 'src/components/RouteErrorBoundary.tsx', keys: ['keeps:reloadOnceForStaleChunk'],
    why: 'the same reload once marker, asked from the error boundary' },
  { file: 'src/lib/brokenSaveRecovery.ts', keys: ['write:copyAside', 'write:restoreBackup', 'write:dismissBackup'],
    why: 'recovery of a save that would not open: each answers its caller and leaves the stored bytes where they were (Round 1219 moved the guarded write of moveAside into copyAside)' },
  { file: 'src/lib/saveKeeper.ts', keys: ['write:stageRestore', 'write:applyStaged'],
    why: 'a put back that cannot be staged or applied changes nothing: the save stays at its key, the backup stays kept aside, and the card says so (Round 1219)' },
  { file: 'src/lib/cmSavePointsStore.ts', keys: ['write:writePointsIndex'],
    why: 'the save points index (Round 1513): a refused write answers false, the screen says nothing was saved, and the career is not touched' },
  { file: 'src/lib/cmSavePoints.ts', keys: ['write:writePoint', 'keeps:writePoint', 'keeps:writePointsIndex', 'write:stageCopy', 'write:stageCopy#2'],
    why: 'a save point the browser refused, or a restore it would not stage, is taken back out and the screen says so (Round 1513): the career and the other points are untouched, and nothing is left waiting in the page' },
  { file: 'src/lib/completions.ts', keys: ['write:getGuestHandle'],
    why: 'a guest handle kept for the visit when it cannot be stored: a name, not progress' },
  /* a flag that says "seen", not a save */
  { file: 'src/components/conquest/ImperialismBoardShared.tsx', keys: ['write:(anonymous)'],
    why: 'the help seen flag: refused, the help does not open by itself' },
  { file: 'src/components/soccer-career/SquadSheet.tsx', keys: ['write:markHintShown'],
    why: 'the hint seen flag: a browser that refuses storage sees the one line pointer again' },
  /* the game refused the action instead of keeping it */
  { file: 'src/lib/clubManagerSlots.ts', keys: ['write:switchSlot', 'write:switchSlot#2'],
    why: 'a refused switch is rolled back step by step and answers false (step 1 parks the outgoing career, step 3 seats the incoming one, each write with its own undo); the outgoing career never left its key' },
  { file: 'src/lib/clubManager.ts', keys: ['write:saveCareer'],
    why: 'answers false and holds nothing itself; the callers that keep the answer are listed under keeps:saveCareer' },
  { file: 'src/lib/clubManagerActiveSave.ts', keys: ['write:saveCareer'],
    why: 'the packed write verifies the original and its copy, answers false on refusal, and leaves retry to the same saveCareer callers' },
  { file: 'src/lib/clubManagerPortable.ts', keys: ['write:commitPortableFile', 'keeps:commitPortableFile'],
    why: 'the selected file holds the original career, and retry checks an empty slot again before starting the import' },
  { file: 'src/lib/nrlPortable.ts', keys: ['write:commitImportedCareer'],
    why: 'the selected file holds the original career, and retry checks the empty slot, checkpoint and fence again' },
  { file: 'src/lib/nrlSaveSlots.ts', keys: ['keeps:safeSetItem'],
    why: 'the fenced raw writer returns a refusal or moved verdict to its owning route before the route commits the selected bytes' },
  { file: 'src/lib/nrlSaveSlots.ts', keys: ['write:saveNrlCheckpoint', 'write:restoreNrlCheckpoint', 'write:replaceWithSeasonCheckpoint'],
    why: 'a refused optional copy leaves the active save in place, and a refused restore preserves the original saved career and checkpoint for another attempt' },
  { file: 'src/lib/soccerCareerCheckpoint.ts', keys: ['write:keepSoccerCareerCheckpoint'],
    why: 'the optional checkpoint runs only after the active slot is verified and does not write to that slot' },
  { file: 'src/lib/soccerCareerCompletedRecords.ts', keys: ['write:retainCompletedRecord'],
    why: 'the candidate comes from the accepted career save, which stays available until the record is confirmed' },
  { file: 'src/lib/rebuildSave.ts', keys: ['keeps:safeSetItem'],
    why: 'the checked writer returns a failure result. The useRebuild queue retains and retries its prepared draft' },
  { file: 'src/hooks/useHallOfChampions.ts', keys: ['keeps:safeSetItem'],
    why: 'the lower writer returns a failure result to retrySave, which keeps the museum snapshot in the separately verified save hold' },
  { file: 'src/lib/clubManagerCheckpoint.ts', keys: ['write:keepClubManagerCheckpoint', 'write:replaceWithCheckpoint'],
    why: 'the completed rollover is verified before the optional checkpoint write; a refused restore already has a saved checkpoint and requires new confirmation' },
  { file: 'src/hooks/useAussieRulesLeague.ts', keys: ['write:writeClubNames'],
    why: 'the name change advances no gameplay, and a refused switch leaves either the original career or its exact recovery copy available for retry' },
  { file: 'src/components/fight-gym/FightGymBoard.tsx', keys: ['keeps:persist'],
    why: 'the shared career hook owns the queued and refused coaching turn and publishes the change after readback' },
  { file: 'src/components/fight-promoter/FightPromoterBoard.tsx', keys: ['keeps:persist'],
    why: 'the shared career hook owns the queued promotion and the sport switch settles its held save before closing the board' },
  { file: 'src/components/fight-career/FightCareerBoard.tsx', keys: ['write:keepPastFighter', 'keeps:keepPastFighter', 'keeps:persist'],
    why: 'an archive failure leaves the retired fighter active, and a reset verifies that same archive first. The shared local writer holds active turns and resets until acknowledged' },
  { file: 'src/lib/clubManagerHandOver.ts', keys: ['write:writeParked', 'keeps:saveCareer', 'keeps:writeParked', 'keeps:switchSlot'],
    why: 'handOverCareer, Hot Seat\'s hand over to Club Manager (Round 1592): a refused write answers "failed" with every career where it was (the parked write is taken back out, a refused swap rolls itself back, a replaced career\'s kept aside copy is removed), and the run stays in the hot seat save' },
  { file: 'src/lib/rankEmCircuit.ts', keys: ['write:saveCircuit'],
    why: 'answers false and holds nothing itself; RankEm.tsx keeps the answer and is listed' },
  /* Round 1330: the soccer save's write runs inside saveFence.write */
  { file: 'src/pages/SoccerCareer.tsx', keys: ['write:saveCareer'],
    why: 'answers false and holds nothing itself; saveFence.write hands the answer back to saveCurrentCareer, which keeps it as state:saveFailed, listed under NAMED' },
  { file: 'src/pages/FantasyDraft.tsx', keys: ['state:draftNotice'],
    why: 'the text describes the result of the source check or refused pick, and pickRetry names the held choice' },
  { file: 'src/components/club-manager/CalendarScreen.tsx', keys: ['state:friendlySaveError'],
    why: 'the selection stays available for another invitation, and the manager shows scores from the accepted career' },
  { file: 'src/components/club-manager/ContractsCard.tsx', keys: ['state:termSaveError'],
    why: 'only a confirmed renewal clears the player and term selection, and the signed contract comes from the accepted career' },
  { file: 'src/components/club-manager/HistoricalMatchesScreen.tsx', keys: ['keeps:safeSetItem'],
    why: 'under the match lock the latest accepted period stays visible until the exact new period reads back' },
  { file: 'src/components/budget-builder/BudgetBuilderBoard.tsx', keys: ['keeps:safeSetItem'],
    why: 'a refused cup entry keeps the accepted cup and its original score for another attempt' },
  { file: 'src/lib/missingXiUnlimitedDraft.ts', keys: ['write:writeMissingXiUnlimitedDraft', 'keeps:safeSetItem'],
    why: 'the exact save or deletion result controls publication of the next board, and a refusal leaves the earlier board available' },
  { file: 'src/components/soccer-career/SoccerCareerOverlays.tsx', keys: ['keeps:safeSetItem'],
    why: 'the optional finished record is derived from the accepted career that the page keeps through a refused copy' },
  { file: 'src/components/ufc/UfcDivisionRun.tsx', keys: ['keeps:safeSetItem'],
    why: 'the saved fighter and remaining guesses change only after the next exact move is accepted' },
  { file: 'src/components/missing-xi/FullXiRecall.tsx', keys: ['keeps:safeSetItem'],
    why: 'a refused attempt leaves the accepted recall and typed input available for retry' },
  { file: 'src/components/missing-xi/ScoutSheet.tsx', keys: ['keeps:safeSetItem'],
    why: 'a refused note or reveal retains the previous accepted scout sheet and its credit balance' },
  { file: 'src/hooks/useLineupBuilder.ts', keys: ['keeps:safeSetItem'],
    why: 'the reviewed XI stays available and the new approach or settled result appears after the corresponding exact write' },
  { file: 'src/lib/nhlPerfectSeasonDraft.ts', keys: ['keeps:safeSetItem'],
    why: 'the draft writer passes refusal to the route which owns the original save and the exact held draft for retry' },
  { file: 'src/hooks/useMysteryBox.ts', keys: ['state:swapSaveFailed'],
    why: 'the shared career writer holds the exact swap and only settles the visible draft once it has read back' },
  { file: 'src/lib/squadDeal.ts', keys: ['write:saveScore'],
    why: 'a refused leaderboard row is dropped and the stored board is answered; nothing waits for a retry' },
  { file: 'src/hooks/useHofOrBust.ts', keys: ['keeps:safeSetItem'],
    why: 'a vote the browser will not keep is not sent, so one player is never counted once a visit; the verdict still shows' },
  { file: 'src/hooks/useStadiumTycoon.ts', keys: ['state:sponsorSaveError', 'state:seasonTicketSaveError', 'state:juniorSaveError',
    'state:programmeSaveError', 'state:scoutingSaveError', 'state:standsConstructionSaveError', 'state:expansionTargetSaveFailed'],
    why: 'each warning leaves the exact stadium before the offer, and the next attempt starts from the same ground and cash' },
  { file: 'src/hooks/useStadiumTycoon.ts', keys: ['state:gearSaveBlocked'],
    why: 'title equipment is only awarded after the match is saved: refused, no equipment is added (allowGear = false)' },
  { file: 'src/hooks/useStadiumTycoon.ts', keys: ['state:saveActionFailed'],
    why: 'the lock or write refusal leaves the previous stadium state and cash in place, and the user can take the action again' },
  { file: 'src/components/tycoon/TycoonSaleReview.tsx', keys: ['state:saveFailed'],
    why: 'the sale was refused (doPrestige answered false): the notice says so and the ground is as it was' },
  { file: 'src/hooks/useWonderkidFactory.ts', keys: ['state:academySaveBlocked', 'state:packSaveBlocked', 'state:gearSaveBlocked', 'write:persist', 'keeps:persist'],
    why: 'a refused academy replacement keeps the original and a protected recovery can retry from disk; a refused action keeps its previous players and ledger' },
  /* Round 1570: a Hall wall plaque is derived from the retired career's own save, never progress of its own */
  { file: 'src/components/us-career/UsCareerBoard.tsx', keys: ['state:wallRefused'],
    why: 'the Hall wall plaque the browser refused: it is built from the retired career, which is still on its own save, so the next load puts it up again; the state only lets the wall say this player was not kept' },
  { file: 'src/components/mlb-front-office/MlbFrontOfficeBoard.tsx', keys: ['state:rotationSaveError', 'state:farmSaveError', 'state:developmentSaveError', 'state:bullpenSaveError', 'state:octoberSaveError'],
    why: 'the roster or lineup choice updates the board only after a verified write; a refused choice can be selected again and leaves the existing franchise in place' },
  { file: 'src/components/nhl-front-office/NhlFrontOfficeBoard.tsx', keys: ['state:trialSaveFailed', 'state:shortlistSaveFailed'],
    why: 'the goalie trial or shortlist updates the board only after a verified write; a refused choice can be selected again and leaves the existing franchise in place' },
  /* "the save on disk was bad", which is not a refused write */
  { file: 'src/pages/SoccerCareer.tsx', keys: ['state:saveError'],
    why: 'true when the stored save could not be opened (restoredSave.invalid), not when a write was refused' },
  { file: 'src/components/front-office/FrontOfficeBoard.tsx', keys: ['state:saveError'],
    why: 'the stored save could not be opened; the page offers to delete it' },
  { file: 'src/components/nhl-front-office/NhlFrontOfficeBoard.tsx', keys: ['state:saveError'],
    why: 'the stored save could not be opened; the page offers to delete it' },
  { file: 'src/components/mlb-front-office/MlbFrontOfficeBoard.tsx', keys: ['state:saveError'],
    why: 'invalid draft or postseason data stops the board from advancing and the existing save remains on disk' },
  { file: 'src/hooks/useClubManager.ts', keys: ['keeps:switchSlot'],
    why: 'a refused switch of manager leaves the active career where it was (switchSlot rolled it back)' },
];
const OWED = [];
/* Measured on 2026-10-10: 56 keys in 32 files (1 named, 39 with nothing held,
   16 owed; 55 before a function's second write got a key of its own). Well under that and the scan is not reading the tree it thinks
   it is. */
const SITE_FLOOR = 45;

console.log('7. a save a game remembers was refused is named to the seam, or listed with the reason it need not be');
let owedTotal = 0;
{
  const each = (root, visit) => { const walk = n => { visit(n); ts.forEachChild(n, walk); }; walk(root); };
  /** The function a node runs in, through useCallback and its like, or where it is otherwise. */
  const siteOwner = node => {
    for (let n = node.parent; n; n = n.parent) {
      if (!isFunction(n)) continue;
      if (n.name && ts.isIdentifier(n.name)) return n.name.text;
      const p = n.parent;
      if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text;
      if (p && ts.isCallExpression(p) && p.parent && ts.isVariableDeclaration(p.parent) && ts.isIdentifier(p.parent.name)) return p.parent.name.text;
      return '(anonymous)';
    }
    return '(module)';
  };
  const tryAround = node => {
    for (let n = node; n.parent; n = n.parent) {
      const p = n.parent;
      if (ts.isTryStatement(p) && p.tryBlock === n && p.catchClause) return p;
      if (isFunction(p)) return null;
    }
    return null;
  };
  const NOT_STATE = new Set(['setTimeout', 'setInterval']);
  const isSetter = name => /^set[A-Z]/.test(name) && !NOT_STATE.has(name);
  const stateOf = setter => setter[3].toLowerCase() + setter.slice(4);
  const saysSaveFailed = name => /save/i.test(name) && /(fail|refus|block|error)/i.test(name);
  const calleeName = n => ts.isIdentifier(n.expression) ? n.expression.text : ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : '';

  if (CONTROL === 'newsite') {
    const bare = sourceFiles().find(f => !read(f).includes('.setItem(') && !read(f).includes('useState'));
    if (!bare) { console.error('REFUSING TO RUN: control newsite found no file without a storage write to plant in.'); process.exit(2); }
    plant(rel(bare), "function plantedRefusedSave(setPlantedNotice: (v: boolean) => void) { try { localStorage.setItem('planted', '1'); } catch { setPlantedNotice(true); } }");
    aim.what = `${rel(bare)} state:plantedNotice`;
  }
  if (CONTROL === 'unnamed' || CONTROL === 'deadhold') aim.what = 'src/components/us-career/UsCareerBoard.tsx state:saveFailure';
  if (CONTROL === 'nativeunlink') aim.what = 'src/components/nrl-manager/NrlWorldCup.tsx state:saveFailed + keeps:safeSetItem';
  if (CONTROL === 'classic-nba-hold') aim.what = 'src/components/nba-front-office/NbaFrontOfficeBoard.tsx state:saveWriteFailed + keeps:writeFranchiseSave';
  if (CONTROL === 'aussie-hold') aim.what = 'src/hooks/useAussieRulesLeague.ts write:savePrepared';
  if (CONTROL === 'soccer-draft-unlink') aim.what = 'src/hooks/useSoccerPerfectSeason.ts keeps:safeSetItem';
  /* The controls below bring their own file and their own list entry, so
     they keep working whatever the lists hold on the day. */
  const plantFile = () => {
    const bare = sourceFiles().find(f => !read(f).includes('.setItem(') && !read(f).includes('useState'));
    if (!bare) { console.error(`REFUSING TO RUN: control ${CONTROL} found no file without a storage write to plant in.`); process.exit(2); }
    return rel(bare);
  };
  if (CONTROL === 'stale') {
    const file = plantFile();
    plant(file, "function usePlantedStaleSave() { const [plantedBlocked, setPlantedBlocked] = useState(false); const save = () => { try { localStorage.setItem('planted-stale', '1'); } catch { setPlantedBlocked(true); } }; useEffect(() => { if (!plantedBlocked) return undefined; return holdPendingSave(() => true); }, [plantedBlocked]); return save; }");
    OWED.push({ file, keys: ['state:plantedBlocked'], owner: 'the control', listed: 'in memory', why: 'the save hold already exists' });
    aim.what = `${file} state:plantedBlocked`;
  }
  if (CONTROL === 'partial') {
    const file = plantFile();
    plant(file, "function usePlantedTwoSaves() { const [plantedOneBlocked, setPlantedOneBlocked] = useState(false); const [plantedTwoBlocked, setPlantedTwoBlocked] = useState(false); const saveOne = () => { try { localStorage.setItem('planted-one', '1'); } catch { setPlantedOneBlocked(true); } }; const saveTwo = () => { try { localStorage.setItem('planted-two', '1'); } catch { setPlantedTwoBlocked(true); } }; useEffect(() => { if (!plantedOneBlocked) return undefined; return holdPendingSave(() => true); }, [plantedOneBlocked]); return { saveOne, saveTwo, plantedTwoBlocked }; }");
    OWED.push({ file, keys: ['state:plantedOneBlocked', 'state:plantedTwoBlocked'], owner: 'the control', listed: 'in memory', why: 'two refused saves in one hook, one of them held' });
    aim.what = `${file} partly: state:plantedOneBlocked named, state:plantedTwoBlocked still owed`;
  }
  if (CONTROL === 'second') {
    const file = plantFile();
    plant(file, "function plantedTwoRefusals() { try { localStorage.setItem('planted-a', '1'); } catch { return false; } try { localStorage.setItem('planted-b', '1'); } catch { return false; } return true; }");
    NOTHING_HELD.push({ file, keys: ['write:plantedTwoRefusals'], why: 'the control: an entry written when the function had one write' });
    aim.what = `${file} write:plantedTwoRefusals#2`;
  }
  if (CONTROL === 'twolists') {
    OWED.push({ file: NAMED[0].file, keys: [NAMED[0].keys[0]], owner: 'the control', listed: 'in memory', why: 'the same key as the first NAMED entry' });
    aim.what = `${NAMED[0].file} ${NAMED[0].keys[0]} twice`;
  }
  if (CONTROL === 'gone') {
    NOTHING_HELD.push({ file: NOTHING_HELD[0].file, keys: ['write:plantedNeverWritten'], why: 'the control: a key no write gives' });
    aim.what = `${NOTHING_HELD[0].file} write:plantedNeverWritten gone`;
  }
  if (CONTROL === 'floor') aim.what = 'the floor';

  const allFiles = sourceFiles();
  const files = CONTROL === 'floor' ? allFiles.filter(f => rel(f) === 'src/hooks/useGame.ts') : allFiles;
  if (CONTROL === 'floor') {
    if (files.length !== 1 || files.length === allFiles.length) {
      console.error('REFUSING TO RUN: the floor control did not narrow the scan to one known source file.');
      process.exit(2);
    }
    console.log(`   control floor: the scan reads ${rel(files[0])} alone, one of ${allFiles.length} files, in memory`);
  }
  /** file -> key -> the first line that gave it */
  const sites = new Map();
  const add = (file, key, line) => {
    if (!sites.has(file)) sites.set(file, new Map());
    if (!sites.get(file).has(key)) sites.get(file).set(key, line);
  };
  /** A function's second remembered refusal is a refusal of its own:
   *  write:step, then write:step#2, in the order the file has them (review of
   *  Round 1210: with one key a function, a new one rode on the old entry and
   *  nobody had to answer for it). */
  const writesIn = new Map();
  const addWrite = (file, owner, line) => {
    const id = `${file} ${owner}`;
    const nth = (writesIn.get(id) ?? 0) + 1;
    writesIn.set(id, nth);
    add(file, nth === 1 ? `write:${owner}` : `write:${owner}#${nth}`, line);
  };
  const parsed = new Map();
  const tree = full => { if (!parsed.has(full)) parsed.set(full, parse(full)); return parsed.get(full); };
  // A retry may refuse before the raw write when a native lock is pending.
  const answers = new Set(['safeSetItem', 'retrySave']);
  let guardedWrites = 0;
  let emptyCatches = 0;
  for (const full of files) {
    const text = read(full);
    if (text.includes('.setItem(')) {
      const sf = tree(full);
      for (const w of calls(sf, n => ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'setItem')) {
        const t = tryAround(w);
        if (!t) continue;
        guardedWrites += 1;
        const block = t.catchClause.block;
        if (!block.statements.length) { emptyCatches += 1; continue; }
        const setters = new Set();
        let answersFalse = false;
        each(block, c => {
          if (ts.isCallExpression(c) && ts.isIdentifier(c.expression) && isSetter(c.expression.text)) setters.add(c.expression.text);
          if (ts.isReturnStatement(c) && c.expression && c.expression.kind === ts.SyntaxKind.FalseKeyword) answersFalse = true;
        });
        const owner = siteOwner(w);
        if (answersFalse && owner !== '(anonymous)' && owner !== '(module)') answers.add(owner);
        if (setters.size) for (const s of setters) add(rel(full), `state:${stateOf(s)}`, lineOf(sf, w));
        else addWrite(rel(full), owner, lineOf(sf, w));
      }
    }
    if (text.includes('useState') && /save/i.test(text)) {
      const sf = tree(full);
      each(sf, n => {
        if (!ts.isVariableDeclaration(n) || !ts.isArrayBindingPattern(n.name) || !n.initializer || !ts.isCallExpression(n.initializer)) return;
        if (!/^(React\.)?useState$/.test(n.initializer.expression.getText(sf))) return;
        const first = n.name.elements[0];
        const state = first && ts.isBindingElement(first) && ts.isIdentifier(first.name) ? first.name.text : '';
        if (saysSaveFailed(state)) add(rel(full), `state:${state}`, lineOf(sf, n));
      });
    }
  }
  /* one hop: who keeps the answer of a function that answers false */
  for (const full of files) {
    const text = read(full);
    if (![...answers].some(name => text.includes(name + '('))) continue;
    const sf = tree(full);
    for (const c of calls(sf, n => answers.has(calleeName(n)))) {
      if (ts.isExpressionStatement(c.parent) || ts.isVoidExpression(c.parent)) continue;
      add(rel(full), `keeps:${calleeName(c)}`, lineOf(sf, c));
    }
  }

  const holdsIn = file => calls(tree(path.join(ROOT, file)), n => ts.isIdentifier(n.expression) && n.expression.text === 'holdPendingSave');
  /** The names that tie a hold to a key. For state:<name> the state and every
   *  const made from it; for write:<owner> and keeps:<callee> the function's
   *  own name (a retry calls the save again). A key with no name of its own,
   *  write:(anonymous) or write:(module), cannot be tied to a hold. */
  const spellings = (sf, key) => {
    const base = key.replace(/#\d+$/, '');
    const name = base.slice(base.indexOf(':') + 1);
    if (name.startsWith('(')) return null;
    const names = new Set([name]);
    if (!base.startsWith('state:')) return names;
    for (let grew = true; grew;) {
      grew = false;
      each(sf, n => {
        if (!ts.isVariableDeclaration(n) || !ts.isIdentifier(n.name) || !n.initializer || names.has(n.name.text)) return;
        let reads = false;
        let makesFunction = false;
        each(n.initializer, c => { if (ts.isIdentifier(c) && names.has(c.text)) reads = true; if (isFunction(c)) makesFunction = true; });
        if (reads && !makesFunction) { names.add(n.name.text); grew = true; }
      });
    }
    return names;
  };
  /** Is THIS key named to the seam? Judged at the hold, one key at a time:
   *  the function that calls holdPendingSave (the innermost one, an effect's
   *  own callback, with the retry it hands over) must spell one of the key's
   *  names, or the hook call it is handed to must list one in its
   *  dependencies. A verdict callback may also publish the failure state and
   *  hold the write on the same branch. The climb stops at that callback.
   *  It used to go on through every
   *  enclosing function, and the outermost is the component or hook that
   *  declares the state, so one hold anywhere in a hook passed for every save
   *  the hook keeps (review of Round 1210, both reviewers; the controls
   *  deadhold and partial hold this). */
  /** Follow direct calls from an identifier handed to a hold. Search the
   *  nearest lexical binding and the retry's body. A callback listed for
   *  useCallback or useEffect dependencies is not a call. */
  const localCallback = identifier => {
    const name = identifier.text;
    for (let scope = identifier.parent; scope; scope = scope.parent) {
      if (isFunction(scope) && scope.parameters.some(p => p.name.getText() === name)) return undefined;
      if (!ts.isBlock(scope) && !ts.isSourceFile(scope)) continue;
      for (const statement of scope.statements) {
        if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) return statement;
        if (!ts.isVariableStatement(statement)) continue;
        const bound = statement.declarationList.declarations.find(row => row.name.getText() === name);
        if (!bound) continue;
        const initializer = bound.initializer;
        if (initializer && isFunction(initializer)) return initializer;
        if (initializer && ts.isCallExpression(initializer) && calleeName(initializer) === 'useCallback'
          && initializer.arguments[0] && isFunction(initializer.arguments[0])) return initializer.arguments[0];
        return undefined;
      }
    }
    return undefined;
  };
  const holdCallsWriter = (retry, names, reached = new Set()) => {
    if (!retry || !ts.isIdentifier(retry)) return false;
    const callback = localCallback(retry);
    if (!callback?.body || reached.has(callback)) return false;
    reached.add(callback);
    const visit = node => {
      if (isFunction(node)) return undefined;
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)
        && (names.has(node.expression.text) || holdCallsWriter(node.expression, names, reached))) return true;
      return ts.forEachChild(node, visit);
    };
    return visit(callback.body) === true;
  };

  const holdsKey = (file, key) => {
    const sf = tree(path.join(ROOT, file));
    const names = spellings(sf, key);
    if (!names) return false;
    const spells = node => { let found = false; each(node, c => { if (ts.isIdentifier(c) && names.has(c.text)) found = true; }); return found; };
    const setters = new Set();
    if (key.startsWith('state:')) each(sf, n => {
      if (!ts.isVariableDeclaration(n) || !ts.isArrayBindingPattern(n.name) || !n.initializer
        || !ts.isCallExpression(n.initializer) || !/^(React\.)?useState$/.test(n.initializer.expression.getText(sf))) return;
      const [state, setter] = n.name.elements;
      if (state && setter && ts.isBindingElement(state) && ts.isBindingElement(setter)
        && state.name.getText(sf) === key.slice(6) && ts.isIdentifier(setter.name)) setters.add(setter.name.text);
    });
    return holdsIn(file).some(h => {
      let fn = h.parent;
      while (fn && !isFunction(fn)) fn = fn.parent;
      if (!fn) return false;
      if (spells(fn) || (key.startsWith('keeps:') && holdCallsWriter(h.arguments[0], names))) return true;
      for (let branch = h; setters.size && branch.parent !== fn; branch = branch.parent) {
        const statement = branch.parent;
        if (!ts.isIfStatement(statement) || statement.thenStatement !== branch || !ts.isBlock(statement.parent)) continue;
        const prior = statement.parent.statements.slice(0, statement.parent.statements.indexOf(statement)).findLast(s =>
          ts.isExpressionStatement(s) && ts.isCallExpression(s.expression)
          && ts.isIdentifier(s.expression.expression) && setters.has(s.expression.expression.text));
        if (prior?.expression.arguments[0]?.getText(sf) === statement.expression.getText(sf)) return true;
      }
      const hook = fn.parent;
      return !!hook && ts.isCallExpression(hook) && hook.arguments.some(a => a !== fn && ts.isArrayLiteralExpression(a) && spells(a));
    });
  };
  /** The keys of an entry that are judged at the hold: its states, one by
   *  one. The write: and keeps: keys of an entry that has a state are the
   *  same refusal seen from the write and ride with the states; an entry with
   *  no state is judged by those keys, one by one. */
  const judged = entry => { const states = entry.keys.filter(k => k.startsWith('state:')); return states.length ? states : entry.keys; };
  const spell = entry => `{ file: '${entry.file}', keys: [${entry.keys.map(k => `'${k}'`).join(', ')}] }`;

  const bad = [];
  const total = [...sites.values()].reduce((s, m) => s + m.size, 0);
  if (total < SITE_FLOOR) {
    bad.push(`only ${total} keys found, under the floor of ${SITE_FLOOR}: the scan is not reading the tree it thinks it is`);
    if (aim.what === 'the floor') aim.fired = true;
  }
  const lists = [['NAMED', NAMED], ['NOTHING_HELD', NOTHING_HELD], ['OWED', OWED]];
  const covered = new Map();
  for (const [listName, list] of lists) {
    for (const entry of list) {
      for (const key of entry.keys) {
        const id = `${entry.file} ${key}`;
        if (covered.has(id)) {
          bad.push(`${id} is on two lists (${covered.get(id)} and ${listName}): one refusal, one answer`);
          if (aim.what === `${id} twice`) aim.fired = true;
        }
        covered.set(id, listName);
        if (!sites.get(entry.file)?.has(key)) {
          bad.push(`${listName} is stale: the scan no longer finds ${key} in ${entry.file}. Delete or correct the entry ${spell(entry)} in scripts/simStorageWrites.mjs`);
          if (aim.what === `${id} gone`) aim.fired = true;
        }
      }
    }
  }
  for (const [file, keys] of sites) {
    for (const [key, line] of keys) {
      if (covered.has(`${file} ${key}`)) continue;
      bad.push(`${file}:${line} ${key} is on no list: a refused save is remembered here. Name it to the seam (holdPendingSave, see UsCareerBoard.tsx) and add it to NAMED, or add it to NOTHING_HELD or OWED with the reason`);
      if (aim.what === `${file} ${key}`) aim.fired = true;
    }
  }
  for (const entry of NAMED) {
    const unheld = judged(entry).filter(k => !holdsKey(entry.file, k));
    if (!unheld.length) continue;
    const holds = holdsIn(entry.file).length;
    bad.push(`NAMED names nothing for ${unheld.join(' and ')}: ${entry.file} has ${holds} holdPendingSave call(s) and none sits in a function that reads it (the state or a const made from it, or the save function by name, in the function's own body or its hook's dependency list), so a reload would throw the refused save away. A hold answers for the save its own function reads, never for the whole file`);
    if (aim.what === `${entry.file} ${entry.keys.join(' + ')}`
      && (CONTROL !== 'unnamed' || holds === 0)
      && (CONTROL !== 'deadhold' || holds > 0)) aim.fired = true;
  }
  for (const entry of OWED) {
    if (!sites.has(entry.file)) continue;
    const keys = judged(entry);
    const held = keys.filter(k => holdsKey(entry.file, k));
    if (!held.length) continue;
    if (held.length === keys.length) {
      bad.push(`OWED is stale: ${entry.file} now names this save to the seam. Delete the entry ${spell(entry)} from OWED in scripts/simStorageWrites.mjs and add it to NAMED (the fix is good, the list is behind)`);
      if (aim.what === `${entry.file} ${entry.keys.join(' + ')}`) aim.fired = true;
      continue;
    }
    const rest = keys.filter(k => !held.includes(k));
    bad.push(`OWED is partly stale: ${entry.file} now names ${held.join(' and ')} to the seam and still does not name ${rest.join(' and ')}. In scripts/simStorageWrites.mjs take only ${held.join(' and ')} out of the entry ${spell(entry)} and give it a NAMED entry of its own; ${rest.join(' and ')} stays in OWED (a hold answers for the save its own function reads, not for the others in the file)`);
    if (aim.what === `${entry.file} partly: ${held.join(' + ')} named, ${rest.join(' + ')} still owed`) aim.fired = true;
  }
  owedTotal = OWED.length;
  const count = list => list.reduce((s, e) => s + e.keys.length, 0);
  if (bad.length) { fail(`${bad.length} remembered refusal(s) without a true answer:`); for (const b of bad) console.log('           ' + b); }
  else ok(`${guardedWrites} guarded writes, ${emptyCatches} with an empty catch; ${total} keys in ${sites.size} files, each on one list: ${count(NAMED)} named to the seam (${NAMED.length} entry), ${count(NOTHING_HELD)} with nothing held (${NOTHING_HELD.length} entries), ${count(OWED)} owed (${OWED.length} entries)`);
  for (const entry of OWED) console.log(`           owed: ${entry.file} [${entry.keys.join(', ')}], owner ${entry.owner}, listed ${entry.listed}`);
}

const AIMED = ['unnamed', 'newsite', 'stale', 'deadhold', 'nativeunlink', 'classic-nba-hold', 'aussie-hold', 'soccer-draft-unlink', 'partial', 'second', 'twolists', 'gone', 'floor'].includes(CONTROL);
const CONSENT_AIMED = ['rawconsent', 'shadowseam', 'seamraw'].includes(CONTROL);
if (CONTROL === 'sessionseamraw' && !sessionControlFired) {
  console.log('\nsimStorageWrites: the session seam control missed the Full XI selection writer');
  process.exit(3);
}
if (CONSENT_AIMED && !consentControlFired) {
  console.log(`\nsimStorageWrites (control ${CONTROL}): DID NOT FIRE. Section 1 never rejected the consent writer, so other failures prove nothing`);
  process.exit(3);
}
if (AIMED && !aim.fired) {
  console.log(`\nsimStorageWrites (control ${CONTROL}): DID NOT FIRE. Section 7 never named ${aim.what}, so its green proves nothing (${failures} failed for another reason)`);
  process.exit(3);
}
console.log(`\nsimStorageWrites${CONTROL ? ` (control ${CONTROL})` : ''}: ${failures === 0 ? 'all green' : failures + ' failed'}${AIMED ? `, the control FIRED on ${aim.what}` : ''}${CONSENT_AIMED ? ', the control FIRED on the consent writer' : ''} (owed: ${owedTotal})`);
process.exit(failures ? 1 : 0);
