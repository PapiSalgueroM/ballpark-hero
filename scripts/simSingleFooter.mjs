/**
 * Round 313 harness: exactly one footer, the global one.
 *
 * Round 49 put ONE footer on every page, rendered once in App.tsx after the
 * routes. GameShell then grew its own copy inside the content column, six
 * quiz boards and the Records page kept theirs, and every page drawn through
 * any of them stacked two full footers, disclaimer and all, which Anthony
 * screenshotted on 2026-08-28. The rendered proof at the time: 2 footer
 * elements and the disclaimer twice in the live DOM of /soccer-grid.
 *
 * The rule this holds: the ONLY file in src that renders <Footer /> is
 * App.tsx, and the only file that may import it is App.tsx (the component's
 * own file defines it). Count rendered JSX in production sources. A regex in
 * a test, a test mount, or the old example in GameShell are not page renders.
 *
 * NEGATIVE CONTROL: FOOTER_CONTROL=double appends a Footer render to the
 * GameShell source in memory; the scan must report it.
 *
 * Run: node scripts/simSingleFooter.mjs
 */
import fs from 'node:fs';
import ts from 'typescript';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const fail = m => { failures += 1; console.error('  FAIL: ' + m); };
const CONTROL = process.env.FOOTER_CONTROL || '';
if (CONTROL && CONTROL !== 'double') { console.error(`FOOTER_CONTROL=${CONTROL} is not a control this harness knows`); process.exit(1); }

const files = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true })
  .map(String)
  .filter(f => /\.(ts|tsx)$/.test(f) && !/\.(test|spec)\.tsx?$/.test(f));

function footerUses(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  let hits = 0;
  let imported = false;
  const footer = node => ts.isJsxSelfClosingElement(node) && node.tagName.getText(tree) === 'Footer';
  function visit(node) {
    // Soccer controls and the ordinary footer occupy the same slot. Only
    // merge two direct alternatives, never siblings or independent checks.
    if (ts.isConditionalExpression(node) && footer(node.whenTrue) && footer(node.whenFalse)) hits--;
    if (footer(node) || (ts.isJsxOpeningElement(node) && node.tagName.getText(tree) === 'Footer')) hits++;
    if (ts.isImportDeclaration(node) && node.moduleSpecifier.text === '@/components/game/Footer') imported = true;
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return { hits, imported };
}

let renders = 0;
let planted = false;
for (const f of files) {
  const rel = f.replaceAll('\\', '/');
  let text = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
  if (CONTROL === 'double' && rel === 'components/game/GameShell.tsx') {
    const before = text;
    text += '\nconst Doubled = () => <Footer />;\n';
    if (text === before) { console.error('control changed nothing'); process.exit(1); }
    console.log('   NEGATIVE CONTROL ON: a Footer render appended to GameShell in memory, the scan must report it');
  }
  if (!text.includes('Footer') && rel !== 'App.tsx') continue;
  const isFooterItself = rel === 'components/game/Footer.tsx';
  const isApp = rel === 'App.tsx';
  const { hits: renderHits, imported } = footerUses(rel, text);
  if (renderHits && !isApp && !isFooterItself) {
    if (rel === 'components/game/GameShell.tsx' && renderHits === 1) planted = true;
    fail(`${rel} renders <Footer /> (${renderHits}x); the one global footer lives in App.tsx`);
  }
  if (isApp) renders += renderHits;
  if (!isApp && !isFooterItself && imported) {
    fail(`${rel} imports the Footer component; only App.tsx may`);
  }
}
if (renders !== 1) fail(`App.tsx renders <Footer /> ${renders} times; exactly once is the rule`);
console.log(`   ${files.length} production files scanned, ${renders} global footer slot(s)`);
console.log(`   the import ban held: no file outside App.tsx pulls the Footer component in`);

console.log('');
if (CONTROL === 'double') {
  if (failures === 1 && planted) { console.log(`simSingleFooter control: green. The planted render was reported (${failures} finding).`); process.exit(0); }
  console.error('simSingleFooter control: RED. A planted Footer render went unreported.'); process.exit(1);
}
if (failures > 0) { console.error(`simSingleFooter: ${failures} failure${failures === 1 ? '' : 's'}`); process.exit(1); }
console.log('   teeth: JSX scan, render site pinned to App.tsx, imports banned everywhere else');
console.log('simSingleFooter: green. One footer, rendered once, on every page.');
