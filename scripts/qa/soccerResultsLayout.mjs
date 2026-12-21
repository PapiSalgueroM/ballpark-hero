// Remote-only fixtures and copied source builds for the two results layout fixes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {build as bundle} from 'esbuild';
export const ROOT=process.cwd(),BASE='afd8f6863681507693a3af34b6038e049dfcd419',OUT=path.resolve('soccer-results-layout-artifacts'),NOW=1791720000000,KEY='soccerCareerSave';
export const copy=v=>JSON.parse(JSON.stringify(v)),sha=v=>createHash('sha256').update(v).digest('hex');
export const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:30*1024*1024}).trim();
export function held(files){return files.map(file=>({file,sha256:sha(fs.readFileSync(file))}));}
export function seeded(seed,fn){const old=Math.random,oldNow=Date.now,draws=[];let n=seed>>>0;Math.random=()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);const v=((t^t>>>14)>>>0)/4294967296;draws.push(v);return v;};Date.now=()=>NOW;try{return{value:fn(),draws};}finally{Math.random=old;Date.now=oldNow;}}
export async function oracleBundle(browser=false){
 const loaded=[],temp=fs.mkdtempSync(path.join(os.tmpdir(),'results-layout-oracle-')),file=path.join(temp,'oracle.cjs');
 try{const r=await bundle({stdin:{contents:"export * as engine from './src/lib/soccerCareerEngine';export * as moments from './src/components/soccer-career/careerMoments';export * as reveal from './src/lib/soccerAwardReveal';export * as cup from './src/lib/soccerCareerCup';",resolveDir:ROOT},bundle:true,platform:browser?'browser':'node',format:browser?'iife':'cjs',globalName:browser?'ResultsOracle':undefined,outfile:browser?undefined:file,write:!browser,jsx:'automatic',alias:{'@':path.join(ROOT,'src')},define:{'import.meta.env':'{"PROD":true,"DEV":false}'},loader:{'.css':'empty','.svg':'empty','.png':'empty'},logLevel:'error',plugins:[{name:'held-production-source',setup(b){b.onLoad({filter:/\.(tsx?|json)$/},args=>{const relative=path.relative(ROOT,args.path).replaceAll('\\','/');if(!relative.startsWith('src/'))return;const raw=fs.readFileSync(args.path),contents=raw.toString('utf8').replaceAll('\r\n','\n');loaded.push({file:relative,rawSha256:sha(raw),compiledSha256:sha(contents)});return{contents,loader:relative.endsWith('.json')?'json':relative.endsWith('.tsx')?'tsx':'ts'};});}}]});return{value:browser?r.outputFiles[0].text:createRequire(path.join(ROOT,'package.json'))(file),loaded};}finally{fs.rmSync(temp,{recursive:true,force:true});}
}
export function nextPhase(B,input){const E=B.engine,c=copy(input),clubs=E.FALLBACK_CLUBS;switch(c.phase){
 case'newspaper':return E.dismissNewspaper(c);case'season_summary':return E.dismissSummary(c,clubs);
 case'ballon_dor':if(!c.pendingBallonDor.revealed)return B.reveal.revealBallonDorResult(c);if(E.bdorSpeechOpen(c))return E.giveBdorSpeech(c,'tears');return E.dismissBallonDor(c,clubs);
 case'world_cup':if(E.worldCupSpeechOpen(c))return E.giveWorldCupSpeech(c,'for_the_country');return E.dismissWorldCup(c,clubs);
 case'international_debut':return E.dismissDebut(c,clubs);case'rivalry_event':return E.dismissRivalryEvent(c,clubs);
 case'social_media_action':if(!c.socialMediaActionUsedThisSeason)return E.applySocialMediaAction(c,'stay_off');if(c.pendingCoverAthleteEvent)return E.handleCoverAthleteDecision(c,false);return E.dismissSocialMediaPhase(c,clubs);
 case'random_events':return E.applyEventChoice(c,0,clubs);case'moral_dilemma':if(c.pendingMoralDilemma)return E.applyMoralDilemmaChoice(c,1);return E.dismissMoralDilemma(c,clubs);
 case'red_card_appeal_result':return E.dismissAppealResult(c,clubs);case'transfer_window':return E.stayAtClub(c);
 case'rehab_choice':return E.applyRehabChoice(c,0);default:throw Error('Unsupported genuine preparation phase '+c.phase);
}}
function finish(B,start,seed){let c=start;const trace=[];for(let step=0;step<32&&c.phase!=='playing';step++){const input=copy(c),result=seeded(seed+step,()=>nextPhase(B,input));assert.notEqual(JSON.stringify(result.value),JSON.stringify(input),'Actual preparation callback advances');trace.push({phase:input.phase,input,...result});c=result.value;}assert.equal(c.phase,'playing');return{state:c,trace};}
export function prepare(B){
 const captured=JSON.parse(fs.readFileSync('scripts/data/careerLeagueWorldSaves1100.json','utf8')).saves.find(v=>v.id==='ere'&&v.kind==='player');assert(captured);
 const repaired=seeded(600,()=>B.engine.repairCareer(copy(captured.state)));const initial=repaired.value;
 const first=seeded(601,()=>B.engine.advanceProSeason(copy(initial),B.engine.FALLBACK_CLUBS));const settled=finish(B,first.value,610);
 let chosen=null;const searched=[];
 for(let seed=1;seed<=80;seed++){const result=seeded(seed,()=>B.engine.advanceProSeason(copy(settled.state),B.engine.FALLBACK_CLUBS)),c=result.value,run=B.cup.readCupRun(c.pendingSummary),history=(c.intlHistory??[]).find(h=>h.year===c.pendingSummary?.year&&h.short==='World Cup');searched.push({seed,phase:c.phase,year:c.pendingSummary?.year,cup:run?.result,tournament:c.pendingTournament?.short,history});if(c.phase==='newspaper'&&run&&B.cup.cupExitLine(run)&&c.pendingTournament&&history&&history.champion.length>=9&&history.myResult.length>=10){chosen={seed,input:settled.state,...result};break;}}
 assert(chosen,'Bounded actual2030 newspaper/cup-exit/tournament fixture with a genuine long champion and result exists; old compiled clipping must still be measured');
 const summary=seeded(900,()=>B.engine.dismissNewspaper(copy(chosen.value)));assert.equal(summary.value.phase,'season_summary');
 const continuation=finish(B,summary.value,950),world=continuation.trace.find(t=>t.phase==='world_cup'&&!B.engine.worldCupSpeechOpen(t.input)),transfer=continuation.trace.find(t=>t.phase==='transfer_window');assert(world&&transfer,'Actual result continuations include world cup and transfer window');
 const preparation={scope:'Existing complete ere2028 save, then genuine current unchanged engine2029 advancement and actual continuation callbacks. Selected2030 result is actual seeded advance, never an edited result or forced phase.',captured,repaired,first,settled,chosen,summary,continuation,searched};
 fs.writeFileSync(path.join(OUT,'preparation.json'),JSON.stringify(preparation,null,2));return{newspaper:chosen.value,summary:summary.value,world:world.input,transfer:transfer.input,preparation};
}
// Full pre-fix source builds run in the historical job. In the current
// build put back just the original layout so the engine, save handling,
// tournament visibility rules and all later imports stay on HEAD.
export function restoreLayout(file, current) {
 const ref = '09df145abfb241679022b41903d2f19bc254ebf9';
 assert.equal(git('rev-parse', ref + '^{tree}'), '3d527d2a120e909132bbbde53148d140b6a014e1');
 const before = git('show', ref + ':' + file);
 const one = (text, pattern) => {
   const matches = text.match(pattern);
   assert.equal(matches?.length, 1, 'One original layout anchor: ' + pattern);
   return matches[0];
 };
 if (file === 'src/pages/SoccerCareer.tsx') {
   for (const bottom of ['bottom-[5.5rem]', 'bottom-5']) {
     const original = (before.match(/className="fixed bottom-[^"]+"/g) ?? [])
       .filter(line => line.startsWith('className="fixed ' + bottom + ' right-4 z-40 '));
     assert.equal(original.length, 1, 'Exact pre-fix floating utility class');
     const live = (current.match(/className="relative min-h-11 flex-1 [^"]+"/g) ?? [])
       .filter(line => line.includes('min-[1200px]:fixed min-[1200px]:' + bottom + ' '));
     assert.equal(live.length, 1, 'Exact mobile utility layout');
     current = current.replace(live[0], () => original[0]);
   }
   return current;
 }
 assert.equal(file, 'src/components/soccer-career/InternationalPanel.tsx');
 const oldName = one(before, /<span className="flex-1 min-w-0 truncate font-semibold">\{h.short\}<\/span>/g);
 const liveName = one(current, /<span className="flex-1 min-w-0 break-words font-semibold">\{h.short\}<\/span>/g);
 const oldChampion = one(before, /<span className="truncate max-w-\[70px\]">\{h.champion\}<\/span>/g);
 const liveChampion = one(current, /<span className="min-w-0 break-words">\{h.champion\}<\/span>/g);
 // Use one row again. The result, year and winner now share its width.
 const block = one(current, /<div className="flex items-start gap-2">\s*<span [^>]*>\{h.year\}<\/span>[\s\S]*?\{h.short\}<\/span>\s*<\/div>\s*<div className="flex items-start justify-between gap-2">/g);
 const row = block.replace('items-start','items-center').replace(liveName, () => oldName)
   .replace(/\s*<\/div>\s*<div className="flex items-start justify-between gap-2">$/, '');
 return current.replace(block, () => row).replace(liveChampion, () => oldChampion);
}
export async function originalLayout(id,file){
 const current=fs.readFileSync(file),original=Buffer.from(restoreLayout(file,current.toString('utf8'))),temp=fs.mkdtempSync(path.join(os.tmpdir(),'results-layout-'+id+'-')),archive=path.join(temp,'base.tar'),tree=path.join(temp,'tree'),loaded=[];let targetCount=0;
 assert.notEqual(sha(current),sha(original),'Copied original layout actually differs');fs.mkdirSync(tree);
 execFileSync('git',['archive','--format=tar','--output='+archive,'HEAD']);execFileSync('tar',['-xf',archive,'-C',tree]);
 assert.equal(sha(fs.readFileSync(path.join(tree,file))),sha(current),'Clean current layout source');
 fs.writeFileSync(path.join(tree,file),original);
 fs.symlinkSync(path.join(ROOT,'node_modules'),path.join(tree,'node_modules'),'dir');
 const {build}=await import('vite'),previousCwd=process.cwd();try{process.chdir(tree);await build({root:tree,configFile:path.join(tree,'vite.config.ts'),mode:'production',logLevel:'warn',build:{outDir:path.join(tree,'dist'),emptyOutDir:true},plugins:[{name:'held-copied-tree',enforce:'pre',transform(source,module){const relative=path.relative(tree,module.split('?')[0]).replaceAll('\\','/');if(!relative.startsWith('src/'))return;const raw=fs.readFileSync(module.split('?')[0]);if(relative===file){targetCount++;assert.equal(sha(raw),sha(original),'Selected source is actual original bytes');}loaded.push({file:relative,rawSha256:sha(raw),compiledSha256:sha(source),original:relative===file});}}]});}finally{process.chdir(previousCwd);}
 assert.equal(targetCount,1);assert.equal(sha(fs.readFileSync(file)),sha(current),'Product source unchanged during copied build');const retained=path.join(OUT,'copied-source',id);fs.mkdirSync(retained,{recursive:true});fs.writeFileSync(path.join(retained,'current.tsx'),current);fs.writeFileSync(path.join(retained,'original.tsx'),original);const styles=[];for(const entry of fs.readdirSync(path.join(tree,'dist','assets'))){if(!entry.endsWith('.css'))continue;const raw=fs.readFileSync(path.join(tree,'dist','assets',entry));fs.writeFileSync(path.join(retained,entry),raw);styles.push({file:path.relative(OUT,path.join(retained,entry)),sha256:sha(raw),bytes:raw.length});}assert(styles.length,'Actual copied Tailwind CSS retained');return{id,file,dir:path.join(tree,'dist'),cleanup:temp,retainedSource:{current:path.relative(OUT,path.join(retained,'current.tsx')),original:path.relative(OUT,path.join(retained,'original.tsx'))},styles,targetCount,beforeSha256:sha(current),afterSha256:sha(original),base:git('rev-parse','HEAD'),baseTree:git('rev-parse','HEAD^{tree}'),layoutSource:'09df145abfb241679022b41903d2f19bc254ebf9',tailwindScope:'Actual copied tree is the build cwd and its own original/current source files are scanned by its original Tailwind config, not transformed strings outside the content scan.',loaded};
}
export function dependencies(mode){
 const file=path.join(OUT,'dependencies-before.json'),packagesFiles=held(['package.json','package-lock.json']);
 if(mode==='before'){const lock=JSON.parse(fs.readFileSync('package-lock.json','utf8')),packages=[];for(const[d,m]of Object.entries(lock.packages)){const f=path.join(d,'package.json');if(!d.startsWith('node_modules/')||!fs.existsSync(f)||!m.version)continue;const a=JSON.parse(fs.readFileSync(f,'utf8'));assert.equal(a.version,m.version);packages.push({directory:d,name:a.name,version:a.version});}assert(packages.length);fs.writeFileSync(file,JSON.stringify({packagesFiles,packages},null,2));}
 else{const before=JSON.parse(fs.readFileSync(file,'utf8'));assert.deepEqual(packagesFiles,before.packagesFiles);for(const p of before.packages){const a=JSON.parse(fs.readFileSync(path.join(p.directory,'package.json'),'utf8'));assert.equal(a.name,p.name);assert.equal(a.version,p.version);}fs.writeFileSync(path.join(OUT,'dependencies-after.json'),JSON.stringify({...before,browserPackage:JSON.parse(fs.readFileSync('node_modules/playwright/package.json','utf8')).version},null,2));}console.log('PASS installed locked dependencies and package bytes '+mode);
}
if(process.argv[2]==='dependencies'){assert(process.env.CI);fs.mkdirSync(OUT,{recursive:true});dependencies(process.argv[3]);}

if(process.argv[2]==='units'){
 const report=JSON.parse(fs.readFileSync(path.join(OUT,'units.json'),'utf8'));assert.equal(report.success,true);assert.equal(report.numFailedTests,0);assert.equal(report.numPendingTests,0);assert.equal(report.numTodoTests??0,0);
 for(const file of ['careerRecordedStats.test.tsx','phonePanelFocus.test.tsx']){const result=report.testResults.find(v=>v.name.endsWith('/'+file));assert(result&&result.assertionResults.length>0);assert(result.assertionResults.every(v=>v.status==='passed'),file+' all actual assertions passed');}
 console.log('PASS actual nonempty recorded-facts and phone suites: '+report.numPassedTests+' assertions, no skipped/pending/todo cases');
}