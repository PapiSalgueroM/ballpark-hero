import assert from 'node:assert/strict';
import { saveRetryCases } from '../lib/soccerCareerSaveRetryCases.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { OUT, BASE, sha } from './soccerInternationalReturnKit.mjs';
const read=file=>JSON.parse(fs.readFileSync(path.join(OUT,file),'utf8'));
const mode=process.argv[2];
let result;
if(mode==='units'){
 const v=read('units.json'),assertions=v.testResults.flatMap(t=>t.assertionResults);
 assert.equal(v.success,true);assert.equal(v.numFailedTests,0);assert.equal(v.numPendingTests,0);assert(assertions.length>0&&assertions.every(t=>t.status==='passed'));
 const retries = Object.values(saveRetryCases);
 assert.equal(retries.length, 15);
 assert.equal(new Set(retries).size, retries.length);
 const files = {
   'soccerInternationalReturn.test.ts': 83,
   'soccerInternationalReturnUi.test.tsx': 21,
   'soccerInternationalReturnPage.test.tsx': 10,
   'soccerCareerSaveRetry.test.tsx': retries.length,
 };
 assert.equal(v.testResults.length, Object.keys(files).length);
 assert.equal(v.numUnhandledErrors ?? 0, 0);
 result = { mode, total: assertions.length, files: Object.entries(files).map(([file, count]) => {
   const matches = v.testResults.filter(t => t.name.replaceAll('\\', '/').endsWith('/' + file));
   assert.equal(matches.length, 1, file);
   const rows = matches[0].assertionResults;
   assert.equal(rows.length, count, file);
   assert(rows.every(t => t.status === 'passed'), file);
   if (file === 'soccerCareerSaveRetry.test.tsx') {
     assert.deepEqual(rows.map(row => row.title).sort(), retries.sort(), 'Missing or repeated save retry case');
   }
   return { file, passed: rows.length };
 }) };
}else if(mode==='outcomes'){
 const v=read('outcomes.json');assert.equal(v.base,BASE);assert.deepEqual(v.sourceAfter,v.sourceBefore);assert.equal(v.groups.length,8);assert(v.groups.every(t=>t.ok));assert.equal(v.controls.length,6);assert.equal(v.neutral.length,90);
 for(const row of v.neutral){const pair=read(row.file);assert.deepEqual(pair.current,pair.original);assert.deepEqual(pair.read.draws,[]);assert(Array.isArray(pair.original.draws));}
 assert.deepEqual([...new Set(v.neutral.map(t=>t.kind))].sort(),['absent','future','malformed']);assert(v.neutral.some(t=>t.age===35));
 for(const control of v.controls){assert.equal(control.faults.length,1);assert.equal(control.faults[0].targetCount,1);assert.notEqual(control.faults[0].before,control.faults[0].after);assert(control.loaded.length>0);assert.deepEqual(control.groups.filter(t=>!t.ok).map(t=>t.name),control.expectedFailures);assert(control.groups.filter(t=>!t.ok).every(t=>t.assertion));assert.equal(control.groups.filter(t=>t.ok).length,8-control.expectedFailures.length);}
 const later=read('healthy-later-recorded-year.json');assert(later.completed.trace.length>0);assert.equal(later.completed.value.phase,'playing');assert(later.completed.trace.some(t=>t.phase==='season_summary'));assert(later.completed.trace.every(t=>t.value.seasons.length===later.input.seasons.length));assert.equal(v.fixtures.length,4);result={mode,groups:8,originalWholePairs:90,readVectors:90,sourceControls:6,branches:4,sourceHeld:true};
}else if(mode==='page-control'){
 const v=read('page-control-receipt.json');assert.deepEqual(v.sourceAfter,v.sourceBefore);assert.equal(v.controls.length,2);
 for(const c of v.controls){const total=c.id==='page-double-callback'?10:21;assert.equal(c.baseline,total);assert.equal(c.baselineExit,0);assert.equal(c.exit,1);assert.notEqual(c.faultHash,c.sourceHash);assert.equal(c.failed.length,c.id==='page-double-callback'?2:1);assert.equal(c.unrelatedPassed,total-c.failed.length);assert.equal(c.edits.length,c.id==='page-double-callback'?2:1);assert(c.edits.every(t=>t.targetCount===1&&t.before!==t.after));assert(c.failed.every(t=>t.messages.length>0));}
 result={mode,pageBaseline:10,componentBaseline:21,sourceControls:2,intendedFailures:v.controls.map(c=>({id:c.id,failed:c.failed.map(t=>t.title),unrelatedPassed:c.unrelatedPassed}))};}else if(mode==='native'){
 const v=read('native/report.json');assert.equal(v.failed,0);assert.equal(v.forwarded,0);assert.equal(v.cases.length,12);assert.equal(v.controls.length,3);assert.deepEqual(v.sourceAfter,v.sourceBefore);assert.deepEqual(v.bootstrapSourceAfter,v.bootstrapSources.map(({file,sha256})=>({file,sha256})));
 let pairs=0,reloads=0,vectors=0,bootstraps=0,layouts=0,restorations=0,shots=0,legacyControls=0;
 const seen=new Set();
 assert.deepEqual(v.missedQualification.map(c=>c.width),[320,390,1280]);
 const all=[...v.cases,...v.missedQualification];
 let missedShots=0;
 for(const c of all){
  const missed=v.missedQualification.includes(c);
  if(missed)assert.equal(c.fixture,'missed-qualification');
  else assert(['selected','not-selected','ban','tournament'].includes(c.fixture));
  assert.equal(c.id,c.width+'-'+c.fixture);
  assert(c.ok&&c.checks>0);assert(!c.errors.length&&!c.assetErrors.length);assert(c.fontsUsed.length>0);assert([320,390,1280].includes(c.width));assert(!seen.has(c.id));seen.add(c.id);
  assert(c.pairs.length>=7);assert(c.reloads.length>=3);assert.equal(c.bootstrap.length,c.reloads.length);assert(c.restorations.length>=2);assert(c.actions.some(a=>a.op==='return'));assert(c.actions.some(a=>a.op==='next'));
  for(const p of c.pairs){const d=read('native/'+p.file);assert.equal(d.actualBytes,d.expectedBytes);assert.equal(d.actualSha256,sha(d.actualBytes));assert.equal(d.expectedSha256,sha(d.expectedBytes));assert.deepEqual(d.actual,d.expected);assert.deepEqual(d.diff,[]);pairs++;}
  for(const p of c.reloads){const d=read('native/'+p.file);assert.equal(d.before,d.after);assert.equal(d.beforeSha256,sha(d.before));assert.equal(d.afterSha256,sha(d.after));reloads++;}
  for(const p of c.rng){const d=read('native/'+p.file);assert.deepEqual(d.actual,d.expected);assert.equal(p.actualSha256,sha(JSON.stringify(d.actual)));assert.equal(p.expectedSha256,sha(JSON.stringify(d.expected)));vectors++;}
  for(const p of c.bootstrap){const d=read('native/'+p.file);assert.equal(d.callerFilter,false);assert.equal(d.engineOracleComparison,false);assert.equal(d.startedBeforeModules,true);assert.equal(d.scope,'unfiltered-site-reload-to-ready');assert.deepEqual(d.draws,d.calls.map(t=>t.value));assert.equal(p.drawCount,d.calls.length);assert.equal(p.callsSha256,sha(JSON.stringify(d.calls)));assert.equal(p.drawsSha256,sha(JSON.stringify(d.draws)));assert(d.calls.every(t=>Number.isFinite(t.value)&&t.value>=0&&t.value<1&&typeof t.stack==='string'&&t.stack.length>0));const raw=read('native/'+d.rawReload);assert.equal(d.beforeSha256,raw.beforeSha256);assert.equal(d.afterSha256,raw.afterSha256);for(const asset of d.assets){const held=v.bootstrapSources.find(t=>t.file===asset.file);assert(held);assert.equal(held.sha256,asset.sha256);}bootstraps++;}
  for(const p of c.restorations){assert.equal(p.focus,true);assert.deepEqual(p.before,p.after);assert(Array.isArray(p.before.declarations));restorations++;}
  for(const d of c.layouts){assert.equal(d.viewport.requested.width,c.width);assert(Math.abs(d.viewport.inner.width-c.width)<=1);assert(d.viewport.client.width<=c.width+1);assert(!d.viewport.visual||Math.abs(d.viewport.visual.scale-1)<=0.01);assert.equal(d.overflow,false);assert(d.stableFrames>=4&&d.finiteAnimations===0&&d.fonts==='loaded');assert(d.required.length>0);for(const target of d.required){assert(target.inside&&target.painted);assert.equal(target.points.length,5);assert(target.points.every(t=>t.insideTarget&&Number.isFinite(t.x)&&Number.isFinite(t.y)));if(target.touchFloor>0)assert(target.width>=target.touchFloor-0.5&&target.height>=target.touchFloor-0.5);}layouts++;}
  for(const p of c.shots){assert.equal(sha(fs.readFileSync(path.join(OUT,'native',p.file))),p.sha256);if(missed)missedShots++;else shots++;}
  legacyControls+=c.legacyControls.length;
 }
 assert.equal(missedShots,9);
 for(const width of [320,390,1280]){
  const readSummer=(name,seed)=>{
   const c=all.find(v=>v.id===width+'-'+name);
   assert.equal(c.actions.find(a=>a.op==='next').seed,seed);
   const pair=read('native/'+c.pairs.find(p=>p.name==='actual-year').file);
   assert.deepEqual(pair.actual.intlHistory.slice(0,-1),pair.input.intlHistory);
   assert.equal(pair.actual.intlHistory.at(-1).apps,pair.actual.pendingTournament.playerApps);
   return pair;
  };
  const summer=readSummer('tournament',5), missed=readSummer('missed-qualification',4);
  assert.deepEqual(summer.input,missed.input);
  assert(summer.actual.pendingTournament.qualified && summer.actual.pendingTournament.squad.called);
  assert(summer.actual.pendingTournament.playerApps>0);
  assert.equal(missed.actual.pendingTournament.qualified,false);
  assert.equal(missed.actual.pendingTournament.playerApps,0);
  assert.equal(missed.actual.intlHistory.at(-1).myResult,'Did Not Qualify');
 }
 assert.equal(shots,30);assert(v.controls.every(c=>c.effective&&c.restored));for(const c of v.controls){for(const probe of c.probes??[c]){assert.notDeepEqual(probe.faulty,probe.observed);assert.deepEqual(probe.restoredObservation,probe.observed);assert(probe.failed.length>0);}}
 const {shippedFontSources}=await import('../lib/captureShippedFonts.mjs');
 assert.deepEqual(v.fontManifest,shippedFontSources());
 for(const item of v.fontManifest)assert.equal(sha(fs.readFileSync(path.join('src/assets/fonts',item.name+'.woff2'))),item.sha256);
 for(const c of all)assert(c.fontResponses.length>=2&&c.fontResponses.every(r=>v.fontManifest.some(f=>f.sha256===r.sha256&&f.name+'.woff2'===r.source)));
 for(const item of v.bootstrapSources)assert.equal(sha(fs.readFileSync(path.join(OUT,'native',item.retained))),item.sha256);
 result={mode,checks:v.checks,journeys:12,missedQualifications:3,missedShots,wholePairs:pairs,postStartupExactVectors:vectors,rawReloads:reloads,unfilteredStartupObservations:bootstraps,layouts,restorations,shots,observationControls:3,legacyControls,scope:'Only new comeback and cookie controls assert44px. Legacy controls retain measured dimensions without a44px claim. Startup is unfiltered and retained separately from exact action vectors.'};
}else throw Error('Unknown international return receipt mode '+mode);
fs.writeFileSync(path.join(OUT,'checked-'+mode+'.json'),JSON.stringify(result,null,2));console.log('PASS international return '+mode+': '+JSON.stringify(result));
