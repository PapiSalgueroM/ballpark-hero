// Remote gameplay proof. The base is compiled from its original Git sources.
import './lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { build } from 'esbuild';
/* Release BB: Rounds 1280 to 1282 and 1318 keep the made up Ballon d'Or rivals in a saved pool on purpose, which this
   base pinned comparison cannot know about. Every copy compared with the base takes them out, as the history
   harnesses do: scripts/lib/careerAwardGenerations1318.mjs. */
import { inverseAwardGenerations, AWARD_GENERATIONS_ADDITIONS } from './lib/careerAwardGenerations1318.mjs';
/* Round 1327: the event deck draws on a keyed stream and the paper picks by weight, so a season makes other global draws from its paper on. Every non original bundle takes that out first, before Release BB rows (scripts/lib/careerDeckFair1327.mjs), every row once, in order. */
import { inverseDeckFair, DECK_FAIR_ADDITIONS } from './lib/careerDeckFair1327.mjs';
/* Round 1329: the world truth round (the month award, the phone's world, the quiz, the International panel) comes out first, in front of Round 1327, from every non original bundle (scripts/lib/careerWorldTruth1329.mjs). */
import { inverseWorldTruth, worldTruthReceiptProblem } from './lib/careerWorldTruth1329.mjs';
/* Round 1334: the soccer deck's three engine lines come out first, in front of Round 1329 (scripts/lib/careerSoccerDeck1334.mjs), every row once, in order. */
import { inverseSoccerDeck, soccerDeckReceiptProblem } from './lib/careerSoccerDeck1334.mjs';
import { inverseProgrammePool, programmePoolReceiptProblem, inverseProgrammePlayingSizes, programmePlayingSizeReceiptProblem } from './lib/careerProgrammePoolAttribution.mjs';
assert(process.env.CI, 'Programme checks run on remote CI');
const root=process.cwd(),out=process.env.CAREER_PROGRAMME_OUT?path.resolve(process.env.CAREER_PROGRAMME_OUT):path.join(root,'career-programme-artifacts');fs.mkdirSync(out,{recursive:true});
const rewardControl=process.env.PROGRAMME_REWARD_CONTROL||'';assert(['','overwrite'].includes(rewardControl),'Unknown or combined Programme reward control');
const attributionControl=process.env.PROGRAMME_ATTRIBUTION_CONTROL||'';assert(['','modern-pool','modern-opening','modern-sizes'].includes(attributionControl),'Unknown Programme attribution control');assert(!(rewardControl&&attributionControl),'Programme controls run separately');
const base='2f1919478db9e3a0f13b8f8b34373756944459c1',baseTree='877ae7877f37ddeb6e57385bed8ee4da7f95f108';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:20*1024*1024}).trim();
assert.equal(git('rev-parse',base+'^{tree}'),baseTree);
const copy=v=>JSON.parse(JSON.stringify(v)),sha=v=>createHash('sha256').update(v).digest('hex');
const report={head:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),base,baseTree,neutral:[],modernNeutral:[],poolAttribution:[],playingSizeAttribution:[],armRoles:{original:'pinned original Git',current:'inherited current-league opening on',compatibility:'inherited current-league opening off','historical-opening-on':'owned pool and live playing-size semantics inverse plus inherited historical inverses','historical-opening-off':'owned pool and live playing-size semantics inverse plus inherited historical inverses and opening off','pristine-opening-on':'actual production source','pristine-opening-off':'actual production source with only declared C control or opening off'},fleets:[],controls:[],loaded:[],rewardCorrections:[]};
const rewardAnchor='for (const key of ["pace", "shooting", "passing", "dribbling", "defending", "physical", "reflexes"] as const) bump(s, key, 1);';
const rewardFault='s.statBoostNextSeason = { pace: 1, shooting: 1, passing: 1, dribbling: 1, defending: 1, physical: 1 };';
let rewardEdit=null;
function seeded(seed,fn){const random=Math.random,now=Date.now;let n=seed>>>0;const draws=[];Math.random=()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);const v=((t^t>>>14)>>>0)/4294967296;draws.push(v);return v;};Date.now=()=>1791586800000;try{return{value:fn(),draws};}finally{Math.random=random;Date.now=now;}}
// The two revisions below have different season rules. The first must
// still reproduce the original before the current game gets its own test.
// Resolve blobs from each pinned tree. Identical files avoid a git show
// process, but a modified working file can never supply reference bytes.
function revision(commit, tree, label) {
  assert.equal(git('rev-parse', commit + '^{tree}'), tree);
  const treeRows = git('ls-tree', '-r', commit, '--', 'src').split('\n');
  const objects = new Map(treeRows.map(row => {
    const [stat, file] = row.split('\t');
    return [file, stat.split(' ')[2]];
  }));
  const cache = new Map();
  return { commit, label, read(file, path) {
    if (!cache.has(file)) {
      const expected = objects.get(file);
      assert(expected, label + ' missing source: ' + file);
      const disk = fs.readFileSync(path);
      const oid = bytes => createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
      const bytes = oid(disk) === expected ? disk
        : execFileSync('git', ['cat-file', 'blob', expected], { maxBuffer: 20 * 1024 * 1024 });
      assert.equal(oid(bytes), expected, label + ': ' + file);
      cache.set(file, bytes);
    }
    return cache.get(file);
  }};
}
const recorded = revision('c176be815dc4af57dfd7185a485e28357aa0d41e', 'ed8df22d172568a61506fc9448414a5c86f58e80', 'recorded');
const integrated = revision('c3912a4d0861bd0fb75cf89ab6842c81aac02ba5', '9d22c5b58d544704dc995f52af9979b4b33819bf', 'integrated');
assert.equal(git('rev-parse', recorded.commit + ':scripts/simCareerProgramme.mjs'), '8fc310dc1fb18fb1a5ab8c75c45b59bee36895c1');
git('diff', '--exit-code', recorded.commit, '--', 'scripts/data/careerLeagueWorldSaves1100.json', 'scripts/data/careerChanceActions1197.json');
report.references = { recorded: recorded.commit, integrated: integrated.commit };
async function bundle(original=false,compatibility=false,historicalPool=false,pristine=false,reference=null){const folder=fs.mkdtempSync(path.join(os.tmpdir(),'programme-')),file=path.join(folder,'engine.cjs'),loaded=[],worldTruth=[],soccerDeck=[],pool=[],playingSizes=[];
  const mode=original?'original':pristine?(compatibility?'pristine-opening-off':'pristine-opening-on'):historicalPool?(compatibility?'historical-opening-off':'historical-opening-on'):compatibility?'compatibility':'current';
  const arm = reference ? reference.label + '-' + mode : mode;
  if (reference) report.armRoles[arm] = reference.commit + ' ' + report.armRoles[mode];
  const normalizePool=historicalPool||(pristine&&compatibility&&attributionControl==='modern-pool'),normalizePlayingSizes=historicalPool||(pristine&&compatibility&&attributionControl==='modern-sizes');
  const contents=pristine?"export * as engine from './src/lib/soccerCareerEngine';export * as pool from './src/data/soccerCareerClubPool';export * as league from './src/lib/soccerCareerLeague';export * as format from './src/data/leagueFormat';export * as derby from './src/lib/soccerCareerDerby';":"export * as engine from './src/lib/soccerCareerEngine';"+(original?'':"export * as programme from './src/lib/soccerCareerProgramme'; export * as us from './src/lib/usCareerProgramme'; export * as cups from './src/lib/soccerSeasonCompetitions'; export * as squad from './src/lib/soccerClubSquad'; export {NFL_CAREER_SPORT} from './src/lib/nflCareerSport'; export {NBA_CAREER_SPORT} from './src/lib/nbaCareerSport'; export {MLB_CAREER_SPORT} from './src/lib/mlbCareerSport'; export {NHL_CAREER_SPORT} from './src/lib/nhlCareerSport'; export {defaultAppearance} from './src/lib/soccerCareerAppearance';");
  await build({stdin:{contents,resolveDir:root,loader:'ts',...(pristine?{sourcefile:'sc-programme-modern-entry.ts'}:{})},bundle:true,format:'cjs',platform:'node',outfile:file,alias:{'@':path.join(root,'src')},define:{'import.meta.env':'{"PROD":true,"DEV":false}'},loader:{'.css':'empty','.svg':'empty','.png':'empty','.jpg':'empty','.webp':'empty'},logLevel:'error',plugins:[{name:'original-source',setup(b){b.onLoad({filter:/\.(ts|tsx|json)$/},args=>{const rel=path.relative(root,args.path).replaceAll('\\','/');if(!rel.startsWith('src/'))return;const bytes=reference?reference.read(rel,args.path):original?execFileSync('git',['show',base+':'+rel],{maxBuffer:20*1024*1024}):fs.readFileSync(args.path);let contents=bytes.toString('utf8');if(normalizePool)contents=inverseProgrammePool(rel,contents,pool);if(normalizePlayingSizes)contents=inverseProgrammePlayingSizes(rel,contents,playingSizes);if(!original&&!pristine)contents=inverseWorldTruth(rel,inverseSoccerDeck(rel,contents,soccerDeck),worldTruth);if(!original&&!pristine&&rel==='src/lib/soccerCareerEngine.ts'){const rows=[],deckFair=[];contents=inverseAwardGenerations(rel,inverseDeckFair(rel,contents,deckFair),rows);assert.deepEqual(deckFair.map(row=>row.addition),DECK_FAIR_ADDITIONS,'Round 1327 came out of the engine once, in order');assert.deepEqual(rows.map(row=>row.addition),AWARD_GENERATIONS_ADDITIONS,'Release BB: the award generations of Rounds 1280 to 1282 and 1318 are taken out of every copy compared with the base, once each in order');}if(compatibility&&!(pristine&&attributionControl==='modern-opening')&&rel==='src/lib/soccerCareerEngine.ts'){assert.equal(contents.split('includeOpening: true,').length,2,'Unique opt-in compatibility anchor');contents=contents.replace('includeOpening: true,','includeOpening: false,');}if(rewardControl&&!reference&&!original&&!compatibility&&!historicalPool&&!pristine&&rel==='src/lib/soccerCareerLife.ts'){assert.equal(contents.split(rewardAnchor).length,2,'Unique actual additive reward anchor');assert.equal(rewardEdit,null,'Only B Life is changed once');fs.writeFileSync(path.join(out,'reward-source.before.ts'),bytes);contents=contents.replace(rewardAnchor,rewardFault);assert.notEqual(sha(contents),sha(bytes),'Effective Programme reward source edit');fs.writeFileSync(path.join(out,'reward-source.overwrite.ts'),contents);rewardEdit={mode:rewardControl,scope:'B-only',file:rel,anchor:rewardAnchor,replacement:rewardFault,beforeSourcePath:'reward-source.before.ts',faultSourcePath:'reward-source.overwrite.ts',beforeSha256:sha(bytes),afterSha256:sha(contents),candidateAfterSha256:sha(fs.readFileSync(args.path)),effective:true};assert.equal(rewardEdit.candidateAfterSha256,rewardEdit.beforeSha256,'Actual Life source remains held');}loaded.push({file:rel,sha256:sha(bytes),compiledSha256:sha(contents),original,compatibility,historicalPool,pristine,arm});return{contents,loader:rel.endsWith('.json')?'json':rel.endsWith('.tsx')?'tsx':'ts'};});}}]});
  fs.copyFileSync(file,path.join(out,arm+'-engine.cjs'));fs.writeFileSync(path.join(out,arm+'-loaded.json'),JSON.stringify(loaded,null,2));fs.writeFileSync(path.join(out,arm+'-binding.json'),JSON.stringify({arm,role:report.armRoles[arm],original,compatibility,historicalPool,pristine,attributionControl,poolNormalized:normalizePool,playingSizesNormalized:normalizePlayingSizes,openingOffApplied:compatibility&&!(pristine&&attributionControl==='modern-opening'),compiledSHA256:sha(fs.readFileSync(file)),loadedSources:arm+'-loaded.json'},null,2));if(normalizePool){assert.equal(programmePoolReceiptProblem(pool),'');const receipt={arm,attributionControl,receipts:pool,wholeSourceForwardRestored:true};report.poolAttribution.push(receipt);fs.writeFileSync(path.join(out,arm+'-pool-attribution.json'),JSON.stringify(receipt,null,2));}else assert.equal(pool.length,0);if(normalizePlayingSizes){assert.equal(programmePlayingSizeReceiptProblem(playingSizes),'');const receipt={arm,attributionControl,receipts:playingSizes,wholeSourceForwardRestored:true};report.playingSizeAttribution.push(receipt);fs.writeFileSync(path.join(out,arm+'-playing-size-attribution.json'),JSON.stringify(receipt,null,2));}else assert.equal(playingSizes.length,0);
  if(arm==='current'){if(rewardControl){assert(rewardEdit,'Actual B reward source control must fire');rewardEdit.compiledB={file:'current-engine.cjs',sha256:sha(fs.readFileSync(file))};rewardEdit.loadedSourcesPath='current-loaded.json';fs.writeFileSync(path.join(out,'reward-control.json'),JSON.stringify(rewardEdit,null,2));console.log('Effective Programme reward source control: overwrite; sha256='+rewardEdit.afterSha256+'.');}}
  try{if(!original&&!pristine)assert.equal(worldTruthReceiptProblem(worldTruth),'','Round 1329 came out of every bundled file of the tree once, in order');if(!original&&!pristine)assert.equal(soccerDeckReceiptProblem(soccerDeck),'','Round 1334 came out of every bundled file of the tree once, in order');const value=createRequire(path.join(root,'package.json'))(file);report.loaded.push(...loaded);return value;}finally{fs.rmSync(folder,{recursive:true,force:true});}}
