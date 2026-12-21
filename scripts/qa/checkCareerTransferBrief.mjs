// Counts and full retained outputs, never an empty green process.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {BASE,ARCHIVE,OUT,sha} from './careerTransferBriefKit.mjs';
assert(process.env.CI,'Transfer Brief artifact checker runs remotely');
const mode=process.argv[2],read=file=>JSON.parse(fs.readFileSync(path.join(OUT,file),'utf8'));
if(mode==='units'){
 const report=read('units.json'),files=['src/test/soccerCareerTransferBrief.test.ts','src/test/soccerTransferBriefUi.test.tsx','src/test/soccerTransferBriefPage.test.tsx','src/test/soccerCareerSaveRetry.test.tsx'];assert.equal(report.success,true);assert.equal(report.numFailedTests,0);assert.equal(report.numPendingTests,0);const observed=[];
 for(const file of files){const suite=report.testResults.find(v=>v.name.replaceAll('\\','/').endsWith('/'+file));assert(suite,'Expected actual unit file '+file);assert(suite.assertionResults.length>0,'Nonempty actual file '+file);assert(suite.assertionResults.every(v=>v.status==='passed'));observed.push({file,passed:suite.assertionResults.length});}
 assert.equal(report.numPassedTests,report.testResults.flatMap(v=>v.assertionResults).filter(v=>v.status==='passed').length);fs.writeFileSync(path.join(OUT,'units-receipt.json'),JSON.stringify({observed,passed:report.numPassedTests,failed:0},null,2));console.log('Units: '+report.numPassedTests+' actual passed assertions in all4 required files,0 skipped.');
}else if(mode==='outcomes'){
 const report=read('outcomes.json');assert.equal(report.groups.length,9);assert(report.groups.every(v=>v.ok));assert.equal(report.base,BASE);assert.equal(report.archive.base,ARCHIVE);assert.equal(report.controls.length,8);assert.equal(report.fixtures.length,9);assert.deepEqual(report.sourceAfter,report.sourceBefore);
 for(const c of report.controls){assert.equal(c.faults.length,1);assert.notEqual(c.faults[0].before,c.faults[0].after);assert.deepEqual(c.groups.filter(v=>!v.ok).map(v=>v.name),c.expectedFailures);assert(c.groups.filter(v=>!v.ok).every(v=>v.assertion));assert.equal(c.groups.filter(v=>v.ok).length,9-c.expectedFailures.length);assert(c.loaded.length>0);assert(c.loaded.some(v=>v.instrumentation&&v.instrumentation.sha256));}
 for (const frame of [report, report.archive]) {
   assert.equal(frame.neutral.length,60);
   assert.equal(new Set(frame.neutral.map(v=>v.file)).size,60);
   for (const kind of ['season','absent','stale','malformed']) {
     const rows=frame.neutral.filter(v=>v.kind===kind);
     assert.equal(rows.length,15);
     for (const pair of rows) {
       const {input,current,original}=read(pair.file);
       assert.equal(pair.drawCount,current.draws.length);
       assert(original.draws.length>0,'The historical request must have drawn');
       if (kind==='stale'||kind==='malformed') {
         assert.equal(pair.expectedBehavior,'refuse-present-invalid-brief');
         assert.deepEqual(current,{value:input,draws:[]},'Invalid briefs leave state and RNG untouched '+pair.file);
       } else {
         assert.deepEqual(current,original,'Complete original state and draw pair '+pair.file);
       }
     }
   }
 }
 console.log('Outcomes:9 healthy groups,30 legacy pairs and 30 invalid brief refusals in each of two revisions,8 exact faults,9 native fixture branches.');
}else if(mode==='page-control'){
 const report=read('page-control-receipt.json');assert.equal(report.anchorCount,1);assert.notEqual(report.sourceHash,report.faultHash);assert.equal(report.baseline.passed,6);assert.equal(report.baseline.exit,0);assert.equal(report.fault.exit,1);assert.deepEqual(report.fault.failed.map(v=>v.title),report.expectedFailures);assert.equal(report.fault.unrelatedPassed,4);assert.deepEqual(report.sourceAfter,report.sourceBefore);console.log('Page source control:2 intended actual equality failures,4 unrelated page cases passed,6-case untouched copied baseline passed.');
}else if(mode==='native'){
 const report=read('native/report.json');assert.equal(report.failed,0);assert.equal(report.cases.length,27);assert(report.cases.every(v=>v.ok));assert.equal(report.controls.length,3);assert(report.controls.every(v=>v.effective&&v.restored));assert.equal(report.forwarded,0);assert.deepEqual(report.sourceAfter,report.sourceBefore);assert(report.fontManifest.length>0);
 let pairs=0,reloads=0,rng=0,bootstrap=0,shots=0,layouts=0,restorations=0;const widths=new Map();
 for(const c of report.cases){widths.set(c.width,(widths.get(c.width)??0)+1);assert(c.checks>0);assert.equal(c.errors.length,0);assert.equal(c.assetErrors.length,0);assert(c.fontsUsed.length>0);assert(c.layouts.length>0);
  for(const pair of c.pairs){const v=read('native/'+pair.file);assert.equal(v.diff.length,0);assert.equal(v.actualBytes,v.expectedBytes);assert.equal(v.actualSha256,sha(v.actualBytes));assert.equal(v.expectedSha256,sha(v.expectedBytes));assert.equal(v.actualBytes,JSON.stringify(v.actual));assert.equal(v.expectedBytes,JSON.stringify(v.expected));pairs++;}
  for(const reload of c.reloads){const v=read('native/'+reload.file);assert.equal(v.before,v.after);assert.equal(v.beforeSha256,sha(v.before));assert.equal(v.afterSha256,sha(v.after));reloads++;}
  for(const draw of c.rng){const v=read('native/'+draw.file);assert.deepEqual(v.actual,v.expected);assert.equal(draw.actualSha256,sha(JSON.stringify(v.actual)));assert.equal(draw.expectedSha256,sha(JSON.stringify(v.expected)));rng++;}
  assert.equal(c.bootstrap.length,c.reloads.length);for(const observation of c.bootstrap){const v=read('native/'+observation.file),reload=c.reloads.find(r=>r.name===observation.name),raw=read('native/'+observation.rawReload);assert(reload&&reload.file===observation.rawReload);assert.equal(v.rawReload,reload.file);assert.equal(v.scope,'unfiltered-site-reload-to-ready');assert.equal(v.startedBeforeModules,true);assert.equal(v.callerFilter,false);assert.equal(v.engineOracleComparison,false);assert.deepEqual(v.draws,v.calls.map(call=>call.value));assert(v.calls.every(call=>Number.isFinite(call.value)&&call.value>=0&&call.value<1&&typeof call.stack==='string'&&call.stack.length>0));assert(Number.isFinite(v.elapsedMs)&&v.elapsedMs>=0);assert.equal(observation.drawCount,v.draws.length);assert.equal(observation.drawsSha256,sha(JSON.stringify(v.draws)));assert.equal(observation.callsSha256,sha(JSON.stringify(v.calls)));assert.equal(v.beforeSha256,raw.beforeSha256);assert.equal(v.afterSha256,raw.afterSha256);for(const asset of v.assets)assert(report.bootstrapSources.some(s=>s.file===asset.file&&s.sha256===asset.sha256&&s.bytes===asset.bytes));bootstrap++;}
  for(const shot of c.shots){const bytes=fs.readFileSync(path.join(OUT,'native',shot.file));assert.equal(sha(bytes),shot.sha256);shots++;}
  for(const v of c.layouts){assert(Math.abs(v.viewport.inner.width-c.width)<=1&&v.viewport.client.width<=c.width+1);assert(!v.viewport.visual||Math.abs(v.viewport.visual.scale-1)<=0.01);assert(v.required.every(t=>t.inside&&t.painted&&t.points.length===5&&t.points.every(p=>p.insideTarget)&&t.width>=43.5&&t.height>=43.5));assert(v.stableFrames>=4&&v.finiteAnimations===0&&v.fonts==='loaded'&&v.fontFaces.every(f=>f.status!=='error')&&!v.overflow);layouts++;}
  for(const v of c.restorations){assert(v.focus);assert.deepEqual(v.after,v.before);restorations++;}
 }
 assert.deepEqual([...widths.entries()],[[320,9],[390,9],[1280,9]]);assert.equal(pairs,90);assert.equal(reloads,90);assert.equal(rng,81);assert.equal(bootstrap,90);assert.equal(shots,48);assert.equal(layouts,201);assert.equal(restorations,54);assert.equal(report.checks,report.cases.reduce((n,v)=>n+v.checks,0));
 assert.equal(report.bootstrapSources.length,report.bootstrapSourceAfter.length);for(const asset of report.bootstrapSources){const raw=fs.readFileSync(path.join(OUT,'native',asset.retained));assert.equal(sha(raw),asset.sha256);assert.equal(raw.length,asset.bytes);}assert.deepEqual(report.bootstrapSourceAfter,report.bootstrapSources.map(({file,sha256})=>({file,sha256})));
 for(const control of report.controls){assert.notDeepEqual(control.faulty??control.probes[0].faulty,control.observed??control.probes[0].observed);if(control.probes)for(const probe of control.probes){assert(probe.effective&&probe.restored);assert.deepEqual(probe.restoredObservation,probe.observed);}else assert.deepEqual(control.restoredObservation,control.observed);}
 const receipt={head:report.head,tree:report.tree,journeys:27,checks:report.checks,pairs,reloads,rng,bootstrap,bootstrapScope:report.bootstrapScope,shots,layouts,restorations,detectors:3,forwarded:0,sourceHeld:true,scope:'Complete retained native receipts. Manual review of actual PNG pixels is separate.'};fs.writeFileSync(path.join(OUT,'native-receipt.json'),JSON.stringify(receipt,null,2));console.log('Native: '+report.checks+' checks,27 journeys,90 whole-save pairs,90 raw reloads,81 exact post-startup read/engine RNG vectors,90 unfiltered startup value/stack observations,48 PNGs,201 layouts,54 exact restorations,3 copied detectors.');
}else throw Error('Unknown artifact check '+mode);