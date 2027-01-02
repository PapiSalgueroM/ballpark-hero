// Play the production careers, save choices, advance a season and reload.
import './lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { closeCareerContext, serveCareerAsset } from './lib/closeCareerContext.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import pw from './lib/playwrightLoader.mjs';
import { answerConsent, storedConsent } from './lib/answerConsent.mjs';
import { captureShippedFonts } from './lib/captureShippedFonts.mjs';
import { prepareCareerActivity } from './lib/prepareCareerActivity.mjs';
assert(process.env.CI, 'Native programme checks run remotely');
const out=path.resolve('career-programme-artifacts/native');fs.mkdirSync(out,{recursive:true});
const sha=v=>createHash('sha256').update(v).digest('hex'),fixtures=JSON.parse(fs.readFileSync('career-programme-artifacts/native-fixtures.json','utf8'));
const port=await new Promise((resolve,reject)=>{const server=createServer();server.once('error',reject);server.listen(0,'127.0.0.1',()=>{const p=server.address().port;server.close(()=>resolve(p));});});
const base='http://127.0.0.1:'+port,server=spawn(process.execPath,['scripts/lib/hostLikeServer.mjs','dist',String(port)],{stdio:['ignore','pipe','pipe']});
await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Server start timeout')),15000);server.stdout.on('data',v=>{if(String(v).includes('host-like server:')){clearTimeout(timer);resolve();}});server.once('error',reject);server.once('exit',v=>reject(Error('Server exited '+v)));});
const report={head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),cases:[],checks:0,forwarded:0,controls:[],scope:'Actual production actions and raw saved-byte holds. The seeded page stream is fixture setup, not an independent native RNG oracle.'};
const browser=await pw.chromium.launch({headless:true});
function viewportFailures(v){return v.inner.width>v.requested.width+1||v.client.width>v.requested.width+1||(v.visual&&Math.abs(v.visual.scale-1)>0.01)?['viewport-scale']:[];}
function cookieFailures(v){return[...(v.controls.every(c=>c.painted&&!c.clipped)?[]:['cookie-painted']),...viewportFailures(v.viewport)];}
function openingFailures(v){return v.after.y===v.before.y?[]:['opening-position'];}
function layoutFailures(v){return[...(v.overflow?['overflow']:[]),...viewportFailures(v.viewport),...(!v.inside?['dialog-viewport']:[]),...(!v.painted?['dialog-painted']:[]),...(v.stableFrames<4||v.finiteAnimations||v.fonts!=='loaded'||v.fontFaces.some(f=>f.status==='error')?['capture-readiness']:[]),...(v.controls.some(c=>c.width<43.5||c.height<43.5)?['touch-size']:[]),...(v.controls.some(c=>!c.painted&&!c.clipped)?['painted-controls']:[])];}
try{for(const width of[320,390,1280])for(const fixture of fixtures){const id=width+'-'+fixture.slug+(fixture.id?'-'+fixture.id:''),soccer=fixture.slug==='soccer-career',row={id,choices:[],shots:[],layouts:[],reloads:[],errors:[],assetErrors:[],blocked:[],fontsUsed:[],toasts:[],checks:0};report.cases.push(row);
  const context=await browser.newContext({viewport:{width,height:width===320?568:width===390?844:900},hasTouch:width<1000,isMobile:width<1000}),page=await context.newPage();
  const verifyFonts=captureShippedFonts(page,base);
  const check=(value,label)=>{assert(value,id+': '+label);report.checks++;row.checks++;};
  const bodyState=()=>page.evaluate(()=>({y:scrollY,overflow:document.body.style.overflow,computed:getComputedStyle(document.body).overflow,locked:document.body.getAttribute('data-scroll-locked')}));
  try{await context.route('**/*',async route=>{const req=route.request(),url=req.url();if(url.startsWith(base+'/'))return serveCareerAsset(route,base);if(url.startsWith('data:'))return route.continue();row.blocked.push({url,method:req.method()});if(req.method()!=='GET')return route.fulfill({status:200,contentType:'application/json',body:'{}'});if(url.includes('/rest/v1/'))return route.fulfill({status:200,contentType:'application/json',body:'[]'});return route.abort();});
    await context.addInitScript(({key,value})=>{if(!sessionStorage.getItem('programme-seeded:'+key)){localStorage.setItem(key,JSON.stringify(value));sessionStorage.setItem('programme-seeded:'+key,'1');}let n=1197;Math.random=()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};},fixture);
    page.on('pageerror',e=>row.errors.push(String(e)));
    page.on('requestfailed',r=>{if(r.url().startsWith(base+'/assets/'))row.assetErrors.push({url:r.url(),error:r.failure()?.errorText});});
    page.on('response',r=>{if(r.url().startsWith(base+'/assets/')&&r.status()>=400)row.assetErrors.push({url:r.url(),status:r.status()});});
    await page.goto(base+'/'+fixture.slug,{waitUntil:'networkidle'});
    row.fontsUsed=await verifyFonts();
    const bytes=()=>page.evaluate(key=>localStorage.getItem(key),fixture.key);
    if (soccer) {
      // Preserve the original unversioned input. The lazy page writes the
      // version header once, independently of the visitor's consent choice.
      assert(!Object.hasOwn(fixture.value,'saveVersion'));
      await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.saveVersion===1,fixture.key);
    }
    const entryBefore=await bytes();
    if (soccer) check(entryBefore===JSON.stringify({...fixture.value,saveVersion:1}),'First save adds only the career version');
    // On a first US visit the guide owns the interactive consent region.
    // Bring the entire action row into view, including on short touch screens.
    const consentHost=soccer?page:page.getByRole('dialog',{name:'How to play',exact:true});
    const consent=consentHost.getByRole('region',{name:'Cookie choices',exact:true});
    await consent.waitFor();let cookieLayout;
    try{
      await page.evaluate(async()=>{await document.fonts.ready;});
      await consent.scrollIntoViewIfNeeded();
      if (!soccer) {
        // Centering the buttons in the short guide can push the top of
        // the consent region off screen. Align the last row at the bottom.
        await consent.getByRole('button',{name:'Reject all',exact:true}).locator('..')
          .evaluate(element=>element.scrollIntoView({block:'end',behavior:'instant'}));
      }
      cookieLayout=await measure('cookie-choice',consent);
      check(cookieFailures(cookieLayout).length===0,'Every actual consent button is painted and unclipped before the pointer choice');
      assert.equal(await answerConsent(page, { visibleBanner: consent }), 'rejected');
    }
    catch(error){row.consentFailure=await consent.evaluate(e=>{const rect=n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,top:r.top,bottom:r.bottom,left:r.left,right:r.right};};return{viewport:{width:innerWidth,height:innerHeight},fonts:document.fonts.status,region:rect(e),paragraph:[...e.querySelectorAll('p')].map(p=>({text:p.textContent,rect:rect(p),style:{flex:getComputedStyle(p).flex,minWidth:getComputedStyle(p).minWidth}})),buttons:[...e.querySelectorAll('button')].map(b=>{const r=rect(b),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{text:b.textContent,rect:r,centerHit:hit?.outerHTML,painted:!!hit&&(hit===b||b.contains(hit))};})};}).catch(()=>null);throw error;}
    await consent.waitFor({state:'hidden'});
    check(await storedConsent(page)==='rejected','Actual Essential only choice dismisses consent without enabling optional scripts');
    const guide=page.getByRole('dialog',{name:'How to play',exact:true});
    if(!soccer){
      await guide.waitFor({timeout:15000});
      await page.waitForFunction(()=>{const e=[...document.querySelectorAll('[role="dialog"]')].find(d=>d.querySelector('h2')?.textContent==='How to play');return e&&e.contains(document.activeElement);},null,{timeout:2000});
      for(const name of['The steps','The rules','A worked example'])check(await guide.getByRole('heading',{name,exact:true}).count()===1,'Initial guide retains '+name);
      await guide.getByRole('button',{name:"Let's Play!",exact:true}).click();await guide.waitFor({state:'hidden'});
      await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='How to play',null,{timeout:2000});
      check(true,'Actual initial guide closes and restores its trigger before programme actions');
    }
    const before=await bytes();check(before===entryBefore,'Consent and initial instructions preserve the complete career bytes');row.entry={before:entryBefore,after:before,consent:'essential',guideDismissed:!soccer};
    const dialogSelector=fixture.id==='wheel'?'[data-career-chance-wheel]':soccer?'[data-soccer-programme]':'[data-us-programme="dialog"]',dialog=page.locator(dialogSelector);
    async function measure(name,target=dialog){
      const toasts=await page.locator('[data-sonner-toast]').evaluateAll(es=>es.filter(e=>e.getAttribute('data-removed')!=='true'&&Number(getComputedStyle(e).opacity)>0).map(e=>e.textContent));
      if(toasts.length){
        await page.mouse.move(0,0);
        await page.waitForFunction(()=>[...document.querySelectorAll('[data-sonner-toast]')].every(e=>e.getAttribute('data-removed')==='true'||Number(getComputedStyle(e).opacity)===0),null,{timeout:10000});
        row.toasts.push({name,observed:toasts,disappeared:true});check(true,name+': observed transient toast disappears before capture');
      }
      await page.evaluate(async()=>{await document.fonts.ready;});
      const v=await target.evaluate(async(e,requested)=>{
        const sample=()=>{
          const viewport={requested,inner:{width:innerWidth,height:innerHeight},client:{width:document.documentElement.clientWidth,height:document.documentElement.clientHeight},visual:visualViewport?{width:visualViewport.width,height:visualViewport.height,scale:visualViewport.scale,offsetLeft:visualViewport.offsetLeft,offsetTop:visualViewport.offsetTop}:null,meta:document.querySelector('meta[name=viewport]')?.getAttribute('content')??null},viewWidth=Math.min(requested.width,document.documentElement.clientWidth),viewHeight=requested.height;
          const r=e.getBoundingClientRect(),rect=x=>({x:x.x,y:x.y,width:x.width,height:x.height,top:x.top,bottom:x.bottom,left:x.left,right:x.right});
          const points=x=>{const ix=Math.min(8,x.width/4),iy=Math.min(8,x.height/4);return[[x.x+x.width/2,x.y+x.height/2],[x.left+ix,x.top+iy],[x.right-ix,x.top+iy],[x.left+ix,x.bottom-iy],[x.right-ix,x.bottom-iy]];};
          const hits=(element,x)=>points(x).map(([px,py])=>{const hit=document.elementFromPoint(px,py);return !!hit&&(hit===element||element.contains(hit));});
          const skipped=[],controls=[...e.querySelectorAll('button')].flatMap(b=>{
            const x=b.getBoundingClientRect(),style=getComputedStyle(b);if(style.display==='none'||style.visibility==='hidden'||x.width===0||x.height===0){skipped.push({label:b.textContent,reason:'hidden'});return[];}
            const clip={left:0,right:viewWidth,top:0,bottom:viewHeight};
            for(let parent=b.parentElement;parent;parent=parent.parentElement){const ps=getComputedStyle(parent),pr=parent.getBoundingClientRect();if(/auto|scroll|hidden|clip/.test(ps.overflowX)){clip.left=Math.max(clip.left,pr.left);clip.right=Math.min(clip.right,pr.right);}if(/auto|scroll|hidden|clip/.test(ps.overflowY)){clip.top=Math.max(clip.top,pr.top);clip.bottom=Math.min(clip.bottom,pr.bottom);}}
            const paintedPoints=hits(b,x);return[{label:b.getAttribute('aria-label')||b.textContent,disabled:b.disabled,...rect(x),clip,paintedPoints,painted:Number(style.opacity)>0&&paintedPoints.every(Boolean),clipped:x.left<clip.left-0.5||x.right>clip.right+0.5||x.top<clip.top-0.5||x.bottom>clip.bottom+0.5}];
          });
          const style=getComputedStyle(e),center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2),finiteAnimations=document.getAnimations().filter(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)).length;
          const overflow=document.documentElement.scrollWidth>viewWidth+1,overflowElements=overflow?[...document.body.querySelectorAll('*')].filter(n=>{const x=n.getBoundingClientRect(),s=getComputedStyle(n);return x.width>0&&s.display!=='none'&&s.visibility!=='hidden'&&(x.right>viewWidth+1||x.left< -1);}).slice(0,60).map(n=>({tag:n.tagName,className:n.className,text:n.textContent?.slice(0,180),rect:rect(n.getBoundingClientRect()),scrollWidth:n.scrollWidth,minWidth:getComputedStyle(n).minWidth,whiteSpace:getComputedStyle(n).whiteSpace})):[];
          return{viewport,overflowElements,rect:rect(r),overflow,inside:r.left>=-0.5&&r.right<=viewWidth+0.5&&r.top>=-0.5&&r.bottom<=viewHeight+0.5,painted:style.visibility!=='hidden'&&Number(style.opacity)===1&&!!center&&(center===e||e.contains(center)),controls,skipped,finiteAnimations,fonts:document.fonts.status,fontFaces:[...document.fonts].map(f=>({family:f.family,status:f.status})),body:{inline:document.body.style.overflow,computed:getComputedStyle(document.body).overflow,locked:document.body.getAttribute('data-scroll-locked')},scroll:[...e.querySelectorAll('[data-programme-body],[data-us-programme-scroll]')].map(b=>({top:b.scrollTop,height:b.clientHeight,total:b.scrollHeight})),pageY:scrollY};
        };
        const start=performance.now();let last='',stableFrames=0,v;
        do{await new Promise(requestAnimationFrame);v=sample();const signature=JSON.stringify(v);stableFrames=signature===last?stableFrames+1:1;last=signature;if(stableFrames>=4&&!v.finiteAnimations&&v.fonts==='loaded'&&v.painted)return{...v,stableFrames};}while(performance.now()-start<2000);
        return{...v,stableFrames};
      },page.viewportSize());
      row.layouts.push({name,...v});check(v.controls.length>0,name+': actual controls observed');check(layoutFailures(v).length===0,name+': painted usable layout');return v;
    }
    async function shot(name,target=dialog){await measure(name+'-capture',target);const file=id+'-'+name+'.png';await target.screenshot({path:path.join(out,file)});row.shots.push({file,sha256:sha(fs.readFileSync(path.join(out,file)))});}
    async function reloadHeld(name,held){
      // Finish the account client's lazy activity import before navigation
      // can cancel it. Retain request failures and compare all save bytes.
      if (name==='settled') await prepareCareerActivity(page,bytes);
      await page.reload({waitUntil:'networkidle'});
      const actual=await bytes(),file=id+'-reload-'+name+'.json';fs.writeFileSync(path.join(out,file),JSON.stringify({before:held,after:actual,beforeSha256:sha(held),afterSha256:sha(actual)},null,2));row.reloads.push({name,file,beforeSha256:sha(held),afterSha256:sha(actual)});check(actual===held,name+': reload preserves complete raw saved bytes');return actual;}
    if(fixture.id==='wheel'){
      const initial=JSON.parse(before);await page.getByRole('button',{name:/Push for more money/}).click();await dialog.waitFor();
      const committed=await bytes(),state=JSON.parse(committed),receipt=state.chanceWheel;
      check(receipt?.chance===0.5&&receipt.roll>=0&&receipt.roll<1&&receipt.result===(receipt.roll<0.5)&&receipt.seen===false,'Actual risky choice retains its one saved 50% receipt');
      check(state.weeklyWage===(receipt.result?Math.round(initial.weeklyWage*1.2):initial.weeklyWage)&&state.morale===(receipt.result?initial.morale:Math.max(0,Math.min(100,initial.morale-10))),'One committed wage or morale outcome matches the retained result');
      check(state.pendingEvents.length===initial.pendingEvents.length-1&&state.pendingEvents[0].id===2,'Actual event choice advances once to the recorded next event');
      check((await dialog.textContent()).includes('Example: a 30% chance uses 30 of 100 equal parts.'),'Actual wheel shows its worked probability example');
      await shot('wheel-help');
      const expected=receipt.result?receipt.hit:receipt.miss;await dialog.locator('[data-wheel-skip]').click();
      await page.waitForFunction(expected=>document.querySelector('[data-wheel-result]')?.textContent===expected,expected,{timeout:2000});
      const skipped=await bytes();check(skipped===committed,'Skipping reveals without changing any saved field');
      await dialog.locator('[data-wheel-result]').scrollIntoViewIfNeeded();await shot('wheel-skipped');
      await reloadHeld('wheel-pending',committed);await dialog.waitFor();
      check((await dialog.locator('[data-wheel-result]').textContent())==='Ready to reveal your saved result.','Reload before Spin keeps the same unrevealed presentation');
      await dialog.locator('[data-wheel-spin]').click();
      await page.waitForFunction(expected=>document.querySelector('[data-wheel-result]')?.textContent===expected,expected,{timeout:5000});
      const spun=await bytes();check(spun===committed,'Spinning never rerolls or rewrites the committed career');
      await dialog.locator('[data-wheel-result]').scrollIntoViewIfNeeded();await shot('wheel-result');
      await dialog.locator('[data-wheel-continue]').click();await dialog.waitFor({state:'hidden'});
      await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).chanceWheel?.seen===true,fixture.key,{timeout:2000});
      const acknowledged=await bytes(),expectedAcknowledged=structuredClone(state);expectedAcknowledged.chanceWheel.seen=true;
      check(acknowledged===JSON.stringify(expectedAcknowledged),'Continue changes only the receipt acknowledgement in the complete save');
      await reloadHeld('wheel-acknowledged',acknowledged);check(await page.locator('[data-career-chance-wheel]').count()===0,'Acknowledged wheel stays closed after reload');
      fs.writeFileSync(path.join(out,id+'-wheel.json'),JSON.stringify({before,committed,skipped,spun,acknowledged,receipt,expectedAcknowledged},null,2));
      check(row.errors.length===0&&row.assetErrors.length===0,'No wheel app or local asset exceptions');row.ok=true;continue;
    }
    if(soccer&&!fixture.id){
      assert(fixture.expectedSquad?.eleven.length===11,'Fixture retains the existing reader eleven');
      const opener=page.locator('[data-squad-tile]'),squad=page.locator('[data-squad-sheet] [role="dialog"]');
      await opener.scrollIntoViewIfNeeded();
      /* Release AU: the position is read AT the press, the way the plans opener below is read. On a 320 by 568 screen the
         Squad tile sits under the pinned bar, and Playwright's click scrolls it clear before it presses, so a reading taken
         before the click (3 px) was of another position than the one the sheet opened on (245 px) and the walk called
         Back a jump of 242 px. Measured by the screens review with this same listener: opens at 245, closes at 245. */
      await opener.evaluate(e=>{window.__squadOpening=null;e.addEventListener('click',()=>{window.__squadOpening={y:scrollY,overflow:document.body.style.overflow,computed:getComputedStyle(document.body).overflow,locked:document.body.getAttribute('data-scroll-locked')};},{capture:true,once:true,passive:true});});
      await opener.click();await squad.waitFor();const squadBefore=await page.evaluate(()=>window.__squadOpening);assert(squadBefore,'The Squad tile press was read at the press');
      await squad.locator('[data-squad-screen="home"]').waitFor();await squad.getByRole('button',{name:'How the squad works',exact:true}).click();await squad.locator('[data-squad-screen="help"]').waitFor();
      check(await bytes()===before,'Opening squad rules preserves every career field');await shot('squad-help',squad);
      await squad.getByRole('button',{name:'← Back',exact:true}).click();
      await squad.getByRole('button',{name:'Starting 11',exact:true}).click();
      const observed=await squad.locator('[data-squad-xi] [data-squad-man]').evaluateAll(cells=>cells.map(cell=>({name:cell.querySelector('[data-squad-cell-name]')?.textContent??null,pos:cell.querySelector('[data-squad-cell-position]')?.textContent?.replace(/ ©$/,'')??null,ovr:Number(cell.querySelector('[data-squad-cell-rating]')?.textContent),me:cell.getAttribute('data-squad-man')==='me',source:cell.getAttribute('data-squad-cell-source'),nameFits:[...cell.querySelectorAll('[data-squad-cell-name]')].every(n=>n.scrollWidth<=n.clientWidth+1),style:[...cell.querySelectorAll('[data-squad-cell-name]')].map(n=>({overflow:getComputedStyle(n).textOverflow,whiteSpace:getComputedStyle(n).whiteSpace}))})));
      const expected=fixture.expectedSquad.eleven.map(m=>({name:m.role?null:m.name,pos:m.pos,ovr:m.ovr,me:m.me,source:m.source}));
      const failures=v=>[...(v.length!==expected.length?['xi-count']:[]),...(v.some((m,i)=>m.name!==expected[i]?.name)?['xi-names']:[]),...(v.some((m,i)=>m.pos!==expected[i]?.pos)?['xi-positions']:[]),...(v.some((m,i)=>m.ovr!==expected[i]?.ovr)?['xi-ratings']:[]),...(v.some((m,i)=>m.me!==expected[i]?.me||m.source!==expected[i]?.source)?['xi-source']:[])];
      check(failures(observed).length===0,'All eleven full names positions ratings and source labels equal the unchanged squad reader');
      check(observed.every(m=>m.nameFits&&m.style.every(s=>s.overflow!=='ellipsis'&&s.whiteSpace!=='nowrap')),'Full XI names wrap without truncation');
      check((await squad.locator('[data-squad-source]').getAttribute('data-squad-source'))===fixture.expectedSquad.source,'Squad source stays explicit');
      check((await squad.locator('[data-squad-xi-heading]').textContent())==='Starting 11 on our ratings','XI identifies its actual rating-based selection');
      if(fixture.expectedSquad.source==='invented')check((await squad.locator('[data-squad-xi-scope]').textContent()).includes('Generated teammates are fictional players in your career.'),'Future teammates remain identified as generated');
      check(await bytes()===before,'Reading all eleven leaves the entire career unchanged');await shot('starting-eleven',squad);
      row.squad={expected:fixture.expectedSquad,observed};fs.writeFileSync(path.join(out,id+'-squad.json'),JSON.stringify(row.squad,null,2));
      if(!report.controls.some(c=>c.name==='xi-names')){const faulty=structuredClone(observed),original=faulty[0].name;faulty[0].name=original+' wrong';check(JSON.stringify(faulty)!==JSON.stringify(observed),'Copied XI control changes one actual displayed name');assert.deepEqual(failures(faulty),['xi-names']);check(true,'Copied XI detector rejects exactly the wrong full name');faulty[0].name=original;check(JSON.stringify(faulty)===JSON.stringify(observed)&&failures(faulty).length===0,'Copied XI detector restores every observed fact');check(await bytes()===before,'Copied XI detector preserves the actual saved bytes');report.controls.push({name:'xi-names',effective:true,failed:['xi-names'],restored:true,scope:'Copied actual observation, not a served product mutation'});}
      await squad.getByRole('button',{name:'← Back',exact:true}).click();
      await squad.getByRole('button',{name:'← Back to your career',exact:true}).click();await squad.waitFor({state:'hidden'});
      await page.waitForFunction(()=>document.querySelector('[data-squad-tile]')===document.activeElement,null,{timeout:2000});
      const returned=await bodyState();row.squadRestoration={before:squadBefore,after:returned};check(JSON.stringify(returned)===JSON.stringify(squadBefore),'Squad Back restores body and page position');check(await bytes()===before,'Closing squad preserves complete saved bytes');
    }
    const open=page.locator(soccer?'[data-soccer-programme-open]':'[data-us-programme-open]');await open.waitFor({timeout:15000});
    await open.scrollIntoViewIfNeeded();const prepared=await bodyState();
    await open.evaluate(e=>{window.__programmeOpening=null;e.addEventListener('click',()=>{window.__programmeOpening={y:scrollY,overflow:document.body.style.overflow,computed:getComputedStyle(document.body).overflow,locked:document.body.getAttribute('data-scroll-locked')};},{capture:true,once:true,passive:true});});
    await open.click();const pageBefore=await page.evaluate(()=>window.__programmeOpening);check(!!pageBefore,'Actual opener click records page and body state before the modal handler');row.opening={prepared,clicked:pageBefore};await dialog.waitFor();
    check(await bytes()===before,'Opening Help preserves the complete career');
    const healthy=await measure('help'),openingObservation={before:pageBefore,after:{y:healthy.pageY}};check(openingFailures(openingObservation).length===0,'Opening the modal preserves the actual click-time page position');await shot('help');
    if(!report.controls.some(c=>c.name==='entry-observations')){
      const held=await bytes(),observed={cookie:cookieLayout,opening:openingObservation},failures=v=>[...cookieFailures(v.cookie),...openingFailures(v.opening)];
      check(failures(observed).length===0,'Actual consent and opening observations pass before the copied control');
      const faulty=structuredClone(observed),painted=faulty.cookie.controls[0].painted,pageY=faulty.opening.after.y,innerWidth=faulty.cookie.viewport.inner.width;faulty.cookie.controls[0].painted=false;faulty.cookie.viewport.inner.width=faulty.cookie.viewport.requested.width+51;faulty.opening.after.y=pageY+1;
      check(painted===true&&JSON.stringify(faulty)!==JSON.stringify(observed),'Copied entry control alters an actual painted button viewport width and opening position');assert.deepEqual(failures(faulty),['cookie-painted','viewport-scale','opening-position']);check(true,'Copied entry detector rejects exactly the obstructed consent button expanded viewport and modal page jump');
      faulty.cookie.controls[0].painted=painted;faulty.cookie.viewport.inner.width=innerWidth;faulty.opening.after.y=pageY;check(JSON.stringify(faulty)===JSON.stringify(observed)&&failures(faulty).length===0,'Copied entry detector restores the complete observations');check(await bytes()===held,'Copied entry detector preserves the entire actual raw save');
      report.controls.push({name:'entry-observations',effective:true,failed:['cookie-painted','viewport-scale','opening-position'],restored:true,scope:'Copied actual observation, not a served product mutation'});
    }
    await dialog.locator(soccer?'[data-programme-start]':'[data-us-programme-start]').click();
    const tileSelector=soccer?'[data-programme-tile]':'[data-us-programme-tile]',tiles=await dialog.locator(tileSelector).evaluateAll(es=>es.map(e=>e.getAttribute('data-programme-tile')??e.getAttribute('data-us-programme-tile')));
    if(soccer){
      const expected=[['tactics','Tactical role'],['position','Second position'],['set_pieces','Set piece duty'],['promise','Manager promise'],['negotiation','Contract counteroffer'],['bonuses','Performance bonus'],['adaptation','New club adaptation'],['fitness','Return to fitness'],['captain','Captain duties'],['loan','Loan option to stay'],['loyalty','Loyalty contract']],observed=[];
      for(const tile of tiles){const item=dialog.locator('[data-programme-tile="'+tile+'"]'),label=(await item.innerText()).replace(/\s+/g,' ').trim(),accessible=dialog.getByRole('button',{name:label,exact:true});observed.push({id:tile,label,accessible:await accessible.count()===1&&await accessible.getAttribute('data-programme-tile')===tile});}
      const menuFailures=items=>[...(JSON.stringify(items.map(v=>v.id))===JSON.stringify(expected.map(v=>v[0]))?[]:['ordered-ids']),...(items.every(v=>{const title=expected.find(e=>e[0]===v.id)?.[1];return title&&(v.label===title||v.label.startsWith(title+' '))&&v.accessible===true;})?[]:['accessible-labels'])];
      check(menuFailures(observed).length===0,'All eleven Soccer systems have their exact ordered identities and accessible title labels');row.programmeMenu=observed;
      if(!report.controls.some(c=>c.name==='programme-menu')){
        const held=await bytes(),healthy=JSON.stringify(observed),faulty=structuredClone(observed),variants=[];
        for(const kind of ['omit-loyalty','reorder','rename']){
          if(kind==='omit-loyalty')faulty.splice(faulty.findIndex(v=>v.id==='loyalty'),1);else if(kind==='reorder')[faulty[0],faulty[1]]=[faulty[1],faulty[0]];else faulty[0].label='Wrong programme label';
          check(JSON.stringify(faulty)!==healthy,'Copied menu '+kind+' changes actual observed facts');const failures=menuFailures(faulty);assert.deepEqual(failures,[kind==='rename'?'accessible-labels':'ordered-ids']);check(true,'Copied menu '+kind+' is rejected by the exact identity or accessible-label guard');variants.push({kind,changed:structuredClone(faulty),failed:failures});
          faulty.splice(0,faulty.length,...structuredClone(observed));check(JSON.stringify(faulty)===healthy&&menuFailures(faulty).length===0,'Copied menu '+kind+' restores the full actual observation');
        }
        check(await bytes()===held,'Copied menu detectors preserve the complete saved career');report.controls.push({name:'programme-menu',effective:true,variants,restored:true,scope:'Copied actual observations, not served product mutations or fault screenshots'});
      }
    }else check(tiles.length===6,'Every promised gameplay system is present');await measure('tiles');await shot('tiles');
    for(const tile of tiles){await dialog.locator('['+(soccer?'data-programme-tile':'data-us-programme-tile')+'="'+tile+'"]').click();
      await measure(tile);if(width===320||tile===tiles[0])await shot(tile);
      if(soccer&&tile==='loyalty'){
        const old=await bytes(),initial=JSON.parse(old),detail=dialog.locator('[data-programme-detail="loyalty"]'),cash=detail.locator('[data-programme-choice="cash"]'),loyalty=detail.locator('[data-programme-choice="loyalty"]');
        check(await detail.getByRole('heading',{name:'Higher weekly pay',exact:true}).count()===1&&await detail.getByRole('heading',{name:'Loyalty payout',exact:true}).count()===1,'Loyalty exposes both actual contract choices');
        if(fixture.id==='counteroffer'){
          check(initial.transferSituation.offer.wage===55000&&initial.transferSituation.offer.contractYears===3&&!Object.hasOwn(initial,'loyaltyContracts'),'Counteroffer fixture has real three-year cash terms without a ledger');check(await cash.isDisabled()&&await loyalty.isEnabled(),'Cash is current and the loyalty choice is genuinely eligible');
          check((await detail.locator('[data-programme-option="cash"] [data-programme-effect]').innerText()).trim()==='Keep the quoted EUR 55,000 a week.','Cash option shows the actual negotiated wage');
          await detail.getByRole('button',{name:'Choose Loyalty payout',exact:true}).click();await page.waitForFunction(({key,old})=>localStorage.getItem(key)!==old,{key:fixture.key,old},{timeout:2000});
          const pendingRaw=await bytes(),pending=JSON.parse(pendingRaw),ledger=pending.loyaltyContracts,quote=ledger?.pending,lastYear=initial.seasons[initial.seasons.length-1].year;
          check(ledger?.v===1&&ledger.deals.length===0&&quote?.club==='Chelsea'&&quote.baseWeeklyWage===55000&&quote.weeklyWage===49500&&quote.bonusEuros===1287000&&quote.years===3&&quote.firstYear===lastYear+1&&quote.finalYear===lastYear+3&&typeof quote.key==='string'&&quote.key.length>0&&typeof quote.offerToken==='string'&&quote.offerToken.length>0,'The actual pending quote records lower weekly pay, the fixed bonus and contract years');
          const withoutPending=structuredClone(pending);delete withoutPending.loyaltyContracts;assert.deepEqual(withoutPending,initial);check(pending.weeklyWage===initial.weeklyWage&&pending.netWorth===initial.netWorth&&pending.totalEarnings===initial.totalEarnings,'Choosing a pending quote preserves the full other state and all current money');
          check((await detail.locator('[data-programme-option="loyalty"] [data-programme-effect]').innerText()).trim()==='EUR 49,500 a week and EUR 1,287,000 after 3 recorded contract seasons.','Actual loyalty effect displays the recorded pay, bonus and duration');check(await loyalty.isDisabled()&&await cash.isEnabled(),'Loyalty is now current and cash can be restored');await measure('loyalty-pending');await shot('loyalty-pending');
          await detail.getByRole('button',{name:'Choose Higher weekly pay',exact:true}).click();await page.waitForFunction(({key,old})=>localStorage.getItem(key)===old,{key:fixture.key,old},{timeout:2000});const restored=await bytes();check(restored===old,'Choosing cash restores the complete pre-tile raw save');check(await cash.isDisabled()&&await loyalty.isEnabled(),'The cash choice is current again');await measure('loyalty-cash-restored');await shot('loyalty-cash-restored');
          const file=id+'-loyalty-cash-roundtrip.json';fs.writeFileSync(path.join(out,file),JSON.stringify({before:old,pending:pendingRaw,restored},null,2));row.loyaltyRoundTrip={file,before:sha(old),pending:sha(pendingRaw),restored:sha(restored)};
        }else{
          check(await cash.isDisabled()&&await loyalty.isDisabled(),'A career without a current permanent offer refuses both contract actions');check(await detail.locator('[data-programme-disabled-reason]').count()===2,'Unavailable contract actions explain their actual refusal');check(await bytes()===old,'Inspecting an unavailable loyalty plan preserves the complete career');row.loyaltyUnavailable={before:sha(old),after:sha(await bytes()),reasons:await detail.locator('[data-programme-disabled-reason]').allTextContents()};
        }
      }else{
      const choice=dialog.locator(soccer?'[data-programme-choice]:not(:disabled)':'[data-us-programme-choice]:not(:disabled):not([data-us-programme-choice$=":normal"])').first();
      if(await choice.count()){const selected=await choice.getAttribute(soccer?'data-programme-choice':'data-us-programme-choice'),old=await bytes();await choice.click();await page.waitForFunction(({key,old})=>localStorage.getItem(key)!==old,{key:fixture.key,old},{timeout:2000});const current=await bytes();check(current!==old,'Choice records a real saved decision');const file=id+'-choice-'+tile+'.json';fs.writeFileSync(path.join(out,file),JSON.stringify({before:old,after:current},null,2));row.choices.push({tile,selected,file,before:sha(old),after:sha(current)});}
      }
      await dialog.locator(soccer?'[data-programme-back]':'[data-us-programme-back]').click();
    }
    const chosen=await bytes();check(row.choices.length>=(fixture.id==='counteroffer'?1:soccer?7:5),'Context supports substantive decisions');
    await dialog.locator(soccer?'[data-programme-help]':'[data-us-programme-help]').click();check(await bytes()===chosen,'Reopened rules preserve selected decisions');
    await page.waitForFunction(selector=>{const e=document.querySelector(selector);return e&&e.contains(document.activeElement);},dialogSelector,{timeout:2000});
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
    try{await page.waitForFunction(({selector,before})=>{const e=document.querySelector(selector);return e===document.activeElement&&scrollY===before.y&&document.body.style.overflow===before.overflow&&getComputedStyle(document.body).overflow===before.computed&&document.body.getAttribute('data-scroll-locked')===before.locked;},{selector:soccer?'[data-soccer-programme-open]':'[data-us-programme-open]',before:pageBefore},{timeout:2000});}
    catch(error){row.restoration={before:pageBefore,after:await bodyState(),active:await page.evaluate(()=>({tag:document.activeElement?.tagName,label:document.activeElement?.getAttribute('aria-label'),text:document.activeElement?.textContent}))};throw error;}
    check(await bytes()===chosen,'Escape preserves choices');
    const returned=await bodyState();row.restoration={before:pageBefore,after:returned};check(JSON.stringify(returned)===JSON.stringify(pageBefore),'Close restores page position and inline/computed body lock');check(await open.evaluate(e=>e===document.activeElement),'Close restores the opener');
    await reloadHeld('chosen',chosen);
    const saved=JSON.parse(chosen),oldLength=soccer?saved.seasons.length:saved.c.seasons.length;
    if(fixture.id==='counteroffer'){
      check(saved.transferSituation.offer.wage===55000&&saved.weeklyWage===fixture.value.weeklyWage,'Counteroffer changes offered pay, current contract stays until signing');
      await page.getByRole('button',{name:'Review contract with Chelsea',exact:true}).click();
      const review=page.locator('[data-soccer-offer-review]');await review.waitFor();
      check(await review.locator('[data-offer-signed-wage]').getAttribute('data-offer-signed-wage')==='55000','Actual contract review shows the counteroffered wage');
      await review.getByRole('button',{name:'Sign contract',exact:true}).click();
      await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).phase==='playing',fixture.key);
      const signedBytes=await bytes(),signed=JSON.parse(signedBytes);check(signed.weeklyWage===55000&&signed.currentClub==='Chelsea','Signing applies the actual negotiated contract');
      await reloadHeld('signed',signedBytes);
      fs.writeFileSync(path.join(out,id+'-saves.json'),JSON.stringify({before:JSON.parse(before),chosen:saved,signed},null,2));check(row.errors.length===0&&row.assetErrors.length===0,'No app or local asset exceptions');row.ok=true;continue;
    }
    await page.getByRole('button',{name:soccer?'Next Season':/Play the \d+ season/i,exact:soccer}).first().click();
    await page.waitForFunction(({key,length,soccer})=>{const s=JSON.parse(localStorage.getItem(key)||'null');return(soccer?s?.seasons:s?.c?.seasons)?.length>length;},{key:fixture.key,length:oldLength,soccer},{timeout:15000});
    const advanced=await bytes(),actual=JSON.parse(advanced),last=soccer?actual.seasons.at(-1):actual.c.seasons.at(-1);check((soccer?actual.seasons:actual.c.seasons).length===oldLength+1,'One click plays exactly one actual season');
    check(!!(soccer?last.programme:actual.c.programmeResults?.length),'Actual season retains planning settlement');
    fs.writeFileSync(path.join(out,id+'-saves.json'),JSON.stringify({before:JSON.parse(before),chosen:saved,advanced:actual},null,2));const reloaded=JSON.parse(await reloadHeld('settled',advanced));check((soccer?reloaded.seasons:reloaded.c.seasons).length===oldLength+1,'Settled season survives reload without replay');check(row.errors.length===0&&row.assetErrors.length===0,'No app or local asset exceptions');
    if(!report.controls.some(c=>c.name==='touch-size')){const held=await bytes(),faulty=structuredClone(healthy),height=faulty.controls[0].height;faulty.controls[0].height=1;check(JSON.stringify(faulty)!==JSON.stringify(healthy),'Copied layout control changes an observed height');const failures=layoutFailures(faulty);assert.deepEqual(failures,['touch-size']);check(true,'Effective copied layout control detects only the unusable button');faulty.controls[0].height=height;check(JSON.stringify(faulty)===JSON.stringify(healthy)&&layoutFailures(faulty).length===0,'Copied layout detector restores the full observed layout');check(await bytes()===held,'Copied detector preserves actual saved bytes');report.controls.push({name:'touch-size',effective:true,failed:failures,restored:true,scope:'Copied actual observation, not a served product mutation'});}
    row.ok=true;
  }catch(error){row.ok=false;row.error=String(error.stack);console.log('FAIL '+id+': '+row.error);await page.screenshot({path:path.join(out,id+'-failure.png')}).catch(()=>{});}finally{await closeCareerContext(context);}
}}finally{await browser.close();server.kill();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
console.log('Career programme native: '+report.checks+' checks, '+report.cases.filter(v=>v.ok).length+'/'+report.cases.length+' completed gameplay journeys');assert.equal(report.cases.length,21);assert(report.cases.every(v=>v.ok));assert.equal(report.controls.length,4);