const A=await bundle(true),B=await bundle(),C=await bundle(false,true),HOn=await bundle(false,false,true),HOff=await bundle(false,true,true),POn=await bundle(false,false,false,true),POff=await bundle(false,true,false,true),saved=JSON.parse(fs.readFileSync('scripts/data/careerLeagueWorldSaves1100.json','utf8')).saves.filter(v=>v.kind==='player');
function withoutOpening(value){const normalized=copy(value);let removed=0;for(const row of [...(normalized.seasons??[]),normalized.pendingSummary].filter(Boolean)){if(row.cupRun?.opening){delete row.cupRun.opening;removed++;}}return{normalized,removed};}
// Do not apply new qualification, ballot or contract rules to the old
// recording. Both opening switches and both league inputs are exercised.
const recordedB = await bundle(false, false, false, false, recorded);
{
  const B = recordedB;
  const C = await bundle(false, true, false, false, recorded);
  const HOn = await bundle(false, false, true, false, recorded);
  const HOff = await bundle(false, true, true, false, recorded);
for(const fixture of saved)for(let seed=1;seed<=10;seed++){const input=copy(fixture.state),before=copy(input);const a=seeded(seed,()=>A.engine.advanceProSeason(copy(input),A.engine.FALLBACK_CLUBS)),b=seeded(seed,()=>B.engine.advanceProSeason(copy(input),B.engine.FALLBACK_CLUBS)),c=seeded(seed,()=>C.engine.advanceProSeason(copy(input),C.engine.FALLBACK_CLUBS)),historicalOn=seeded(seed,()=>HOn.engine.advanceProSeason(copy(input),HOn.engine.FALLBACK_CLUBS)),historicalOff=seeded(seed,()=>HOff.engine.advanceProSeason(copy(input),HOff.engine.FALLBACK_CLUBS));const actual=withoutOpening(b.value),compatible=withoutOpening(c.value),historicalActual=withoutOpening(historicalOn.value),historicalCompatible=withoutOpening(historicalOff.value);const file='neutral-'+fixture.id+'-'+seed+'.json';fs.writeFileSync(path.join(out,file),JSON.stringify({input,before,original:a,current:b,compatibility:c,historicalOpeningOn:historicalOn,historicalOpeningOff:historicalOff,openingFields:actual.removed},null,2));
  assert.deepEqual(historicalOff,a,'Historical pool and playing-size attribution preserves full original season and RNG');assert.deepEqual(historicalActual.normalized,historicalCompatible.normalized,'Historical pool arm only adds saved opening ties');assert.deepEqual(historicalOn.draws,a.draws,'Historical opening tie preserves original global RNG');assert.deepEqual(actual.normalized,compatible.normalized,'Actual product only adds saved opening ties');assert.deepEqual(b.draws,a.draws,'Opening tie preserves original global RNG');assert.deepEqual(b.draws,c.draws,'Inherited current-league opening pair preserves full global RNG');assert.deepEqual(input,before);report.neutral.push({id:fixture.id,seed,file,output:sha(JSON.stringify(a.value)),draws:sha(JSON.stringify(a.draws)),drawCount:a.draws.length,openingFields:actual.removed,historicalOpeningFields:historicalActual.removed,historicalPoolAttributed:true,historicalPlayingSizesAttributed:true,inheritedCurrentLeaguePair:true});}
assert.equal(report.neutral.length,50);assert(report.neutral.every(v=>v.drawCount>0));
}
// Opening ties now carry a shot log. Keep the original opening-only
// assertion, then independently require the live output to match the
// recorded game with that log enabled, including the full draw vector.
const highlights = revision('8ae2ef355e8c5d0c3e2ad68dd3d94937ba3f28eb',
  'b61a0a323ebb0204ae3fa42a3d015bbbb7acbf42', 'highlights');
