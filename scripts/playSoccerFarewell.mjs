// Actual built route. The isolated Chromium oracle uses the unchanged current engine.
import './lib/offlineTransport.cjs';
import { closeCareerContext, serveCareerAsset } from './lib/closeCareerContext.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import pw from './lib/playwrightLoader.mjs';
import { answerConsent, storedConsent } from './lib/answerConsent.mjs';
import { prepareCareerActivity } from './lib/prepareCareerActivity.mjs';
import { captureShippedFonts } from './lib/captureShippedFonts.mjs';
import {OUT,NOW,copy,sha,git,bundleFarewell,sourceReceipt,assertFarewellRehab} from './qa/soccerFarewellKit.mjs';
assert(process.env.CI,'Soccer farewell native proof runs remotely');
const out=path.join(OUT,'native');fs.mkdirSync(out,{recursive:true});
const fixtures=JSON.parse(fs.readFileSync(path.join(OUT,'native-fixtures.json'),'utf8'));
const heldFiles=['scripts/lib/closeCareerContext.mjs','scripts/lib/prepareCareerActivity.mjs','src/lib/soccerCareerFarewell.ts','src/lib/soccerCareerEngine.ts','src/components/soccer-career/FarewellSeasonCard.tsx','src/pages/SoccerCareer.tsx','src/lib/soccerAwardReveal.ts','src/components/career/AwardsNightCard.tsx','src/components/CookieConsent.tsx','scripts/playSoccerFarewell.mjs','scripts/qa/soccerFarewellKit.mjs'];
const sourceBefore=sourceReceipt(heldFiles),oracleBundle=(await bundleFarewell({browser:true})).value;
const port=await new Promise((resolve,reject)=>{const s=createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const n=s.address().port;s.close(()=>resolve(n));});}),base='http://127.0.0.1:'+port;
const host=spawn(process.execPath,['scripts/lib/hostLikeServer.mjs','dist',String(port)],{stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Host startup timeout')),15000);host.stdout.on('data',v=>{if(String(v).includes('host-like server:')){clearTimeout(timer);resolve();}});host.once('error',reject);host.once('exit',v=>reject(Error('Host exited '+v)));});
const browser=await pw.chromium.launch({headless:true}),report={head:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),cases:[],checks:0,controls:[],forwarded:0,sourceBefore,bootstrapSources:[],bootstrapScope:'Unfiltered site reload-to-ready observations retain every startup value and caller stack. These observations are not paired with the already-loaded engine oracle. Exact read/action RNG comparisons begin after app startup.',scope:'Actual production actions and complete unchanged Chromium helper/engine outputs. Observation controls are copied retained data, not served source mutations.'};
const layoutFailures=v=>[...(Math.abs(v.viewport.inner.width-v.viewport.requested.width)>1||v.viewport.client.width>v.viewport.requested.width+1||(v.viewport.visual&&Math.abs(v.viewport.visual.scale-1)>0.01)?['viewport-scale']:[]),...(v.overflow?['overflow']:[]),...(v.stableFrames<4||v.finiteAnimations||v.fonts!=='loaded'||v.fontFaces.some(f=>f.status==='error')?['readiness']:[]),...(v.required.some(c=>!c.inside||!c.painted)?['painted-target']:[]),...(v.required.some(c=>c.touchFloor>0&&(c.width<c.touchFloor-0.5||c.height<c.touchFloor-0.5))?['touch-size']:[])];
const returnFailures=v=>[...(v.focus?[]:['focus']),...(JSON.stringify(v.before)===JSON.stringify(v.after)?[]:['body-page'])];
function diffs(a,b,p='$'){if(JSON.stringify(a)===JSON.stringify(b))return[];if(!a||!b||typeof a!=='object'||typeof b!=='object')return[{path:p,expected:a,actual:b}];return [...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>diffs(a[k],b[k],p+'.'+k));}
try{for(const width of [320,390,1280])for(const fixture of fixtures){const id=width+'-'+fixture.id,row={id,width,fixture:fixture.id,checks:0,shots:[],layouts:[],pairs:[],reloads:[],rng:[],bootstrap:[],restorations:[],errors:[],assetErrors:[],blocked:[],fontsUsed:[],preparationScope:fixture.scope};report.cases.push(row);
 const context=await browser.newContext({viewport:{width,height:width===320?568:width===390?844:900},hasTouch:width<1000,isMobile:width<1000}),page=await context.newPage(),oracleContext=await browser.newContext(),oracle=await oracleContext.newPage();
 const verifyFonts=captureShippedFonts(page,base);
 await oracleContext.route('**/*',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body>Isolated engine oracle</body></html>'}));await oracle.goto(base+'/oracle');await oracle.addScriptTag({content:oracleBundle});
 const check=(v,label)=>{assert(v,id+': '+label);row.checks++;report.checks++;};
 const save=(name,value)=>{const file=id+'-'+name+'.json';fs.writeFileSync(path.join(out,file),JSON.stringify(value,null,2));return file;};
 const bytes=()=>page.evaluate(key=>localStorage.getItem(key),fixture.key);
 const bodyState=()=>page.evaluate(()=>({y:scrollY,inline:document.body.style.overflow,computed:getComputedStyle(document.body).overflow,locked:document.body.getAttribute('data-scroll-locked'),declarations:Array.from(document.body.style).sort().map(name=>({name,value:document.body.style.getPropertyValue(name),priority:document.body.style.getPropertyPriority(name)})),pointerEvents:getComputedStyle(document.body).pointerEvents,marginRight:getComputedStyle(document.body).marginRight,position:getComputedStyle(document.body).position}));
 const activate=async locator=>{if(width===1280){await locator.focus();await locator.press('Enter');}else await locator.tap();};
 async function centerControl(name,locator){const before=await bodyState();await locator.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));const after=await bodyState();row.scrolls.push({name,before,after,rect:await locator.evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};})});}
 async function expected(op,input,seed=40,argument=null){return oracle.evaluate(({op,input,seed,argument,now})=>{const B=FarewellOracle;let n=seed>>>0;const draws=[],old=Math.random,oldNow=Date.now;Math.random=()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);const v=((t^t>>>14)>>>0)/4294967296;draws.push(v);return v;};Date.now=()=>now;try{
     // The v1 header belongs to the saved envelope. The game decodes it
     // before the action and appends it after any new career fields.
     if(op!=='load'){
       if(input.saveVersion!==1)throw Error('Expected a version 1 career after first save');
       delete input.saveVersion;
     }
     let value;switch(op){case 'load':value=B.engine.repairCareer(input);B.moments.settleLoadedMoments(value);value={...value,saveVersion:1};break;case 'announce':value=B.engine.announceFarewellSeason({...input,inSeasonRatings:true},B.engine.FALLBACK_CLUBS);break;case 'next':value=B.engine.advanceProSeason(input,B.engine.FALLBACK_CLUBS,true);break;case 'read':value={plan:B.farewell.readSoccerFarewell(input),eligibility:B.farewell.farewellEligibility(input),complete:B.farewell.farewellSeasonComplete(input)};break;case 'reveal':value=B.reveal.revealBallonDorResult(input);break;case 'speech':value=B.engine.giveBdorSpeech(input,argument);break;case 'world-speech':value=B.engine.giveWorldCupSpeech(input,argument);break;case 'summary':value=B.engine.dismissSummary(input,B.engine.FALLBACK_CLUBS);break;case 'newspaper':value=B.engine.dismissNewspaper(input);break;case 'ballon_dor':value=B.engine.dismissBallonDor(input,B.engine.FALLBACK_CLUBS);break;case 'international_debut':value=B.engine.dismissDebut(input,B.engine.FALLBACK_CLUBS);break;case 'world_cup':value=B.engine.dismissWorldCup(input,B.engine.FALLBACK_CLUBS);break;case 'rivalry_event':value=B.engine.dismissRivalryEvent(input,B.engine.FALLBACK_CLUBS);break;case 'rehab_choice':value=B.engine.applyRehabChoice(input,argument??1);break;default:throw Error('Unknown oracle operation '+op);}
     if(op!=='read'&&op!=='load')value={...value,saveVersion:1};
     return{value,draws};
   }finally{Math.random=old;Date.now=oldNow;}},{op,input:copy(input),seed,argument,now:NOW});}
 async function seedPage(seed){
   await prepareCareerActivity(page,bytes);
   await page.evaluate(seed=>{window.__farewellOldRandom=Math.random;let n=seed>>>0;window.__farewellDraws=[];Math.random=()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);const v=((t^t>>>14)>>>0)/4294967296;window.__farewellDraws.push(v);return v;};},seed);}
 async function stopSeed(name,wanted){const actual=await page.evaluate(()=>{const d=window.__farewellDraws;Math.random=window.__farewellOldRandom;return d;});const file=save(name+'-rng',{expected:wanted,actual});row.rng.push({name,file,expectedSha256:sha(JSON.stringify(wanted)),actualSha256:sha(JSON.stringify(actual))});check(JSON.stringify(actual)===JSON.stringify(wanted),name+': exact engine and read RNG vector');}
 async function pair(name,input,wanted,actual){const expectedBytes=JSON.stringify(wanted),actualState=JSON.parse(actual),diff=diffs(wanted,actualState),file=save(name+'-whole-save',{input,expected:wanted,actual:actualState,expectedBytes,actualBytes:actual,expectedSha256:sha(expectedBytes),actualSha256:sha(actual),diff});row.pairs.push({name,file,diffCount:diff.length});check(actual===expectedBytes,name+': complete saved state and bytes equal unchanged Chromium oracle');}
 async function reload(name,held){await page.evaluate(()=>sessionStorage.setItem('farewell-reload-monitor','1'));await page.reload({waitUntil:'networkidle'});const actual=await bytes(),file=save(name+'-raw-reload',{before:held,after:actual,beforeSha256:sha(held),afterSha256:sha(actual)});row.reloads.push({name,file});
  const observed=await page.evaluate(()=>{const calls=window.__farewellBootstrapCalls;Math.random=window.__farewellBootstrapOldRandom;return{calls,draws:calls.map(v=>v.value),elapsedMs:performance.now()-window.__farewellBootstrapStart};}),assets=[];
  for(const call of observed.calls)for(const match of call.stack.matchAll(/https?:\/\/[^\s)]+/g)){const url=match[0].replace(/:\d+:\d+$/,'');if(!url.startsWith(base+'/assets/'))continue;const relative='dist'+decodeURIComponent(new URL(url).pathname),raw=fs.readFileSync(relative),receipt={url,file:relative,sha256:sha(raw),bytes:raw.length};if(!assets.some(v=>v.url===url))assets.push(receipt);if(!report.bootstrapSources.some(v=>v.file===relative)){const retained='bootstrap-sources/'+path.basename(relative);fs.mkdirSync(path.join(out,'bootstrap-sources'),{recursive:true});fs.writeFileSync(path.join(out,retained),raw);report.bootstrapSources.push({...receipt,retained});}}
  const observationFile=save(name+'-bootstrap',{...observed,assets,scope:'unfiltered-site-reload-to-ready',startedBeforeModules:true,callerFilter:false,engineOracleComparison:false,rawReload:file,beforeSha256:sha(held),afterSha256:sha(actual)});row.bootstrap.push({name,file:observationFile,rawReload:file,drawCount:observed.draws.length,drawsSha256:sha(JSON.stringify(observed.draws)),callsSha256:sha(JSON.stringify(observed.calls))});check(actual===held,name+': raw reload keeps every saved byte');check(observed.calls.every(v=>Number.isFinite(v.value)&&v.value>=0&&v.value<1&&typeof v.stack==='string'&&v.stack.length>0)&&Number.isFinite(observed.elapsedMs)&&observed.elapsedMs>=0,name+': complete unfiltered startup values and caller stacks retained');return actual;}
 async function measure(name,target,requiredSelectors,touchFloor=44){await page.evaluate(async()=>{await document.fonts.ready;});const v=await target.evaluate(async(e,{requested,requiredSelectors,touchFloor})=>{const rect=n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom};};const sample=()=>{const viewport={requested,inner:{width:innerWidth,height:innerHeight},client:{width:document.documentElement.clientWidth,height:document.documentElement.clientHeight},visual:visualViewport?{width:visualViewport.width,height:visualViewport.height,scale:visualViewport.scale}:null};const inspect=n=>{const clip={left:0,right:requested.width,top:0,bottom:requested.height},r=rect(n),s=getComputedStyle(n),ancestor=[];for(let p=n.parentElement;p;p=p.parentElement){const style=getComputedStyle(p),a=rect(p);if(/auto|scroll|hidden/.test(style.overflowY)){clip.top=Math.max(clip.top,a.top);clip.bottom=Math.min(clip.bottom,a.bottom);ancestor.push({tag:p.tagName,top:p.scrollTop});}}const ix=Math.min(10,r.width/4),iy=Math.min(10,r.height/4),points=[[r.x+r.width/2,r.y+r.height/2],[r.left+ix,r.y+r.height/2],[r.right-ix,r.y+r.height/2],[r.x+r.width/2,r.top+iy],[r.x+r.width/2,r.bottom-iy]].map(([x,y])=>{const hit=document.elementFromPoint(x,y);return{x,y,insideTarget:!!hit&&(hit===n||n.contains(hit)),hit:hit?{tag:hit.tagName,label:hit.getAttribute('aria-label')??hit.textContent?.slice(0,120),className:hit.getAttribute('class')}:null};});return{selector:n.getAttribute('data-farewell-action'),label:n.getAttribute('aria-label')??n.textContent,width:r.width,height:r.height,rect:r,inside:r.left>=clip.left-0.5&&r.right<=clip.right+0.5&&r.top>=clip.top-0.5&&r.bottom<=clip.bottom+0.5,painted:points.every(p=>p.insideTarget)&&s.visibility!=='hidden'&&Number(s.opacity)===1,points,ancestor};};const required=requiredSelectors.map(selector=>{const n=selector==='@target'?e:document.querySelector(selector);if(!n)throw Error('Missing actual control '+selector);return{...inspect(n),selector,touchFloor};});return{viewport,rect:rect(e),required,overflow:document.documentElement.scrollWidth>requested.width+1,finiteAnimations:document.getAnimations().filter(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)).length,fonts:document.fonts.status,fontFaces:[...document.fonts].map(f=>({family:f.family,status:f.status})),pageY:scrollY};};let last='',stableFrames=0,v;const start=performance.now();do{await new Promise(requestAnimationFrame);v=sample();const sig=JSON.stringify(v);stableFrames=sig===last?stableFrames+1:1;last=sig;if(stableFrames>=4&&!v.finiteAnimations&&v.fonts==='loaded')return{...v,stableFrames};}while(performance.now()-start<10000);return{...v,stableFrames};},{requested:page.viewportSize(),requiredSelectors,touchFloor});row.layouts.push({name,...v});check(v.required.length>0&&layoutFailures(v).length===0,name+': actual viewport, five painted points, recorded touch floor, four stable frames and settled fonts/animations');return v;}
 async function shot(name,target,required,touchFloor=44){await measure(name,target,required,touchFloor);const file=id+'-'+name+'.png';await page.screenshot({path:path.join(out,file),fullPage:false});row.shots.push({file,sha256:sha(fs.readFileSync(path.join(out,file)))});}
 async function openFarewell(){
  const trigger=page.locator('[data-farewell-open]');await centerControl('farewell-opener',trigger);
  await trigger.evaluate(e=>e.addEventListener('click',()=>{window.__farewellClickState={y:scrollY,inline:document.body.style.overflow,computed:getComputedStyle(document.body).overflow,locked:document.body.getAttribute('data-scroll-locked'),declarations:Array.from(document.body.style).sort().map(name=>({name,value:document.body.style.getPropertyValue(name),priority:document.body.style.getPropertyPriority(name)})),pointerEvents:getComputedStyle(document.body).pointerEvents,marginRight:getComputedStyle(document.body).marginRight,position:getComputedStyle(document.body).position};},{capture:true,once:true,passive:true}));
  await measure('actual-opener',trigger,['[data-farewell-open]']);await activate(trigger);
  const before=await page.evaluate(()=>window.__farewellClickState),dialog=page.locator('[data-farewell-dialog]');await dialog.waitFor();
  await page.waitForFunction(()=>document.querySelector('[data-farewell-dialog]')?.contains(document.activeElement),null,{timeout:2000});
  check((await bodyState()).y===before.y,'Modal opening retains actual click-time page position');check((await bodyState()).computed==='hidden','Shared dialog locks body scrolling');
  return{trigger,before,dialog};
 }
 async function closeFarewell(opened,escape=false){
  // Release AW: the dialog library ignores an Escape that reaches it before the open dialog has rendered as the top layer. Measured on two
  // runners (rAW-f2-p1, rAW-f2-p2) with this walk's own steps between a keyboard open and the Escape, about 22 ms: 34 of 80 were ignored,
  // each with no other layer on the page and nothing else taking the key, and a second Escape closed every one. Nobody presses Escape that
  // soon after Enter, but the bound plan step of this walk did, and it went red about every second run at 1280. So the keyboard close now
  // waits for the measured, settled dialog first, like the first Escape of a journey always did.
  if(escape){await measure('before-escape',opened.dialog,['[data-farewell-cancel]','[data-farewell-help-open]','[data-farewell-dialog] > button:last-child']);await page.keyboard.press('Escape');}else await activate(opened.dialog.locator('[data-farewell-cancel]'));
  await opened.dialog.waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('[data-farewell-open]')===document.activeElement,null,{timeout:2000});
  const value={before:opened.before,after:await bodyState(),focus:await opened.trigger.evaluate(e=>e===document.activeElement)};row.restorations.push(value);
  check(returnFailures(value).length===0,'Back or Escape restores exact opener body and click-time page');return value;
 }
 async function commit(name,op,locator,seed,argument=null){
  const input=JSON.parse(await bytes()),wanted=await expected(op,input,seed,argument);
  await locator.scrollIntoViewIfNeeded();await seedPage(seed);await activate(locator);
  await page.waitForFunction(({key,expected})=>localStorage.getItem(key)===expected,{key:fixture.key,expected:JSON.stringify(wanted.value)},{timeout:7000});
  const actual=await bytes();await pair(name,input,wanted.value,actual);await stopSeed(name,wanted.draws);row.actions.push({name,op,seed,argument,from:input.phase,to:JSON.parse(actual).phase});return actual;
 }
 try{
  row.actions=[];row.legacyControls=[];row.scrolls=[];
  await context.route('**/*',async route=>{const req=route.request(),url=req.url();if(url.startsWith(base+'/'))return serveCareerAsset(route,base);if(url.startsWith('data:'))return route.continue();row.blocked.push({url,method:req.method()});if(req.method()!=='GET')return route.fulfill({status:200,contentType:'application/json',body:'{}'});if(url.includes('/rest/v1/'))return route.fulfill({status:200,contentType:'application/json',body:'[]'});return route.abort();});
  await context.addInitScript(({key,input,now})=>{
   if(!sessionStorage.getItem('farewell-fixture:'+key)){localStorage.setItem(key,JSON.stringify(input));localStorage.setItem('dukb-guest-handle','CornerCaptain');sessionStorage.setItem('farewell-fixture:'+key,'1');}
   Date.now=()=>now;
   if(sessionStorage.getItem('farewell-reload-monitor')){sessionStorage.removeItem('farewell-reload-monitor');window.__farewellBootstrapOldRandom=Math.random;window.__farewellBootstrapCalls=[];window.__farewellBootstrapStart=performance.now();Math.random=()=>{const value=window.__farewellBootstrapOldRandom();window.__farewellBootstrapCalls.push({value,stack:new Error('Unfiltered startup Math.random').stack});return value;};}
  },{key:fixture.key,input:fixture.input,now:NOW});
  page.on('pageerror',e=>row.errors.push(String(e)));page.on('requestfailed',r=>{if(r.url().startsWith(base+'/assets/'))row.assetErrors.push({url:r.url(),error:r.failure()?.errorText});});page.on('response',r=>{if(r.url().startsWith(base+'/assets/')&&r.status()>=400)row.assetErrors.push({url:r.url(),status:r.status()});});
  await page.goto(base+'/soccer-career',{waitUntil:'networkidle'});
  row.fontsUsed=await verifyFonts();
  const consent=page.getByRole('region',{name:'Cookie choices',exact:true});await consent.waitFor();await consent.scrollIntoViewIfNeeded();
  const cookie=await measure('actual-cookie-choice',consent,['[aria-label="Cookie choices"] button:first-of-type','[aria-label="Cookie choices"] button:last-of-type']);
  assert.equal(await answerConsent(page,{press:activate,visibleBanner:consent}),'rejected');await consent.waitFor({state:'hidden'});
  check(await storedConsent(page)==='rejected','Actual essential-only consent saved');
  // The original input remains unversioned. Wait for the first write
  // from the mounted game, then check every byte against the oracle.
  const loaded=await expected('load',fixture.input);
  await page.waitForFunction(({key,initial})=>localStorage.getItem(key)!==initial,
    {key:fixture.key,initial:JSON.stringify(fixture.input)});
  let held=await bytes();await pair('first-load',fixture.input,loaded.value,held);await reload('initial',held);
  const initial=JSON.parse(held),sourceCount=initial.seasons.length,sourceAge=initial.age;
  await seedPage(20);const opened=await openFarewell(),help=await opened.dialog.locator('[data-farewell-help]').textContent();
  for(const words of ['no undo','Example:','queued','forced retirement'])check(help.includes(words),'First rules explain '+words);
  const year=initial.seasons[initial.seasons.length-1].year+1,yearLabel=year+'/'+String(year+1).slice(-2);check((await opened.dialog.textContent()).includes(yearLabel),'Actual proposed year is exactly the saved source year plus one');
  check((await opened.dialog.locator('[data-farewell-title]').textContent()).includes('Announce your last season'),'Actual announcement title visible');
  if(fixture.id==='normal')await shot('first-rules',opened.dialog,['[data-farewell-cancel]','[data-farewell-help-open]','[data-farewell-review-open]','[data-farewell-dialog] > button:last-child']);
  await activate(opened.dialog.locator('[data-farewell-review-open]'));await opened.dialog.locator('[data-farewell-review]').waitFor();
  await measure('review',opened.dialog,['[data-farewell-cancel]','[data-farewell-help-open]','[data-farewell-confirm]','[data-farewell-dialog] > button:last-child']);
  await activate(opened.dialog.locator('[data-farewell-help-open]'));check(await opened.dialog.locator('[data-farewell-help]').count()===1,'Help can reopen before commitment');
  await activate(opened.dialog.locator('[data-farewell-help-open]'));check(await opened.dialog.locator('[data-farewell-review]').count()===1,'Help returns to the existing review');
  const restoration=await closeFarewell(opened,true);check(await bytes()===held,'All guide, review and Escape reads retain every saved byte');await stopSeed('readonly-help',[]);
  await seedPage(21);const back=await openFarewell();check(await back.dialog.locator('[data-farewell-help]').count()===1,'Rules appear on each open');await closeFarewell(back);check(await bytes()===held,'Back retains every saved byte');await stopSeed('readonly-back',[]);
  const chosen=await openFarewell();await activate(chosen.dialog.locator('[data-farewell-review-open]'));await shot('announcement-review',chosen.dialog,['[data-farewell-cancel]','[data-farewell-help-open]','[data-farewell-confirm]','[data-farewell-dialog] > button:last-child']);
  held=await commit('announce-once','announce',chosen.dialog.locator('[data-farewell-confirm]'),fixture.id==='suggestion'?fixture.seed:77);
  await chosen.dialog.waitFor({state:'hidden'});const announced=JSON.parse(held),plan=(await expected('read',announced)).value.plan;check(!!plan,'Actual announcement is context-bound in the whole save');
  if(fixture.id==='suggestion'){check(announced.age===sourceAge,'Already-aged pending year has no extra birthday');check(announced.seasons.length===sourceCount+1,'Suggestion plays exactly its one pending recorded year');}
  else{check(announced.age===sourceAge&&announced.seasons.length===sourceCount&&announced.phase==='playing','Playing declaration saves only the plan');}
  await reload('announced',held);
  if(fixture.id!=='suggestion'){
   await seedPage(22);const planned=await openFarewell();check((await planned.dialog.textContent()).includes('Your announcement is saved'),'Bound plan has truthful read-only guide');check(await planned.dialog.locator('[data-farewell-confirm]').count()===0,'Saved plan cannot be confirmed again');await closeFarewell(planned,true);check(await bytes()===held,'Bound-plan help is a read-only view');await stopSeed('readonly-bound-plan',[]);
   const next=page.locator('[data-career-action-bar]').getByRole('button',{name:'Next Season',exact:true});await next.scrollIntoViewIfNeeded();await measure('actual-next-season',next,['[data-career-action-bar] button:first-of-type']);held=await commit('final-year-once','next',next,fixture.seed);
  }
  const played=JSON.parse(held);check(played.age===plan.sourceAge+1,'Final year has exactly one source birthday');
  if(fixture.id==='rehab')check(played.phase==='rehab_choice','Actual seeded final-year injury opens real rehab decision');
  else check(played.seasons.length===sourceCount+1,'Actual final year appends exactly one saved record');
  await reload('played',held);
  let recovered;
  for(let step=0;step<12&&!JSON.parse(held).retired;step++){
   const state=JSON.parse(held),phase=state.phase;check(['newspaper','season_summary','ballon_dor','international_debut','world_cup','rivalry_event','rehab_choice'].includes(phase),'Actual endpoint stays before any new gameplay window: '+phase);
   if(phase==='ballon_dor'&&!state.pendingBallonDor.revealed){
    const want=await expected('reveal',state,700+step);await seedPage(700+step);
    await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).pendingBallonDor?.revealed===true,fixture.key,{timeout:12000});held=await bytes();await pair('award-reveal-'+step,state,want.value,held);await stopSeed('award-reveal-'+step,want.draws);row.actions.push({name:'award-reveal-'+step,op:'reveal',from:phase,to:phase});
   }
   const nowState=JSON.parse(held);
   const speech=await oracle.evaluate(input=>{const E=FarewellOracle.engine;if(E.bdorSpeechOpen(input)){const option=E.SOCCER_BDOR_SPEECHES.find(v=>v.id==='tears');return{op:'speech',id:option.id,label:option.label};}if(E.worldCupSpeechOpen(input)){const option=E.SOCCER_WORLD_CUP_SPEECHES.find(v=>v.id==='for_the_country');return{op:'world-speech',id:option.id,label:option.label};}return null;},nowState);
   if(speech){const button=page.getByRole('button').filter({hasText:speech.label});check(await button.count()===1,'One actual eligible winner speech matches the unchanged engine label');held=await commit('winner-speech-'+step,speech.op,button,800+step,speech.id);}
   const op=phase==='season_summary'?'summary':phase;
   const control=phase==='rehab_choice'?page.getByRole('button',{name:/Follow the club's plan/}):page.getByRole('button',{name:/^Continue/});
   await centerControl('legacy-'+phase+'-'+step,control);
   const measured=await control.evaluate(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,label:e.textContent}));row.legacyControls.push({phase,...measured,meets44:measured.width>=44&&measured.height>=44,scope:'Existing ceremony or rehab controls are retained with their measured dimensions. New farewell controls alone claim the44px floor.'});
   // The final-year banner is already present, so all original finite animation and paint checks still apply.
   await measure('legacy-'+phase+'-'+step,control,['@target'],0);
   held=await commit('finish-'+phase+'-'+step,op,control,900+step,phase==='rehab_choice'?1:null);
   if(phase==='rehab_choice')recovered=JSON.parse(held);
  }
  const final=JSON.parse(held);check(final.retired&&final.phase==='retirement_ceremony','Actual results and queued ceremonies lead to retirement');check(final.seasons.length===sourceCount+1&&final.seasons[sourceCount].year===plan.year,'Endpoint appends no extra season or year');check(final.age===plan.sourceAge+1,'Endpoint adds no birthday');
  if(fixture.id==='ban'||fixture.id==='prison')check(final.seasons[sourceCount].apps===0&&final.seasons[sourceCount].club===(fixture.id==='ban'?'BANNED':'PRISON'),'Interrupted endpoint retains exact zero-appearance reason');
  if(fixture.id==='rehab'){
    check(final.seasons[sourceCount].injurySevere===true,'Actual generated severe injury remains recorded');
    check(!!recovered,'Recorded the actual choice before completing retirement');
    const ratings=await oracle.evaluate(states=>states.map(s=>FarewellOracle.engine.calcOverall(s,s.position)),[played,recovered]);
    assertFarewellRehab(played,recovered,final,sourceCount,ratings);
    check(final.seasons[sourceCount].apps===played.seasons[sourceCount].apps,'Rehab and retirement retain all pre-injury appearances');
  }
  if(fixture.id==='ceremonies'){check(row.actions.some(v=>v.op==='ballon_dor')&&row.actions.some(v=>v.op==='world_cup'),'Actual award and international queues are shown and continued before retirement');check(!final.pendingBallonDor&&!final.pendingTournament&&!final.pendingWorldCup,'All queued recorded ceremonies have been consumed');}
  check(await page.locator('[data-farewell-open]').count()===0&&await page.getByRole('button',{name:'Next Season',exact:true}).count()===0,'Retired endpoint has no farewell replay or next-season action');
  const retirement=page.getByRole('heading',{name:'RETIREMENT',exact:true});await retirement.scrollIntoViewIfNeeded();await shot('retirement-endpoint',retirement,['@target'],0);
  await reload('retired',held);check(JSON.parse(await bytes()).seasons.length===sourceCount+1,'Reload keeps exact final recorded endpoint');
  if(!report.controls.some(v=>v.name==='restoration')){const fault=copy(restoration);fault.focus=false;fault.after.y++;assert.notEqual(JSON.stringify(fault),JSON.stringify(restoration));assert.deepEqual(returnFailures(fault),['focus','body-page']);const changed=copy(fault);fault.focus=restoration.focus;fault.after=copy(restoration.after);assert.deepEqual(fault,restoration);check(returnFailures(fault).length===0&&await bytes()===held,'Copied focus/body detector full undo and raw-save hold');report.controls.push({name:'restoration',effective:true,failed:['focus','body-page'],observed:restoration,faulty:changed,restoredObservation:fault,restored:true});}
  if(!report.controls.some(v=>v.name==='geometry')){const probes=[];for(const [name,mutate,failed]of [['painted-size',v=>{v.required[0].points[0].insideTarget=false;v.required[0].painted=false;v.required[0].width=1;},['painted-target','touch-size']],['readiness',v=>{v.stableFrames=3;},['readiness']],['viewport',v=>{v.viewport.inner.width+=51;},['viewport-scale']]]){const fault=copy(cookie);mutate(fault);assert.notEqual(JSON.stringify(fault),JSON.stringify(cookie));assert.deepEqual(layoutFailures(fault),failed);const changed=copy(fault);fault.required=copy(cookie.required);fault.stableFrames=cookie.stableFrames;fault.viewport=copy(cookie.viewport);assert.deepEqual(fault,cookie);check(layoutFailures(fault).length===0&&await bytes()===held,'Copied '+name+' detector full undo and raw-save hold');probes.push({name,effective:true,failed,observed:cookie,faulty:changed,restoredObservation:fault,restored:true});}report.controls.push({name:'geometry',effective:true,restored:true,probes});}
  if(!report.controls.some(v=>v.name==='whole-save')){const fault=copy(final);fault.morale++;const changes=diffs(final,fault);assert.deepEqual(changes.map(v=>v.path),['$.morale']);const changed=copy(fault);fault.morale=final.morale;assert.deepEqual(fault,final);check(JSON.stringify(fault)===held&&await bytes()===held,'Copied whole-state detector full undo and raw-save hold');report.controls.push({name:'whole-save',effective:true,failed:['$.morale'],observed:final,faulty:changed,restoredObservation:fault,restored:true});}
  check(row.errors.length===0&&row.assetErrors.length===0,'No production page or owned asset exception');check(row.fontsUsed.length>=2,'Actual app loaded independently verified site fonts');row.ok=true;console.log('PASS '+id+' '+row.checks+' checks');
 }catch(error){row.ok=false;row.error=String(error.stack);row.failureBody=await bodyState().catch(()=>null);row.failureState=await bytes().catch(()=>null);row.failureViewport=await page.evaluate(()=>({width:innerWidth,height:innerHeight,clientWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,scale:visualViewport?.scale})).catch(()=>null);await page.screenshot({path:path.join(out,id+'-failure.png')}).catch(()=>{});console.log('FAIL '+id+' '+row.error);}finally{await closeCareerContext(context);await closeCareerContext(oracleContext);}
}}finally{await browser.close();host.kill();report.sourceAfter=sourceReceipt(heldFiles);assert.deepEqual(report.sourceAfter,sourceBefore);report.bootstrapSourceAfter=sourceReceipt(report.bootstrapSources.map(v=>v.file));assert.deepEqual(report.bootstrapSourceAfter,report.bootstrapSources.map(({file,sha256})=>({file,sha256})));report.failed=report.cases.filter(v=>!v.ok).length;fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
assert.equal(report.cases.length,18);assert.equal(report.controls.length,3);assert.equal(report.forwarded,0);assert.equal(report.failed,0);console.log('Soccer farewell native '+report.checks+' checks,18 journeys,3 copied observation controls,0 failures.');
