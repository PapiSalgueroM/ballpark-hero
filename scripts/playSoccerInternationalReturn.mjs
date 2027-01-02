// Actual built route. The isolated Chromium oracle uses the unchanged current engine.
import './lib/offlineTransport.cjs';
import { closeCareerContext, serveCareerAsset } from './lib/closeCareerContext.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import pw from './lib/playwrightLoader.mjs';
import { prepareCareerActivity } from './lib/prepareCareerActivity.mjs';
import { captureShippedFonts, shippedFontSources } from './lib/captureShippedFonts.mjs';
import { answerConsent, storedConsent } from './lib/answerConsent.mjs';
import {OUT,NOW,copy,sha,git,bundleInternationalReturn,sourceReceipt} from './qa/soccerInternationalReturnKit.mjs';
assert(process.env.CI,'Soccer comeback native proof runs remotely');
const out=path.join(OUT,'native');fs.mkdirSync(out,{recursive:true});
const recorded=JSON.parse(fs.readFileSync(path.join(OUT,'native-fixtures.json'),'utf8'));
// The original engine used seed 4 for Ghana's qualified summer. With
// in-season ratings enabled this exact input misses qualification. Keep
// that full journey too, and play the qualified summer on fixed seed 5.
const summer=recorded.find(f=>f.id==='tournament');
assert.equal(summer.seed,4);
assert(summer.played.value.pendingTournament.qualified && summer.played.value.pendingTournament.squad?.called);
const fixtures=[
  ...recorded.map(f=>f===summer?{...f,seed:5}:f),
  {...summer,id:'missed-qualification'},
];
const fontCache=process.env.FREE_KICK_FONT_CACHE;
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(fontCache,'manifest.json'),'utf8')),[],'No external font dependencies');
const fontManifest=JSON.parse(fs.readFileSync(path.join(fontCache,'shipped-fonts.json'),'utf8'));
assert.deepEqual(fontManifest,shippedFontSources(),'Prepared fonts match the app sources');
const heldFiles=['scripts/lib/closeCareerContext.mjs','scripts/lib/prepareCareerActivity.mjs','scripts/lib/captureShippedFonts.mjs','src/assets/fonts/fonts.css','src/lib/soccerInternationalReturn.ts','src/lib/soccerCareerEngine.ts','src/components/soccer-career/InternationalReturnCard.tsx','src/pages/SoccerCareer.tsx','src/components/CookieConsent.tsx','scripts/playSoccerInternationalReturn.mjs','scripts/qa/soccerInternationalReturnKit.mjs'];
const sourceBefore=sourceReceipt(heldFiles),oracleBundle=(await bundleInternationalReturn({browser:true})).value;
const port=await new Promise((resolve,reject)=>{const s=createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const n=s.address().port;s.close(()=>resolve(n));});}),base='http://127.0.0.1:'+port;
const host=spawn(process.execPath,['scripts/lib/hostLikeServer.mjs','dist',String(port)],{stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Host startup timeout')),15000);host.stdout.on('data',v=>{if(String(v).includes('host-like server:')){clearTimeout(timer);resolve();}});host.once('error',reject);host.once('exit',v=>reject(Error('Host exited '+v)));});
const browser=await pw.chromium.launch({headless:true}),report={head:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),cases:[],missedQualification:[],checks:0,controls:[],forwarded:0,fontManifest,sourceBefore,bootstrapSources:[],bootstrapScope:'Unfiltered site reload-to-ready observations retain every startup value and caller stack. These observations are not paired with the already-loaded engine oracle. Exact read/action RNG comparisons begin after app startup.',scope:'Actual production actions and complete unchanged Chromium helper/engine outputs. Observation controls are copied retained data, not served source mutations.'};
const layoutFailures=v=>[...(Math.abs(v.viewport.inner.width-v.viewport.requested.width)>1||v.viewport.client.width>v.viewport.requested.width+1||(v.viewport.visual&&Math.abs(v.viewport.visual.scale-1)>0.01)?['viewport-scale']:[]),...(v.overflow?['overflow']:[]),...(v.stableFrames<4||v.finiteAnimations||v.fonts!=='loaded'||v.fontFaces.some(f=>f.status==='error')?['readiness']:[]),...(v.required.some(c=>!c.inside||!c.painted)?['painted-target']:[]),...(v.required.some(c=>c.touchFloor>0&&(c.width<c.touchFloor-0.5||c.height<c.touchFloor-0.5))?['touch-size']:[])];
const returnFailures=v=>[...(v.focus?[]:['focus']),...(JSON.stringify(v.before)===JSON.stringify(v.after)?[]:['body-page'])];
function diffs(a,b,p='$'){if(JSON.stringify(a)===JSON.stringify(b))return[];if(!a||!b||typeof a!=='object'||typeof b!=='object')return[{path:p,expected:a,actual:b}];return [...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>diffs(a[k],b[k],p+'.'+k));}
try{for(const width of [320,390,1280])for(const fixture of fixtures){const id=width+'-'+fixture.id,row={id,width,fixture:fixture.id,checks:0,shots:[],layouts:[],pairs:[],reloads:[],rng:[],bootstrap:[],restorations:[],errors:[],assetErrors:[],blocked:[],fontsUsed:[],preparationScope:fixture.scope};if(fixture.id==='missed-qualification')report.missedQualification.push(row);
 else report.cases.push(row);
 const context=await browser.newContext({viewport:{width,height:width===320?568:width===390?844:900},hasTouch:width<1000,isMobile:width<1000}),page=await context.newPage(),oracleContext=await browser.newContext(),oracle=await oracleContext.newPage();
 await oracleContext.route('**/*',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body>Isolated engine oracle</body></html>'}));await oracle.goto(base+'/oracle');await oracle.addScriptTag({content:oracleBundle});
 const verifyFonts=captureShippedFonts(page,base);
 const check=(v,label)=>{assert(v,id+': '+label);row.checks++;report.checks++;};
 const save=(name,value)=>{const file=id+'-'+name+'.json';fs.writeFileSync(path.join(out,file),JSON.stringify(value,null,2));return file;};
 const bytes=()=>page.evaluate(key=>localStorage.getItem(key),fixture.key);
 const bodyState=()=>page.evaluate(()=>({y:scrollY,inline:document.body.style.overflow,computed:getComputedStyle(document.body).overflow,locked:document.body.getAttribute('data-scroll-locked'),declarations:Array.from(document.body.style).sort().map(name=>({name,value:document.body.style.getPropertyValue(name),priority:document.body.style.getPropertyPriority(name)})),pointerEvents:getComputedStyle(document.body).pointerEvents,marginRight:getComputedStyle(document.body).marginRight,position:getComputedStyle(document.body).position}));
 const activate=async locator=>{if(width===1280){await locator.focus();await locator.press('Enter');}else await locator.tap();};
 async function centerControl(name,locator){const before=await bodyState();await locator.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));const after=await bodyState();row.scrolls.push({name,before,after,rect:await locator.evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};})});}
 async function expected(op,input,seed=40){return oracle.evaluate(({op,input,seed,now})=>{const B=InternationalReturnOracle;let n=seed>>>0;const draws=[],old=Math.random,oldNow=Date.now;Math.random=()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);const v=((t^t>>>14)>>>0)/4294967296;draws.push(v);return v;};Date.now=()=>now;try{
     // The v1 header belongs to the saved envelope. The game decodes it
     // before the action and appends it after any new career fields.
     if(op!=='load'){
       if(input.saveVersion!==1)throw Error('Expected a version 1 career after first save');
       delete input.saveVersion;
     }
     let value;switch(op){case 'load':value=B.engine.repairCareer(input);B.moments.settleLoadedMoments(value);value={...value,saveVersion:1};break;case 'return':value=B.comeback.makeInternationallyAvailable(input);break;case 'next':value=B.engine.advanceProSeason(input,B.engine.FALLBACK_CLUBS,true);break;case 'read':value={receipt:B.comeback.readInternationalReturn(input),eligibility:B.comeback.internationalReturnEligibility(input)};break;case 'retire-international':value=B.engine.retireFromInternational(input);break;case 'newspaper':value=B.engine.dismissNewspaper(input);break;default:throw Error('Unknown oracle operation '+op);}
     if(op!=='read'&&op!=='load')value={...value,saveVersion:1};
     return{value,draws};
   }finally{Math.random=old;Date.now=oldNow;}},{op,input:copy(input),seed,now:NOW});}
 async function seedPage(seed){
   await prepareCareerActivity(page,bytes);
   await page.evaluate(seed=>{window.__comebackOldRandom=Math.random;let n=seed>>>0;window.__comebackDraws=[];Math.random=()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);const v=((t^t>>>14)>>>0)/4294967296;window.__comebackDraws.push(v);return v;};},seed);}
 async function stopSeed(name,wanted){const actual=await page.evaluate(()=>{const d=window.__comebackDraws;Math.random=window.__comebackOldRandom;return d;});const file=save(name+'-rng',{expected:wanted,actual});row.rng.push({name,file,expectedSha256:sha(JSON.stringify(wanted)),actualSha256:sha(JSON.stringify(actual))});check(JSON.stringify(actual)===JSON.stringify(wanted),name+': exact engine and read RNG vector');}
 async function pair(name,input,wanted,actual){const expectedBytes=JSON.stringify(wanted),actualState=JSON.parse(actual),diff=diffs(wanted,actualState),file=save(name+'-whole-save',{input,expected:wanted,actual:actualState,expectedBytes,actualBytes:actual,expectedSha256:sha(expectedBytes),actualSha256:sha(actual),diff});row.pairs.push({name,file,diffCount:diff.length});check(actual===expectedBytes,name+': complete saved state and bytes equal unchanged Chromium oracle');}
 async function reload(name,held){await page.evaluate(()=>sessionStorage.setItem('comeback-reload-monitor','1'));await page.reload({waitUntil:'networkidle'});const actual=await bytes(),file=save(name+'-raw-reload',{before:held,after:actual,beforeSha256:sha(held),afterSha256:sha(actual)});row.reloads.push({name,file});
  const observed=await page.evaluate(()=>{const calls=window.__comebackBootstrapCalls;Math.random=window.__comebackBootstrapOldRandom;return{calls,draws:calls.map(v=>v.value),elapsedMs:performance.now()-window.__comebackBootstrapStart};}),assets=[];
  for(const call of observed.calls)for(const match of call.stack.matchAll(/https?:\/\/[^\s)]+/g)){const url=match[0].replace(/:\d+:\d+$/,'');if(!url.startsWith(base+'/assets/'))continue;const relative='dist'+decodeURIComponent(new URL(url).pathname),raw=fs.readFileSync(relative),receipt={url,file:relative,sha256:sha(raw),bytes:raw.length};if(!assets.some(v=>v.url===url))assets.push(receipt);if(!report.bootstrapSources.some(v=>v.file===relative)){const retained='bootstrap-sources/'+path.basename(relative);fs.mkdirSync(path.join(out,'bootstrap-sources'),{recursive:true});fs.writeFileSync(path.join(out,retained),raw);report.bootstrapSources.push({...receipt,retained});}}
  const observationFile=save(name+'-bootstrap',{...observed,assets,scope:'unfiltered-site-reload-to-ready',startedBeforeModules:true,callerFilter:false,engineOracleComparison:false,rawReload:file,beforeSha256:sha(held),afterSha256:sha(actual)});row.bootstrap.push({name,file:observationFile,rawReload:file,drawCount:observed.draws.length,drawsSha256:sha(JSON.stringify(observed.draws)),callsSha256:sha(JSON.stringify(observed.calls))});check(actual===held,name+': raw reload keeps every saved byte');check(observed.calls.every(v=>Number.isFinite(v.value)&&v.value>=0&&v.value<1&&typeof v.stack==='string'&&v.stack.length>0)&&Number.isFinite(observed.elapsedMs)&&observed.elapsedMs>=0,name+': complete unfiltered startup values and caller stacks retained');return actual;}
 async function measure(name,target,requiredSelectors,touchFloor=44){await page.waitForFunction(()=>![...document.querySelectorAll('[data-sonner-toast]')].some(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&Number(s.opacity)>0;}),null,{timeout:10000});await page.evaluate(async()=>{await document.fonts.ready;});const v=await target.evaluate(async(e,{requested,requiredSelectors,touchFloor})=>{const rect=n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom};};const sample=()=>{const viewport={requested,inner:{width:innerWidth,height:innerHeight},client:{width:document.documentElement.clientWidth,height:document.documentElement.clientHeight},visual:visualViewport?{width:visualViewport.width,height:visualViewport.height,scale:visualViewport.scale}:null};const inspect=n=>{const clip={left:0,right:requested.width,top:0,bottom:requested.height},r=rect(n),s=getComputedStyle(n),ancestor=[];for(let p=n.parentElement;p;p=p.parentElement){const style=getComputedStyle(p),a=rect(p);if(/auto|scroll|hidden/.test(style.overflowY)){clip.top=Math.max(clip.top,a.top);clip.bottom=Math.min(clip.bottom,a.bottom);ancestor.push({tag:p.tagName,top:p.scrollTop});}}const ix=Math.min(10,r.width/4),iy=Math.min(10,r.height/4),points=[[r.x+r.width/2,r.y+r.height/2],[r.left+ix,r.y+r.height/2],[r.right-ix,r.y+r.height/2],[r.x+r.width/2,r.top+iy],[r.x+r.width/2,r.bottom-iy]].map(([x,y])=>{const hit=document.elementFromPoint(x,y);return{x,y,insideTarget:!!hit&&(hit===n||n.contains(hit)),hit:hit?{tag:hit.tagName,label:hit.getAttribute('aria-label')??hit.textContent?.slice(0,120),className:hit.getAttribute('class')}:null};});return{selector:n.getAttribute('data-international-return-action'),label:n.getAttribute('aria-label')??n.textContent,width:r.width,height:r.height,rect:r,inside:r.left>=clip.left-0.5&&r.right<=clip.right+0.5&&r.top>=clip.top-0.5&&r.bottom<=clip.bottom+0.5,painted:points.every(p=>p.insideTarget)&&s.visibility!=='hidden'&&Number(s.opacity)===1,points,ancestor};};const required=requiredSelectors.map(selector=>{const n=selector==='@target'?e:document.querySelector(selector);if(!n)throw Error('Missing actual control '+selector);return{...inspect(n),selector,touchFloor};});return{viewport,rect:rect(e),required,overflow:document.documentElement.scrollWidth>requested.width+1,finiteAnimations:document.getAnimations().filter(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)).length,fonts:document.fonts.status,fontFaces:[...document.fonts].map(f=>({family:f.family,status:f.status})),pageY:scrollY};};let last='',stableFrames=0,v;const start=performance.now();do{await new Promise(requestAnimationFrame);v=sample();const sig=JSON.stringify(v);stableFrames=sig===last?stableFrames+1:1;last=sig;if(stableFrames>=4&&!v.finiteAnimations&&v.fonts==='loaded')return{...v,stableFrames};}while(performance.now()-start<10000);return{...v,stableFrames};},{requested:page.viewportSize(),requiredSelectors,touchFloor});row.layouts.push({name,...v});check(v.required.length>0&&layoutFailures(v).length===0,name+': actual viewport, five painted points, recorded touch floor, four stable frames and settled fonts/animations');return v;}
 async function shot(name,target,required,touchFloor=44){await measure(name,target,required,touchFloor);const file=id+'-'+name+'.png';await page.screenshot({path:path.join(out,file),fullPage:false});row.shots.push({file,sha256:sha(fs.readFileSync(path.join(out,file)))});}
 async function openComeback(){
  const trigger=page.locator('[data-international-return-open]');await centerControl('comeback-opener',trigger);
  await trigger.evaluate(e=>e.addEventListener('click',()=>{window.__comebackClickState={y:scrollY,inline:document.body.style.overflow,computed:getComputedStyle(document.body).overflow,locked:document.body.getAttribute('data-scroll-locked'),declarations:Array.from(document.body.style).sort().map(name=>({name,value:document.body.style.getPropertyValue(name),priority:document.body.style.getPropertyPriority(name)})),pointerEvents:getComputedStyle(document.body).pointerEvents,marginRight:getComputedStyle(document.body).marginRight,position:getComputedStyle(document.body).position};},{capture:true,once:true,passive:true}));
  await measure('actual-opener',trigger,['[data-international-return-open]']);await activate(trigger);
  const before=await page.evaluate(()=>window.__comebackClickState),dialog=page.locator('[data-international-return-dialog]');await dialog.waitFor();
  await page.waitForFunction(()=>document.querySelector('[data-international-return-dialog]')?.contains(document.activeElement),null,{timeout:2000});
  check((await bodyState()).y===before.y,'Modal opening retains actual click-time page position');check((await bodyState()).computed==='hidden','Shared dialog locks body scrolling');
  return{trigger,before,dialog};
 }
 async function closeComeback(opened,escape=false){
  await measure('close-ready',opened.dialog,['[data-international-return-cancel]','[data-international-return-help-open]','[data-international-return-dialog] > button:last-child']);
  if(escape)await page.keyboard.press('Escape');else await activate(opened.dialog.locator('[data-international-return-cancel]'));
  await opened.dialog.waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('[data-international-return-open]')===document.activeElement,null,{timeout:2000});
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
   if(!sessionStorage.getItem('comeback-fixture:'+key)){localStorage.setItem(key,JSON.stringify(input));localStorage.setItem('dukb-guest-handle','CornerCaptain');sessionStorage.setItem('comeback-fixture:'+key,'1');}
   Date.now=()=>now;
   if(sessionStorage.getItem('comeback-reload-monitor')){sessionStorage.removeItem('comeback-reload-monitor');window.__comebackBootstrapOldRandom=Math.random;window.__comebackBootstrapCalls=[];window.__comebackBootstrapStart=performance.now();Math.random=()=>{const value=window.__comebackBootstrapOldRandom();window.__comebackBootstrapCalls.push({value,stack:new Error('Unfiltered startup Math.random').stack});return value;};}
  },{key:fixture.key,input:fixture.input,now:NOW});
  page.on('pageerror',e=>row.errors.push(String(e)));page.on('requestfailed',r=>{if(r.url().startsWith(base+'/assets/'))row.assetErrors.push({url:r.url(),error:r.failure()?.errorText});});page.on('response',r=>{if(r.url().startsWith(base+'/assets/')&&r.status()>=400)row.assetErrors.push({url:r.url(),status:r.status()});});
  await page.goto(base+'/soccer-career',{waitUntil:'networkidle'});
  row.fontResponses=await verifyFonts();
  row.fontsUsed=row.fontResponses.map(asset=>asset.url);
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
  const initial=JSON.parse(held),sourceCount=initial.seasons.length;
  const helpControls=['[data-international-return-cancel]','[data-international-return-help-open]','[data-international-return-review-open]','[data-international-return-dialog] > button:last-child'];
  const reviewControls=['[data-international-return-cancel]','[data-international-return-help-open]','[data-international-return-confirm]','[data-international-return-dialog] > button:last-child'];
  await seedPage(20);const opened=await openComeback(),help=await opened.dialog.locator('[data-international-return-help]').textContent();
  for(const words of ['does not give you a call-up','actual squad selector','Form, rating and age','once per recorded season','Example:','40 caps'])check(help.includes(words),'Actual first rules explain '+words);
  if(fixture.id==='selected')await shot('first-rules',opened.dialog,helpControls);
  await activate(opened.dialog.locator('[data-international-return-review-open]'));await opened.dialog.locator('[data-international-return-review]').waitFor();await measure('review',opened.dialog,reviewControls);
  await activate(opened.dialog.locator('[data-international-return-help-open]'));check(await opened.dialog.locator('[data-international-return-help]').count()===1,'Rules reopen before commitment');await activate(opened.dialog.locator('[data-international-return-help-open]'));check(await opened.dialog.locator('[data-international-return-review]').count()===1,'Rules return to the current review');
  const restoration=await closeComeback(opened,true);await pair('readonly-help',initial,initial,await bytes());await stopSeed('readonly-help',[]);
  await seedPage(21);const back=await openComeback();await closeComeback(back);await pair('readonly-back',initial,initial,await bytes());await stopSeed('readonly-back',[]);
  const chosen=await openComeback();await activate(chosen.dialog.locator('[data-international-return-review-open]'));await shot('return-review',chosen.dialog,reviewControls);
  held=await commit('available-once','return',chosen.dialog.locator('[data-international-return-confirm]'),77);await chosen.dialog.waitFor({state:'hidden'});
  const returned=JSON.parse(held),read=(await expected('read',returned)).value;check(!!read.receipt&&!read.eligibility.available,'Actual choice is held for this recorded season');check(returned.age===initial.age&&returned.seasons.length===sourceCount,'Availability adds no birthday or recorded season');check(JSON.stringify(returned.intStats)===JSON.stringify({...initial.intStats,isRetired:false}),'Every previous international field and cap total retained');check(returned.events.length===initial.events.length+1,'One honest availability event and no repeated reward');await reload('available',held);
  await seedPage(22);const planned=await openComeback();check(await planned.dialog.locator('[data-international-return-confirm]').count()===0,'Saved availability cannot be confirmed again');await closeComeback(planned,true);await pair('readonly-held',returned,returned,await bytes());await stopSeed('readonly-held',[]);
  if(fixture.id==='ban'){
   const retire=page.getByRole('button',{name:'Retire from International Football 🚶',exact:true});await centerControl('legacy-retire',retire);const dimensions=await retire.evaluate(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,label:e.textContent}));row.legacyControls.push({...dimensions,scope:'Existing retirement control dimensions retained, no44px claim.'});await measure('legacy-retire',retire,['@target'],0);held=await commit('retire-again','retire-international',retire,80);await reload('retired-again',held);
   await seedPage(23);const blocked=await openComeback();check(await blocked.dialog.locator('[data-international-return-confirm]').count()===0,'Actual retirement and reload cannot reset the same-year comeback');const expectedState=JSON.parse(held);await closeComeback(blocked);await pair('readonly-retire-again',expectedState,expectedState,await bytes());await stopSeed('readonly-retire-again',[]);
  }
  const next=page.locator('[data-career-action-bar]').getByRole('button',{name:'Next Season',exact:true});await centerControl('next-season',next);await measure('actual-next-season',next,['@target'],0);row.legacyControls.push({scope:'Existing Next Season touch dimensions not changed by this feature.',...(await next.evaluate(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})))});held=await commit('actual-year','next',next,fixture.seed);await reload('played',held);
  let played=JSON.parse(held);check(played.seasons.length===sourceCount+1&&played.age===initial.age+1,'Actual season adds one year and one birthday');const actualSeason=played.seasons[played.seasons.length-1];
  if(fixture.id==='selected')check(initial.age>33&&actualSeason.intApps>0&&played.intStats.caps===initial.intStats.caps+actualSeason.intApps,'Capped older returnee earns actual appearances beyond first-debut cutoff');
  if(fixture.id==='not-selected')check(actualSeason.intApps===0&&played.intStats.caps===initial.intStats.caps,'Poor-form returnee still earns no caps');
  if(fixture.id==='ban')check(actualSeason.club==='BANNED'&&actualSeason.apps===0&&actualSeason.intApps===0&&played.intStats.caps===initial.intStats.caps,'Actual ban row and re-retirement retain no appearances');
  if(fixture.id==='missed-qualification'){
    const summer=played.pendingTournament;
    check(summer?.qualified===false && !summer.squad?.called && summer.playerApps===0,'Missing qualification awards no tournament appearances');
    check(played.intlHistory.length===initial.intlHistory.length+1 && played.intlHistory.at(-1).myResult==='Did Not Qualify','Missing qualification records the actual result');
  }
  if(fixture.id==='tournament'||fixture.id==='missed-qualification'){
    assert.deepEqual(played.intlHistory.slice(0,-1),initial.intlHistory,'Existing international history is unchanged');
    const summer=played.pendingTournament, saved=played.intlHistory.at(-1);
    check(summer?.year===2030 && summer.nation==='Ghana' && saved.year===summer.year && saved.apps===summer.playerApps,'The actual tournament and saved history agree');
  }
  if(fixture.id==='tournament')check(played.pendingTournament?.qualified&&played.pendingTournament?.squad?.called&&played.pendingTournament.playerApps>0&&played.intlHistory.length===initial.intlHistory.length+1,'Actual qualified selected summer adds its genuine saved history');
  check(played.intStats.debutYear===initial.intStats.debutYear&&played.intStats.debutAge===initial.intStats.debutAge,'Comeback never writes another debut');
  if(played.phase==='newspaper'){const paper=page.getByRole('button',{name:/^Continue/});await centerControl('legacy-newspaper',paper);await measure('legacy-newspaper',paper,['@target'],0);held=await commit('actual-paper','newspaper',paper,90);await reload('summary',held);}
  const final=JSON.parse(held);check(final.phase==='season_summary','Actual year presents its saved summary before any later gameplay');const summary=page.getByRole('heading',{name:'Season Summary',exact:true}).locator('..');await centerControl('summary',summary);await seedPage(24);await shot('actual-summary',summary,['@target'],0);await pair('readonly-summary',final,final,await bytes());await stopSeed('readonly-summary',[]);
  if(fixture.id==='tournament'||fixture.id==='missed-qualification'){
   await seedPage(25);const history=page.getByRole('button',{name:/Tournaments/});await centerControl('legacy-history',history);await measure('legacy-history',history,['@target'],0);await activate(history);const list=page.getByText('Every tournament',{exact:true}).locator('..');await centerControl('history-list',list);
   const rows=await list.locator(':scope > div.space-y-1 > div').evaluateAll(nodes=>nodes.map(n=>{
    // Preserve the two result lines. The optional third line is HistoryStats.
    const [edition,result,stats,...extra]=n.children;
    if(extra.length||edition?.children.length!==2||result?.children.length!==2||
       !result.children[0].lastElementChild||stats&&(!stats.children.length||!Array.from(stats.children).every(p=>p.tagName==='P')))
      throw new Error('Unexpected tournament history row structure');
    return {fields:[edition.children[0].textContent,edition.children[1].textContent,
      result.children[0].lastElementChild.textContent,result.children[1].textContent],
      statistics:stats?Array.from(stats.children,p=>p.textContent):[]};
   }));
   const actual=rows.map(row=>row.fields);
   // The 2028 save predates assists. Do not invent zeroes for that row or
   // print appearances for a nation that missed the 2030 tournament.
   const count=(n,unit)=>n+' '+unit+(n===1?'':'s');
   const expectedStats=[...final.intlHistory].reverse().map(h=>{
    if(h.myResult==='Did Not Qualify')return [];
    const lines=[count(h.apps,'appearance')+' · '+count(h.goals,'goal')+(h.assists===undefined?'':' · '+count(h.assists,'assist'))];
    if(h.leadingRivalGoals!==undefined){
      assert.equal(h.goldenBoot,false);
      assert(h.leadingRivalGoals>h.goals);
      lines.push('Top scorer · '+count(h.leadingRivalGoals,'goal'));
    }
    return lines;
   });
   const statistics=rows.map(row=>row.statistics);
   save('actual-history-statistics',{expected:expectedStats,actual:statistics});
   assert.deepEqual(statistics,expectedStats,'The complete scoring detail matches the returning player and old save');
   const expectedRows=[...final.intlHistory].reverse().map(h=>[String(h.year),h.short,h.champion,h.myResult]);save('actual-history-text',{expected:expectedRows,actual});check(JSON.stringify(actual)===JSON.stringify(expectedRows),'Actual history displays every unchanged saved year, tournament, champion and result');await shot('actual-tournament-history',list,['@target'],0);const exit=list.getByRole('button',{name:'← Back',exact:true});await centerControl('legacy-history-back',exit);await measure('legacy-history-back',exit,['@target'],0);await activate(exit);await pair('readonly-tournament-history',final,final,await bytes());await stopSeed('readonly-tournament-history',[]);
  }
  if(!report.controls.some(v=>v.name==='restoration')){const fault=copy(restoration);fault.focus=false;fault.after.y++;assert.notEqual(JSON.stringify(fault),JSON.stringify(restoration));assert.deepEqual(returnFailures(fault),['focus','body-page']);const changed=copy(fault);fault.focus=restoration.focus;fault.after=copy(restoration.after);assert.deepEqual(fault,restoration);check(returnFailures(fault).length===0&&await bytes()===held,'Copied focus/body detector full undo and actual raw-save hold');report.controls.push({name:'restoration',effective:true,failed:['focus','body-page'],observed:restoration,faulty:changed,restoredObservation:fault,restored:true});}
  if(!report.controls.some(v=>v.name==='geometry')){const probes=[];for(const[name,mutate,failed]of [['painted-size',v=>{v.required[0].points[0].insideTarget=false;v.required[0].painted=false;v.required[0].width=1;},['painted-target','touch-size']],['readiness',v=>{v.stableFrames=3;},['readiness']],['viewport',v=>{v.viewport.inner.width+=51;},['viewport-scale']]]){const fault=copy(cookie);mutate(fault);assert.notEqual(JSON.stringify(fault),JSON.stringify(cookie));assert.deepEqual(layoutFailures(fault),failed);const changed=copy(fault);fault.required=copy(cookie.required);fault.stableFrames=cookie.stableFrames;fault.viewport=copy(cookie.viewport);assert.deepEqual(fault,cookie);check(layoutFailures(fault).length===0&&await bytes()===held,'Copied '+name+' detector full undo and actual raw-save hold');probes.push({name,effective:true,failed,observed:cookie,faulty:changed,restoredObservation:fault,restored:true});}report.controls.push({name:'geometry',effective:true,restored:true,probes});}
  if(!report.controls.some(v=>v.name==='whole-save')){const fault=copy(final);fault.morale++;assert.deepEqual(diffs(final,fault).map(v=>v.path),['$.morale']);const changed=copy(fault);fault.morale=final.morale;assert.deepEqual(fault,final);check(JSON.stringify(fault)===held&&await bytes()===held,'Copied complete-state detector full undo and actual raw-save hold');report.controls.push({name:'whole-save',effective:true,failed:['$.morale'],observed:final,faulty:changed,restoredObservation:fault,restored:true});}
  check(row.errors.length===0&&row.assetErrors.length===0,'No production page or owned asset exception');check(row.fontsUsed.length>0&&row.fontResponses.every(asset=>fontManifest.some(file=>file.sha256===asset.sha256)),'Actual app loads verified shipped fonts');row.ok=true;console.log('PASS '+id+' '+row.checks+' checks');
 }catch(error){row.ok=false;row.error=String(error.stack);row.failureBody=await bodyState().catch(()=>null);row.failureState=await bytes().catch(()=>null);row.failureViewport=await page.evaluate(()=>({width:innerWidth,height:innerHeight,clientWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,scale:visualViewport?.scale})).catch(()=>null);await page.screenshot({path:path.join(out,id+'-failure.png')}).catch(()=>{});console.log('FAIL '+id+' '+row.error);}finally{await closeCareerContext(context);await closeCareerContext(oracleContext);}
}}finally{await browser.close();host.kill();report.sourceAfter=sourceReceipt(heldFiles);assert.deepEqual(report.sourceAfter,sourceBefore);report.bootstrapSourceAfter=sourceReceipt(report.bootstrapSources.map(v=>v.file));assert.deepEqual(report.bootstrapSourceAfter,report.bootstrapSources.map(({file,sha256})=>({file,sha256})));report.failed=[...report.cases,...report.missedQualification].filter(v=>!v.ok).length;fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
assert.equal(report.missedQualification.length,3);assert.equal(report.cases.length,12);assert.equal(report.controls.length,3);assert.equal(report.forwarded,0);assert.equal(report.failed,0);console.log('Soccer international return native '+report.checks+' checks,12 journeys plus 3 missed qualifications,3 copied observation controls,0 failures.');