const beforeHighlights = { ...highlights, label: 'before-highlights', read(file, location) {
  const raw = highlights.read(file, location);
  if (file !== 'src/lib/soccerCareerEngine.ts') return raw;
  const source = raw.toString('utf8'), anchor = '    recordMoments: true,';
  assert.equal(source.split(anchor).length, 2, 'Unique cup recording switch');
  const prior = source.replace(anchor, '    recordMoments: false,');
  assert.equal(prior.replace('    recordMoments: false,', anchor), source);
  return Buffer.from(prior);
} };
report.references.highlights = highlights.commit;
report.cupRecordings = [];
async function recordingPair(label, pool, pristine) {
  const prior = await bundle(false, false, pool, pristine, beforeHighlights);
  const recorded = await bundle(false, false, pool, pristine, highlights);
  return (fixture, seed, current) => {
    const play = arm => seeded(seed, () => arm.engine.advanceProSeason(copy(fixture.state), arm.engine.FALLBACK_CLUBS));
    const before = play(prior), expected = play(recorded);
    const file = 'highlights-' + label + '-' + fixture.id + '-' + seed + '.json';
    fs.writeFileSync(path.join(out, file), JSON.stringify({ before, expected }));
    assert.deepEqual(current, expected, label + ' full season, attempts and draws match the pinned replay');
    // Start from the opening-only season. Add the pinned sheet on the new
    // result and its summary only. No previous fixtures may change.
    const rebuilt = structuredClone(before);
    const latest = value => [value.seasons.at(-1), value.pendingSummary];
    const rows = latest(rebuilt.value);
    const updated = new Set();
    for (const [index, row] of latest(expected.value).entries()) {
      const moments = row?.cupRun?.moments;
      if (!moments) continue;
      const run = rows[index]?.cupRun;
      // A pending summary can point to the same season object.
      if (updated.has(run)) continue;
      assert(run?.opening && !('moments' in run) && moments.ties.length);
      run.moments = moments;
      updated.add(run);
    }
    assert.deepEqual(rebuilt, current, label + ' only the recorded cup attempts may change');
    report.cupRecordings.push({ label, id: fixture.id, seed, file, sheets: updated.size, sha256: sha(fs.readFileSync(path.join(out, file))) });
    return before;
  };
}
const beforeCurrent = await recordingPair('current', false, false);
const beforeHistorical = await recordingPair('historical', true, false);
const beforePristine = await recordingPair('pristine', false, true);
const referenceOff = await bundle(false, true, false, false, integrated);
const referencePoolOff = await bundle(false, true, true, false, integrated);
report.integratedNeutral = [];
for (const fixture of saved) for (let seed = 1; seed <= 10; seed++) {
  const input = copy(fixture.state), before = copy(input);
  const play = arm => seeded(seed, () => arm.engine.advanceProSeason(copy(input), arm.engine.FALLBACK_CLUBS));
  const current = play(B), compatibility = play(C), expected = play(referenceOff);
  const historicalOpeningOn = play(HOn), historicalOpeningOff = play(HOff), poolExpected = play(referencePoolOff);
  const file = 'integrated-' + fixture.id + '-' + seed + '.json';
  fs.writeFileSync(path.join(out, file), JSON.stringify({ input, before, current, compatibility, expected,
    historicalOpeningOn, historicalOpeningOff, poolExpected }, null, 2));
  assert.deepEqual(compatibility, expected, 'Integrated opening-off full season and draw tape');
  assert.deepEqual(historicalOpeningOff, poolExpected, 'Integrated historical-pool full season and draw tape');
  for (const [on, off] of [[beforeCurrent(fixture, seed, current), compatibility],
    [beforeHistorical(fixture, seed, historicalOpeningOn), historicalOpeningOff]]) {
    assert.equal(withoutOpening(off.value).removed, 0);
    assert.deepEqual(withoutOpening(on.value).normalized, withoutOpening(off.value).normalized,
      'Only the recorded opening ties may change');
    assert.deepEqual(on.draws, off.draws, 'Exact global draw tape for this league input');
  }
  assert.deepEqual(input, before);
  report.integratedNeutral.push({ id: fixture.id, seed, file, output: sha(JSON.stringify(current)) });
}
assert.equal(report.integratedNeutral.length, 50);
for(const fixture of saved)for(let seed=1;seed<=10;seed++){const input=copy(fixture.state),before=copy(input),on=seeded(seed,()=>POn.engine.advanceProSeason(copy(input),POn.engine.FALLBACK_CLUBS)),off=seeded(seed,()=>POff.engine.advanceProSeason(copy(input),POff.engine.FALLBACK_CLUBS)),actual=withoutOpening(beforePristine(fixture,seed,on).value),compatible=withoutOpening(off.value),file='pristine-'+fixture.id+'-'+seed+'.json';const observed={id:fixture.id,seed,file,openingFieldsOn:actual.removed,openingFieldsOff:compatible.removed,outsideOpeningEqual:isDeepStrictEqual(actual.normalized,compatible.normalized),drawTapeEqual:isDeepStrictEqual(on.draws,off.draws),inputHeld:isDeepStrictEqual(input,before),drawCount:on.draws.length};fs.writeFileSync(path.join(out,file),JSON.stringify({input,before,pristineOpeningOn:on,pristineOpeningOff:off,sourceControl:attributionControl,observed},null,2));fs.appendFileSync(path.join(out,'pristine-pairs.jsonl'),JSON.stringify({...observed,sha256:sha(fs.readFileSync(path.join(out,file)))})+'\n');
  assert.equal(compatible.removed,0,'SC_PROGRAMME_PRISTINE_C_OPENING_PRESENT');assert.deepEqual(actual.normalized,compatible.normalized,'SC_PROGRAMME_PRISTINE_NON_OPENING_STATE');assert.deepEqual(on.draws,off.draws,'SC_PROGRAMME_PRISTINE_GLOBAL_DRAW_TAPE');assert.deepEqual(input,before,'SC_PROGRAMME_PRISTINE_INPUT_HELD');report.modernNeutral.push(observed);}
