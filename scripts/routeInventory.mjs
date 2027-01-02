/** Run with Node 24. The registry is data only. The router is parsed without loading pages. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { CATEGORIES } from '../src/data/gameRegistry.ts';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const router = readFileSync(resolve(root, 'src/App.tsx'), 'utf8');
const source = ts.createSourceFile('App.tsx', router, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const games = new Map();
for (const cat of CATEGORIES) for (const game of cat.games) {
  assert(!games.has(game.path), 'Duplicate in registry ' + game.path);
  games.set(game.path, { ...game, category: cat.title });
}
const extra = new Map([
  ['/guess-nfl-team', 'Pro Football'], ['/shirt-number', 'Soccer'], ['/football-timeline', 'Soccer'],
  ['/higher-lower-transfers', 'Soccer'], ['/pack-battle', 'Soccer'],
]);
const routes = [];
function walk(node) {
  if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && node.tagName.getText() === 'Route') {
    const attrs = Object.fromEntries(node.attributes.properties.filter(ts.isJsxAttribute).map(p => [p.name.getText(), p.initializer]));
    assert(attrs.path && ts.isStringLiteral(attrs.path), 'Review a dynamic or nested route');
    const path = attrs.path.text;
    const element = attrs.element.expression.getText();
    const component = element.match(/^<(\w+)/)?.[1];
    assert(component, 'Review route ' + path);
    const redirect = component === 'Navigate' ? element.match(/to="([^"]+)"/)?.[1] : '';
    const entry = router.match(new RegExp('const ' + component + ' = [^\\n]*?import\\("\\./([^"]+)"\\)'))?.[1];
    const file = entry && ['.tsx','.ts','/index.tsx'].map(end=>'src/'+entry+end).find(f=>existsSync(resolve(root,f)));
    const game = games.get(path);
    const kind = redirect ? 'Redirect' : game ? 'Listed' : extra.has(path) ? 'Direct' :
      component === 'GridArchive' ? 'Archive' : component === 'SportHub' ? 'Hub' : 'Other';
    routes.push({path, component, kind, category: game?.category ?? extra.get(path) ?? '',
      name: game?.label ?? component, daily: game?.daily ?? false, file, redirect, line: source.getLineAndCharacterOfPosition(node.getStart()).line+1});
  }
  ts.forEachChild(node,walk);
}
walk(source);
const unique = new Set(routes.map(r=>r.path));
assert.equal(unique.size, routes.length, 'Duplicate route');
for (const path of [...games.keys(), ...extra.keys()]) assert(unique.has(path), 'Missing route ' + path);
const count = kind => routes.filter(r=>r.kind===kind).length;
assert.equal(count('Listed'),games.size);
const md = [
  '# Route inventory', '',
  routes.length+' routes · '+games.size+' listed games · '+count('Direct')+' additional direct game paths · '+count('Archive')+' archives · '+count('Redirect')+' redirects.',
  '', 'Source inventory for the [roadmap](../IMPLEMENTATION-ROADMAP.md). A page entry confirms a route binding only. Keep every game’s entry, play, results, replay, save recovery and phone and desktop checks open until covered by named evidence. Track query variants separately, including both Career Hub jobs. Daily means the registry explicitly sets its daily flag.',
  '', 'Regenerate with node scripts/routeInventory.mjs. The direct-game list is reviewed manually. Inspect new Other routes for variants.', '',
  '| Path | Entry | Type | Category | Daily flag | Module or destination |',
  '|---|---|---|---|---|---|',
  ...routes.map(r=>'| ['+r.path+'](../../src/App.tsx#L'+r.line+') | '+r.name+' | '+r.kind+' | '+r.category+' | '+(r.daily?'Yes':'')+' | '+
    (r.redirect || (r.file ? '['+r.file+'](../../'+r.file+')' : r.component))+' |'), ''
].join('\n');
const file = resolve(root, 'docs/roadmap/routes.md');
if(process.argv.includes('--check')) assert.equal(readFileSync(file, 'utf8'),md,'Regenerate the inventory');
else writeFileSync(file, md);
if(process.argv.includes('--export')) writeFileSync(process.argv[process.argv.indexOf('--export')+1], JSON.stringify(routes));
console.log(md.split('\n')[2]);
