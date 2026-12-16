import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
const ARCHIVED_INVERSE_MODULES = [
  'careerAwardGenerations1318', 'careerAwardsNight1172', 'usRival1313Inverse', 'usClutch1569Inverse',
  'careerDeckFair1327', 'careerWorldTruth1329', 'careerSoccerDeck1334', 'careerSoccerMorale1523',
  'careerSoccerOwner1524', 'careerSoccerAwards1525',
];
const FIXTURES = 'scripts/data/careerLeagueWorldSaves1100.json';
export const ROOT = process.cwd();
export const BASE = '934c29d949fceb8ed29e30f11cfd26d5e48bec57';
export const CERTIFIED = '1387282d8b71dfd560785afc586867d438697216';
export const NOW = 1791658800000;
export const OUT = path.resolve(process.env.CAREER_PRESS_MARKET_OUT || 'career-press-market-artifacts');
const archivedFiles = new Map();
function archivedSource(ref, file) {
  const key = ref + ':' + file;
  if (!archivedFiles.has(key)) archivedFiles.set(key, execFileSync('git', ['show', key], { cwd: ROOT, maxBuffer: 30 * 1024 * 1024 }));
  return archivedFiles.get(key);
}
export function pressMarketCareerFixtures(ref) {
  const bytes = ref ? archivedSource(ref, FIXTURES) : fs.readFileSync(path.join(ROOT, FIXTURES));
  return JSON.parse(bytes.toString('utf8')).saves;
}

let archivedInverses;
function historicalInverses() {
  archivedInverses ??= loadHistoricalInverses();
  return archivedInverses;
}