assert.equal(report.modernNeutral.length,50);assert(report.modernNeutral.some(row=>row.openingFieldsOn>0),'SC_PROGRAMME_PRISTINE_ACTUAL_OPENING_WITNESS');
for (const label of ['current', 'historical', 'pristine']) {
  const comparisons = report.cupRecordings.filter(row => row.label === label);
  assert.equal(comparisons.length, 50);
  assert.equal(comparisons.filter(row => row.sheets > 0).length, 45);
}
const carrier=B.engine.repairCareer(copy(saved[0].state));Object.assign(carrier,{phase:'playing',age:26,overall:85,position:'ST',currentClub:'Arsenal',currentClubCountry:'England',currentClubTier:1,currentLeague:'Premier League',currentClubColor:'#EF4444',contractYearsLeft:4,weeklyWage:50000,netWorth:2,isClubCaptain:true,captainClub:'Arsenal',loan:{parentClub:'Chelsea',parentCountry:'England',parentTier:1,parentLeague:'Premier League',parentColor:'#2563EB'}});carrier.seriousInjuries=[{year:carrier.seasons.at(-1).year,name:'Knee injury',weeks:16,path:'plan',setback:false}];
for(const [name,choices,field]of[['tactical output',['finisher','creator'],'goals'],['captain discipline',['calm','rally'],'yellowCards']]){const totals=[];for(const choice of choices){let sum=0,played=0;for(let seed=100;seed<160;seed++){const input=B.programme.chooseProgramme(copy(carrier),name==='tactical output'?'tactics':'captain',choice),step=seeded(seed,()=>B.engine.advanceProSeason(input,B.engine.FALLBACK_CLUBS)).value,row=step.seasons.at(-1);if(row.type==='playing'){sum+=row[field];played++;}}totals.push({choice,sum,played});}assert(totals.every(v=>v.played>=50));assert(name==='tactical output'?totals[0].sum>totals[1].sum:totals[0].sum<totals[1].sum,name+': decisions change actual recorded outcomes');report.fleets.push({name,totals});}
const squad=B.squad.squadView(carrier);assert(squad);const expectedSquad={club:squad.club,year:squad.year,source:squad.source,carried:squad.carried,eleven:['ATT','MID','DEF','GK'].flatMap(group=>squad.eleven[group]).map(({name,pos,ovr,me,role,id})=>({name,pos,ovr,me:!!me,role:role??null,id:id??null,source:me?'you':role?'role':id!==undefined?'generated':'real'}))};assert.equal(expectedSquad.eleven.length,11);
const native=[{slug:'soccer-career',key:'soccerCareerSave',value:carrier,expectedSquad}];
const wheel=copy(carrier);wheel.phase='random_events';wheel.pendingEvents=[B.engine.getAllEvents(wheel).find(e=>e.id===16),B.engine.getAllEvents(wheel).find(e=>e.id===2)];native.push({id:'wheel',slug:'soccer-career',key:'soccerCareerSave',value:wheel});
const counter=copy(carrier);counter.agentId='self';counter.phase='transfer_window';counter.loan=null;counter.transferSituation={type:'one_offer',offer:{club:B.engine.FALLBACK_CLUBS.find(c=>c.name==='Chelsea'),contractYears:3,wage:50000,transferFee:20}};native.push({id:'counteroffer',slug:'soccer-career',key:'soccerCareerSave',value:counter});
for(const sport of [B.NFL_CAREER_SPORT,B.NBA_CAREER_SPORT,B.MLB_CAREER_SPORT,B.NHL_CAREER_SPORT]){const pos=sport.create.defaultPos,arch=sport.create.archetypes[pos][0],era=sport.create.eras[0].id,c=seeded(1197,()=>sport.startCareer('Programme Player',pos,arch,Math.random,B.defaultAppearance(),era)).value;c.contractYears=4;c.age=31;c.health=80;c.salary=Math.max(1,c.salary);c.netWorth=2;c.role='starter';native.push({slug:sport.gameSlug,key:sport.saveKey,value:{c,phase:'season',teamQuality:75}});}
fs.writeFileSync(path.join(out,'native-fixtures.json'),JSON.stringify(native,null,2));
const calendarFixtures=[];
for(let seed=1;seed<=800&&calendarFixtures.length<2;seed++){const input=copy(carrier);input.loan=null;const result=seeded(seed,()=>B.engine.advanceProSeason(input,B.engine.FALLBACK_CLUBS)).value,row=result.seasons.at(-1);if(row.type!=='playing'||!row.cupRun?.opening||row.clubCupRun?.qualified)continue;const competitions=B.cups.savedSeasonCompetitions(result,row),domestic=competitions.find(c=>c.id==='domestic');if(!domestic)continue;const kind=domestic.matches[0]?.result==='Through'&&domestic.matches[1]?.opponent?'advance':domestic.matches.length===1&&domestic.matches[0]?.result==='Out'?'exit':null;if(kind&&!calendarFixtures.some(f=>f.id===kind)){const value=copy(result);value.phase='season_summary';value.pendingSummary=copy(row);calendarFixtures.push({id:kind,slug:'soccer-career',key:'soccerCareerSave',seed,input,actualEngineResult:result,value,row,competitions,scope:'Actual seeded engine result. Only presentation phase/pending summary opens its recorded review.'});}}
assert.equal(calendarFixtures.length,2,'Actual advancing and eliminated cup routes found');fs.writeFileSync(path.join(out,'calendar-fixtures.json'),JSON.stringify(calendarFixtures,null,2));report.calendarFixtures=calendarFixtures.map(f=>({id:f.id,seed:f.seed,year:f.row.year,club:f.row.club,matches:f.competitions.find(c=>c.id==='domestic').matches}));
const file='src/lib/soccerCareerProgramme.ts',raw=fs.readFileSync(file),source=raw.toString('utf8'),anchor=/export function chooseProgramme\(prev: CareerState, id: [^,]+, choice: [^)]+\): CareerState \{/;
const match=source.match(anchor);assert(match,'Unique live chooseProgramme source anchor');assert.equal(source.match(new RegExp(anchor.source,'g')).length,1);
// A control replaces one module. Its relative imports must still resolve
// to their actual implementations instead of failing before a test runs.
function controlImports(temp, original, dependencies) {
  for (const name of dependencies) {
    const target = path.join(root, path.dirname(original), name);
    assert(fs.statSync(target).isFile(), 'Missing control dependency ' + name);
    fs.writeFileSync(path.join(temp, name), 'export * from ' + JSON.stringify(target) + ';\n', { flag: 'wx' });
  }
}
const controlRoot=path.join(root,'.sim-control');fs.mkdirSync(controlRoot,{recursive:true});
for(const id of ['tactics','position','set_pieces','promise','negotiation','bonuses','adaptation','fitness','captain','loan']){const faulty=source.replace(match[0],match[0]+"\n  if (id === '"+id+"') return prev;"),temp=fs.mkdtempSync(path.join(controlRoot,'programme-')),patched=path.join(temp,'soccerCareerProgramme.ts'),json=path.join(out,'control-'+id+'.json');assert.notEqual(sha(faulty),sha(source));fs.writeFileSync(patched,faulty);
  try{
    controlImports(temp, file, ['soccerCareerLife.ts','soccerCareerLoyalty.ts','soccerCareerTransferBrief.ts','soccerCareerCupRotation.ts']);
    const run=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','src/lib/soccerCareerProgramme.test.ts','--maxWorkers=1','--minWorkers=1','--reporter=json','--outputFile='+json],{encoding:'utf8',env:{...process.env,NO_DOUBLE_SWAP:JSON.stringify({'@/lib/soccerCareerProgramme':patched})},maxBuffer:10*1024*1024});fs.writeFileSync(path.join(out,'control-'+id+'.log'),run.stdout+run.stderr);assert.equal(run.status,1,id+': loaded fault must fail');const result=JSON.parse(fs.readFileSync(json,'utf8')),failed=result.testResults.flatMap(v=>v.assertionResults).filter(v=>v.status==='failed');assert(failed.length>0);assert(failed.some(v=>v.title.startsWith(id+' ')),id+': primary gameplay proof detects lost decision');assert(failed.every(v=>v.failureMessages.some(m=>/AssertionError|expected|to be|to equal/i.test(m))),'Assertion failure, no import error');report.controls.push({id,originalSha256:sha(source),faultySha256:sha(faulty),failed:failed.map(v=>v.fullName),passed:result.numPassedTests,effective:true});console.log('CONTROL FIRED '+id+': '+failed.map(v=>v.title).join(', '));}finally{fs.rmSync(temp,{recursive:true,force:true});assert.deepEqual(fs.readFileSync(file),raw);}}
const usFile='src/lib/usCareerProgramme.ts',usRaw=fs.readFileSync(usFile),usSource=usRaw.toString('utf8'),usAnchor=/export function saveUsCareerProgramme<T extends UsCareerCore>\(c: T, sport: UsSport, choices: ProgrammeChoices \| null\): T & ProgrammeCareer \{/;
const usMatch=usSource.match(usAnchor);assert(usMatch,'Unique live US choice anchor');assert.equal(usSource.match(new RegExp(usAnchor.source,'g')).length,1);
for(const id of ['workload','tactics','expectation','partnership','bonus','reinvention']){const faulty=usSource.replace(usMatch[0],usMatch[0]+"\n  if (choices && choices."+id+" !== 'normal') return c as T & ProgrammeCareer;"),temp=fs.mkdtempSync(path.join(controlRoot,'us-programme-')),patched=path.join(temp,'usCareerProgramme.ts'),json=path.join(out,'control-us-'+id+'.json');assert.notEqual(sha(faulty),sha(usSource));fs.writeFileSync(patched,faulty);
  try{
    controlImports(temp, usFile, ['nhlDefensiveDraws.ts','nbaLateClock.ts','mlbChangeup.ts']);
    const run=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','src/lib/usCareerProgramme.test.ts','--maxWorkers=1','--minWorkers=1','--reporter=json','--outputFile='+json],{encoding:'utf8',env:{...process.env,NO_DOUBLE_SWAP:JSON.stringify({'@/lib/usCareerProgramme':patched})},maxBuffer:10*1024*1024});fs.writeFileSync(path.join(out,'control-us-'+id+'.log'),run.stdout+run.stderr);assert.equal(run.status,1,id+': loaded US fault must fail');const result=JSON.parse(fs.readFileSync(json,'utf8')),all=result.testResults.flatMap(v=>v.assertionResults),failed=all.filter(v=>v.status==='failed');assert(failed.some(v=>v.title.startsWith(id+' ')),id+': primary US gameplay check detects lost choice');assert(failed.every(v=>v.failureMessages.some(m=>/AssertionError|expected|to be|to equal/i.test(m))),'Actual assertions detect US fault');report.controls.push({id:'us-'+id,originalSha256:sha(usSource),faultySha256:sha(faulty),failed:failed.map(v=>v.fullName),passed:result.numPassedTests,effective:true});console.log('CONTROL FIRED us-'+id+': '+failed.map(v=>v.title).join(', '));}finally{fs.rmSync(temp,{recursive:true,force:true});assert.deepEqual(fs.readFileSync(usFile),usRaw);}}
for(const c of [
  {id:'ui-scroll',file:'src/components/soccer-career/SoccerCareerProgramme.tsx',alias:'@/components/soccer-career/SoccerCareerProgramme',test:'src/test/soccerCareerProgrammeUi.test.tsx',anchor:'body.current.scrollTop = pending.top;',fault:'body.current.scrollTop = 0;',primary:'restores the list offset'},
  {id:'ui-focus',file:'src/components/soccer-career/SoccerCareerProgramme.tsx',alias:'@/components/soccer-career/SoccerCareerProgramme',test:'src/test/soccerCareerProgrammeUi.test.tsx',anchor:'target?.focus({ preventScroll: true });',fault:'heading.current?.focus({ preventScroll: true });',primary:'restores the list offset'},
  {id:'wheel-roll',file:'src/lib/careerChanceWheel.ts',alias:'@/lib/careerChanceWheel',test:'src/lib/careerChanceWheel.test.ts',anchor:'const result = roll < chance;',fault:'const result = roll >= chance;',primary:'uses one original draw'},
  {id:'wheel-ack',file:'src/lib/careerChanceWheel.ts',alias:'@/lib/careerChanceWheel',test:'src/lib/careerChanceWheel.test.ts',anchor:'seen: true } } : state;',fault:'seen: false } } : state;',primary:'acknowledges once'},
  {id:'wheel-ui',file:'src/components/soccer-career/CareerChanceWheel.tsx',alias:'@/components/soccer-career/CareerChanceWheel',test:'src/test/careerChanceWheelUi.test.tsx',anchor:'receipt.result ? receipt.hit : receipt.miss',fault:'receipt.result ? receipt.miss : receipt.hit',primary:'skipping preserves'}
]){const raw=fs.readFileSync(c.file),source=raw.toString('utf8');assert.equal(source.split(c.anchor).length,2,c.id+': unique actual source anchor');const faulty=source.replace(c.anchor,c.fault),temp=fs.mkdtempSync(path.join(controlRoot,c.id+'-')),patched=path.join(temp,path.basename(c.file)),json=path.join(out,'control-'+c.id+'.json');assert.notEqual(sha(source),sha(faulty));fs.writeFileSync(patched,faulty);
  try{
    if (c.file.endsWith('/SoccerCareerProgramme.tsx')) controlImports(temp, c.file, ['CoachPromiseRepair.tsx']);
    const run=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run',c.test,'--maxWorkers=1','--minWorkers=1','--reporter=json','--outputFile='+json],{encoding:'utf8',env:{...process.env,NO_DOUBLE_SWAP:JSON.stringify({[c.alias]:patched})},maxBuffer:10*1024*1024});fs.writeFileSync(path.join(out,'control-'+c.id+'.log'),run.stdout+run.stderr);assert.equal(run.status,1,c.id+': live loaded fault must fail');const result=JSON.parse(fs.readFileSync(json,'utf8')),failed=result.testResults.flatMap(v=>v.assertionResults).filter(v=>v.status==='failed');assert(failed.some(v=>v.title.startsWith(c.primary)),c.id+': intended behavioral check detects fault');assert(failed.every(v=>v.failureMessages.some(m=>/AssertionError|expected|to be|to equal/i.test(m))));report.controls.push({id:c.id,originalSha256:sha(raw),faultySha256:sha(faulty),failed:failed.map(v=>v.fullName),passed:result.numPassedTests,effective:true});console.log('CONTROL FIRED '+c.id);}finally{fs.rmSync(temp,{recursive:true,force:true});assert.deepEqual(fs.readFileSync(c.file),raw);}}
report.wheels=[];
report.preservedRatings = [];
function checkWheel(input, kind, choice, seed, original, normalized) {
  const replay = seeded(seed, () => kind === 'event'
    ? recordedB.engine.applyEventChoice(copy(input), choice, recordedB.engine.FALLBACK_CLUBS)
    : recordedB.engine.applyMoralDilemmaChoice(copy(input), choice));
  const prior = copy(replay.value);
  delete prior.chanceWheel;
  assert.deepEqual(prior, original.value, 'Wheel preserves original actual outcome');
  assert.deepEqual(replay.draws, original.draws, 'Recorded wheel consumes exactly original draws');
  const expected = copy(prior);
  const ratingKeys = ['position', 'pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'reflexes'];
  if (kind === 'event' && ratingKeys.every(key => input[key] === prior[key])) {
    // The old engine recalculated this saved 85 as 75 even on a message.
    assert.equal(input.overall, 85);
    assert.equal(prior.overall, 75);
    expected.overall = input.overall;
    report.preservedRatings.push({ id: input.pendingEvents[0].id, choice, seed });
  }
  assert.deepEqual(normalized, expected, 'Wheel preserves complete outcome and unchanged rating inputs');
  return replay;
}
for(const [kind,id,choice]of [['event',9,1],['event',11,1],['event',13,1],['event',15,0],['event',16,1],['event',22,0],['moral','match_fixing',0],['moral','match_fixer_approach',0],['moral','night_out_photo',1],['moral','magazine_shoot',1],['moral','mafia_second_ask',0],['moral','mafia_second_ask',1],['moral','deepfake_scandal',1],['moral','wag_reality_show',0],['moral','ultras_tattoo',1]])for(const seed of[3,15]){const input=copy(carrier);delete input.programme;input.phase=kind==='event'?'random_events':'moral_dilemma';if(kind==='event')input.pendingEvents=[{id,choices:[]},{id:2,choices:[]}];else input.pendingMoralDilemma={id};
  const a=seeded(seed,()=>kind==='event'?A.engine.applyEventChoice(copy(input),choice,A.engine.FALLBACK_CLUBS):A.engine.applyMoralDilemmaChoice(copy(input),choice)),b=seeded(seed,()=>kind==='event'?B.engine.applyEventChoice(copy(input),choice,B.engine.FALLBACK_CLUBS):B.engine.applyMoralDilemmaChoice(copy(input),choice));const receipt=b.value.chanceWheel;assert(receipt&&!receipt.seen&&receipt.result===(receipt.roll<receipt.chance));const normalized=copy(b.value);delete normalized.chanceWheel;const recordedWheel=checkWheel(input,kind,choice,seed,a,normalized);assert.deepEqual(b.draws,a.draws,'Wheel consumes exactly original draws');const file='wheel-'+kind+'-'+id+'-'+choice+'-'+seed+'.json';fs.writeFileSync(path.join(out,file),JSON.stringify({input,original:a,recordedWheel,current:b},null,2));report.wheels.push({kind,id,choice,seed,file,receipt,drawCount:b.draws.length});}
assert.equal(report.wheels.length,30);
assert.equal(report.preservedRatings.length, 10);
function mergePatch(target,patch){for(const[key,value]of Object.entries(patch)){if(value&&typeof value==='object'&&!Array.isArray(value)){if(!target[key]||typeof target[key]!=='object'||Array.isArray(target[key]))target[key]={};mergePatch(target[key],value);}else target[key]=copy(value);}return target;}
function heldCatalog(engine,input,roll){const random=Math.random,now=Date.now,draws=[];Math.random=()=>{draws.push(roll);return roll;};Date.now=()=>1791586800000;try{return{events:engine.getAllEvents(copy(input)),draws};}finally{Math.random=random;Date.now=now;}}
const actionCases=JSON.parse(fs.readFileSync('scripts/data/careerChanceActions1197.json','utf8'));assert.equal(actionCases.base,base);assert.equal(actionCases.baseTree,baseTree);assert.equal(actionCases.actions.length,67);report.secondaryWheels=[];
// The old fixture only set intStats.isRetired. Reproduce that exact event
// against both old games. The current game must refuse the contradictory
// active career, then offer the armband to the genuinely retired player.
report.captaincy = [];
function checkCaptaincy(action, seed, input) {
  assert.equal(action.choice, 2);
  assert.equal(input.internationalCareer, true);
  assert.equal(input.intStats.isRetired, true);
  assert.equal(input.intStats.caps, 12);
  const find = (engine, state) => {
    const catalog = heldCatalog(engine, state, action.catalogRoll);
    return { event: catalog.events.find(e => e.id === action.id), draws: catalog.draws };
  };
  const original = find(A.engine, input), recorded = find(recordedB.engine, input);
  const active = find(B.engine, input);
  assert.deepEqual(recorded.draws, original.draws);
  assert.deepEqual(active.draws, original.draws);
  assert.equal(active.event, undefined, 'Already active players cannot return again');
  assert.equal(original.event.title, action.title);
  assert.equal(recorded.event.title, action.title);
  const play = event => seeded(seed, () => event.choices[action.choice].apply(copy(input)));
  const old = play(original.event), previous = play(recorded.event);
  const normalized = copy(previous.value);
  delete normalized.chanceWheel;
  assert.deepEqual(normalized, old.value, 'Historical captaincy outcome, including the former caps award');
  assert.deepEqual(previous.draws, old.draws);
  const wheel = previous.value.chanceWheel;
  assert.equal(wheel.chance, action.chance);
  assert.equal(wheel.title, action.title);
  assert.equal(wheel.result, wheel.roll < wheel.chance);
  assert.equal(wheel.seen, false);
  const retired = { ...input, internationalCareer: false };
  const uncapped = find(B.engine, { ...retired, intStats: { ...retired.intStats, caps: 0 } });
  assert.equal(uncapped.event.choices.length, 2, 'Captaincy requires a previous cap');
  const file = 'captaincy-history-' + seed + '.json';
  fs.writeFileSync(path.join(out, file), JSON.stringify({ input, old, previous, retired, activeRejected: true }));
  report.captaincy.push({ seed, file, won: wheel.result, previousCaps: old.value.intStats.caps });
  return retired;
}
for(const action of actionCases.actions)for(const seed of[3,15]){const actionLabel=action.file+'/'+action.id+' choice '+action.choice+' seed '+seed;const fixture=mergePatch(copy(carrier),{netWorth:100,...action.patch});delete fixture.programme;delete fixture.chanceWheel;
  const captaincy = action.file === 'soccerCareerRealismB.ts' && action.id === 456;
  const input = captaincy ? checkCaptaincy(action, seed, fixture) : fixture;
  const before=copy(input),catalogA=heldCatalog(A.engine,input,action.catalogRoll),catalogB=heldCatalog(B.engine,input,action.catalogRoll);assert.deepEqual(catalogB.draws,catalogA.draws,'Catalog eligibility stream held: '+actionLabel);const eventA=catalogA.events.find(e=>e.id===action.id),eventB=catalogB.events.find(e=>e.id===action.id);assert(eventA&&eventB,'Actual event remains eligible: '+actionLabel);assert.equal(eventB.title,eventA.title,'Actual catalogue title held: '+actionLabel);assert(eventA.choices[action.choice]&&eventB.choices[action.choice],'Actual choice exists: '+actionLabel);const a=seeded(seed,()=>eventA.choices[action.choice].apply(copy(input))),b=seeded(seed,()=>eventB.choices[action.choice].apply(copy(input)));const receipt=b.value.chanceWheel,normalized=copy(b.value),expected=copy(a.value);delete normalized.chanceWheel;
  if (captaincy) {
    assert.equal(receipt.result, report.captaincy.at(-1).won);
    assert.equal(expected.intStats.caps, input.intStats.caps + (receipt.result ? 7 : 0));
    assert.equal(b.value.intStats.caps, input.intStats.caps, 'A recall alone earns no caps');
    expected.intStats.caps = input.intStats.caps;
  }
  const corrected=action.file==='soccerCareerLife.ts'&&action.id===218&&action.choice===0&&receipt?.result===true;
  if(corrected){const q=input.statBoostNextSeason;expected.statBoostNextSeason={...q,pace:(q.pace??0)+1,shooting:(q.shooting??0)+1,passing:(q.passing??0)+1,dribbling:(q.dribbling??0)+1,defending:(q.defending??0)+1,physical:(q.physical??0)+1,reflexes:(q.reflexes??0)+1};report.rewardCorrections.push({actionLabel,inputQueue:copy(q),expectedQueue:copy(expected.statBoostNextSeason)});}
  const file='wheel-secondary-'+action.id+'-'+action.choice+'-'+seed+'.json';fs.writeFileSync(path.join(out,file),JSON.stringify({scope:actionCases.scope,action,input,catalog:{title:eventB.title,choice:eventB.choices[action.choice].label,originalDraws:catalogA.draws,currentDraws:catalogB.draws},original:a,current:b,expected,receipt,correctedReward:corrected},null,2));
  assert(receipt&&!receipt.seen&&receipt.result===(receipt.roll<receipt.chance),'Actual choice saves coherent wheel: '+actionLabel);assert.equal(receipt.title,action.title,'Wheel title matches: '+actionLabel);assert.equal(receipt.chance,action.chance,'Wheel odds match: '+actionLabel);assert.equal(receipt.hit,action.hit,'Wheel hit text matches: '+actionLabel);assert.equal(receipt.miss,action.miss,'Wheel miss text matches: '+actionLabel);
  if(corrected){assert.equal(input.statBoostNextSeason.physical,1,'Held original queued Physical');assert.equal(expected.statBoostNextSeason.physical,2,'Literal additive Physical');assert.equal(expected.statBoostNextSeason.reflexes,1,'Literal earned Reflexes');}
  assert.deepEqual(normalized,expected,(corrected?'Secondary wheel preserves complete approved choice outcome: ':'Secondary wheel preserves complete original choice outcome: ')+actionLabel);assert.deepEqual(b.draws,a.draws,'Secondary wheel uses exact original draw stream: '+actionLabel);assert.deepEqual(input,before,'Held action input unchanged: '+actionLabel);report.secondaryWheels.push({file,id:action.id,choice:action.choice,seed,source:action.file,receipt,drawCount:b.draws.length});}
assert.equal(report.secondaryWheels.length,134);
assert.deepEqual(report.captaincy.map(row => [row.seed, row.won, row.previousCaps]), [[3, false, 12], [15, true, 19]]);
assert.equal(report.rewardCorrections.length,1,'Exactly one approved additive hit among the original chance pairs');
fs.writeFileSync(path.join(out,'outcomes.json'),JSON.stringify(report,null,2));
console.log('Career programme passed 50 historical, 50 integrated and 50 production opening pairs,',
  report.cupRecordings.length, 'cup recording comparisons, 240 gameplay seasons,',
  report.controls.length, 'effective faults and', report.wheels.length + report.secondaryWheels.length,
  'chance outcomes including the additive reward and both captaincy decisions.');