// Resolve the historical helper imports together so the archived engine never
// runs through the inverse tables from the current checkout.
async function loadHistoricalInverses() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'press-market-inverses-'));
  const files = [];
  const pins = [];
  try {
    for (const name of ARCHIVED_INVERSE_MODULES) {
      const file = 'scripts/lib/' + name + '.mjs';
      const bytes = archivedSource(CERTIFIED, file);
      const target = path.join(directory, name + '.mjs');
      fs.writeFileSync(target, bytes);
      files.push(target);
      pins.push({ file, sha256: sha(bytes) });
    }
    const load = name => import(pathToFileURL(path.join(directory, name + '.mjs')).href);
    const modules = await Promise.all([
      load('careerAwardGenerations1318'), load('usRival1313Inverse'), load('usClutch1569Inverse'),
      load('careerDeckFair1327'), load('careerWorldTruth1329'), load('careerSoccerDeck1334'),
    ]);
    return { ...Object.assign({}, ...modules), pins };
  } finally {
    for (const file of files) fs.unlinkSync(file);
    fs.rmdirSync(directory);
  }
}
export const sha=v=>createHash('sha256').update(v).digest('hex');
export const copy=v=>JSON.parse(JSON.stringify(v));
export const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:30*1024*1024}).trim();
export function seeded(seed,fn){const random=Math.random,now=Date.now;let n=seed>>>0;const draws=[];Math.random=()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);const v=((t^t>>>14)>>>0)/4294967296;draws.push(v);return v;};Date.now=()=>NOW;try{return{value:fn(),draws};}finally{Math.random=random;Date.now=now;}}
const sports="export {NFL_CAREER_SPORT} from './src/lib/nflCareerSport';export {NBA_CAREER_SPORT} from './src/lib/nbaCareerSport';export {MLB_CAREER_SPORT} from './src/lib/mlbCareerSport';export {NHL_CAREER_SPORT} from './src/lib/nhlCareerSport';export {defaultAppearance} from './src/lib/soccerCareerAppearance';";
const common="export * as engine from './src/lib/soccerCareerEngine';"+sports;
const extras="export * as press from './src/lib/soccerCareerPress';export * as market from './src/lib/usCareerMarket';export * as extension from './src/lib/usCareerExtension';export * as fa from './src/lib/usCareerFreeAgency';export * as moments from './src/components/soccer-career/careerMoments';export * as summer from './src/lib/usCareerSummer';export * as retirement from './src/lib/usCareerRetirementFlow';export * as social from './src/lib/careerSocial';";
export async function bundlePressMarket({ source = 'current', patches = [], browser = false } = {}) {
  assert(['base', 'certified', 'current'].includes(source));
  assert(!browser || source === 'current', 'The browser oracle uses the current source.');
  const original = source === 'base';
  const ref = original ? BASE : source === 'certified' ? CERTIFIED : undefined;
  const inverses = source === 'certified' ? await historicalInverses() : null;
  const soccerDeck = [], deckFair = [], worldTruth = [], loaded = [], faults = [], usRival1313Rows = [], clutch1569Rows = [];
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'press-market-'));
  const file = path.join(temp, 'engine.cjs');
  try {
    const result = await build({
      stdin: { contents: common + (original ? '' : extras), resolveDir: ROOT, loader: 'ts' },
      bundle: true, format: browser ? 'iife' : 'cjs', globalName: browser ? 'PressMarketOracle' : undefined,
      platform: browser ? 'browser' : 'node', outfile: browser ? undefined : file, write: !browser,
      alias: { '@': path.join(ROOT, 'src') },
      define: { 'import.meta.env': '{"PROD":true,"DEV":false}' },
      jsx: 'automatic', loader: { '.css': 'empty', '.svg': 'empty', '.png': 'empty', '.jpg': 'empty', '.webp': 'empty' },
      logLevel: 'error',
      plugins: [{ name: 'held-source', setup(b) {
        b.onLoad({ filter: /\.(ts|tsx|json)$/ }, args => {
          const rel = path.relative(ROOT, args.path).replaceAll('\\', '/');
          if (!rel.startsWith('src/')) return;
          const raw = ref ? archivedSource(ref, rel) : fs.readFileSync(args.path);
          let contents = raw.toString('utf8').replaceAll('\r\n', '\n');
          if (inverses) {
            contents = inverses.inverseDeckFair(rel, inverses.inverseWorldTruth(rel, inverses.inverseSoccerDeck(rel, contents, soccerDeck), worldTruth), deckFair);
            if (rel === 'src/lib/soccerCareerEngine.ts') {
              const rows = [];
              contents = inverses.inverseAwardGenerations(rel, contents, rows);
              assert.deepEqual(rows.map(row => row.addition), inverses.AWARD_GENERATIONS_ADDITIONS, 'All award generations were restored in order.');
            }
            contents = inverses.inverseUsRival1313(rel, inverses.inverseClutch1569(rel, contents, clutch1569Rows), usRival1313Rows);
          }
          for (const patch of patches.filter(p => p.file === rel)) {
            assert.equal(contents.split(patch.from).length, 2, 'Unique copied source anchor: ' + patch.id);
            const before = sha(contents);
            contents = contents.replace(patch.from, () => patch.to);
            assert.notEqual(sha(contents), before, 'Effective copied source fault');
            faults.push({ id: patch.id, file: rel, before, after: sha(contents) });
          }
          loaded.push({ file: rel, rawSha256: sha(raw), compiledSha256: sha(contents), original, sourceRef: ref ?? null });
          return { contents, loader: rel.endsWith('.json') ? 'json' : rel.endsWith('.tsx') ? 'tsx' : 'ts' };
        });
      } }],
    });
    if (inverses) {
      const rivalEngines = ['src/lib/mlbMyCareer.ts', 'src/lib/nhlMyCareer.ts'];
      assert.deepEqual(rivalEngines.filter(file => usRival1313Rows.includes(file)), rivalEngines, 'Round 1313 reached both baseball and hockey.');
      assert.deepEqual(inverses.CLUTCH_1569_FILES.filter(file => clutch1569Rows.includes(file)), inverses.CLUTCH_1569_FILES, 'Round 1569 reached the shared note and every engine.');
      assert.deepEqual(deckFair.map(row => row.addition), inverses.DECK_FAIR_ADDITIONS, 'Round 1327 was restored in order.');
      assert.equal(inverses.worldTruthReceiptProblem(worldTruth), '', 'Round 1329 was restored in order.');
      assert.equal(inverses.soccerDeckReceiptProblem(soccerDeck), '', 'Round 1334 was restored in order.');
    }
    assert.equal(faults.length, patches.length, 'Every requested fault reached actual compiled source');
    const value = browser ? result.outputFiles[0].text : createRequire(path.join(ROOT, 'package.json'))(file);
    return { value, loaded, faults, inversePins: inverses?.pins ?? [] };
  } finally {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(temp);
  }
}
export const sportList=B=>[B.NFL_CAREER_SPORT,B.NBA_CAREER_SPORT,B.MLB_CAREER_SPORT,B.NHL_CAREER_SPORT];
export function soccerFixture(B, fixtures = pressMarketCareerFixtures()){const recorded=fixtures.find(v=>v.id==='ere'&&v.kind==='player');assert(recorded);const c=B.engine.repairCareer(copy(recorded.state));c.phase='playing';c.pendingSummary=null;c.pendingBallonDor=null;c.seasonMoments=null;c.position='ST';c.overall=94;c.shooting=94;c.pace=90;c.dribbling=90;c.physical=88;c.popularity=50;c.morale=70;c.contractYearsLeft=4;c.matchFixBanned=0;c.prisonSeasons=0;c.loan=null;delete c.pressRoom;const row=c.seasons.filter(s=>s.type==='playing').at(-1);Object.assign(row,{apps:28,goals:14,assists:6,rating:7,injury:null,injurySevere:false});return c;}
export function usFixture(B,sport,years){const c=seeded(810,()=>sport.startCareer('Market Player',sport.create.defaultPos,sport.create.archetypes[sport.create.defaultPos][0],Math.random,B.defaultAppearance(),sport.create.eras[0].id)).value;c.contractYears=years;c.ovr=94;c.pot=Math.max(94,c.pot);c.age=24;c.salary=Math.max(1,c.salary);c.netWorth=2;c.role='starter';c.health=100;delete c.summer;delete c.retirement;return{c,phase:'season',teamQuality:75,coach:null};}
export function usPlayedSave(B,sport,input){const c=copy(input.c),tq=input.teamQuality;const camp=sport.campBattle(c,tq,Math.random),played=sport.simSeason(c,tq,Math.random);sport.progress(c,Math.random);c.headlines=B.social.pushHeadlines(c.headlines,sport.headlinesFor(c,played.line));assert(!sport.shouldRetire(c),'Young actual fixture does not retire');const event=B.summer.startSummer(c,sport,Math.random,B.retirement.talkDeckFilter(c,sport.hall));const quality=event?tq:sport.rollTeamQuality(tq,Math.random);return{save:{c,phase:event?'event':'season',teamQuality:quality,coach:null},camp,line:played.line,eventId:event?.id??null};}
export function sourceReceipt(files){const result=[];for(const file of files){const bytes=fs.readFileSync(file);result.push({file,sha256:sha(bytes)});}return result;}
export function writeEvidence(name,value){fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,name),JSON.stringify(value,null,2));return name;}