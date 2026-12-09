import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const project = process.cwd();
const require = createRequire(path.join(project, 'package.json'));
const { chromium } = require('playwright');
const { answerConsent } = await import(pathToFileURL(path.join(project, 'scripts/lib/answerConsent.mjs')));
const { readFileSync } = fs;
const oldSave = readFileSync(path.join(project, 'scripts/data/cmBookSaveEvertonFixture.json'), 'utf8');
const oldCareer = JSON.parse(oldSave);
const base = process.env.DUKB_ARSENAL_SMOKE_BASE || 'http://127.0.0.1:4192';
const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] });
const saveKey = 'dukb-club-manager-save';
const actual = {'Ezri Konsa':28,'David Raya':30,'Myles Lewis-Skelly':19,'Ben White':28,'Max Dowman':16,'Kepa Arrizabalaga':31};
const compareViewport = async p => await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const waitFor = (locator) => locator.waitFor({ state: 'visible', timeout: 45000 });
const tap = async locator => { await waitFor(locator); await locator.click({ timeout: 15000 }); };
const saved = p => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), saveKey);
const widths = (process.env.DUKB_ARSENAL_SMOKE_WIDTHS || '320,390,768,1366').split(',').map(Number);

try {
  for (const width of widths) {
    const errors = [];
    const context = await browser.newContext({viewport:{width,height:width<700?844:960}, hasTouch: width<700});
    await context.route('**/*', route => {
      const url=new URL(route.request().url());
      return url.origin===base || url.protocol==='data:' ? route.continue() : route.abort();
    });
    const page=await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    const button=(name)=>page.getByRole('button',{name}).first();
    await page.goto(base+'/club-manager',{waitUntil:'domcontentloaded',timeout:45000});
    await answerConsent(page,{wait:2500});
    for(let turn=0; turn<3; turn+=1) {
      const modal=page.locator('[role="dialog"][data-state="open"]').first();
      if(!await modal.isVisible()) break;
      await page.keyboard.press('Escape');
    }
    await tap(button(/^how to play$/i));
    const guide = page.locator('[data-cm-help="instructions"]');
    await waitFor(guide);
    assert((await page.getByRole('region',{name:'Game instructions'}).innerText()).includes('Example'));
    if (process.env.DUKB_VERIFY_PREMIER_AVAILABILITY === 'yes') {
      const availabilityRule = page.locator('[data-cm-help="dated-availability"]');
      await waitFor(availabilityRule);
      assert.match(await availabilityRule.innerText(), /out for Wednesday.*could play Saturday/);
    }
    if (process.env.DUKB_VERIFY_PREMIER_RIVALS === 'yes') {
      const rivalRule = page.locator('[data-cm-help="rival-availability"]');
      await waitFor(rivalRule);
      assert.match(await rivalRule.innerText(), /keeper is out.*check the backup/);
    }
    await page.keyboard.press('Escape');
    await tap(button(/2026-27/i));
    await tap(button(/England/i));
    await tap(button(/Premier League/i));
    await tap(page.getByRole('button',{name:/\bArsenal\b/i}).first());
    await tap(button(/take the job/i));
    await tap(button(/skip: just manage/i));
    await waitFor(page.locator('[data-cm-main-tabs]'));

    await tap(page.getByRole('tab',{name:'Squad',exact:true}));
    const rows=page.locator('[data-cm-squad-row]');
    await waitFor(rows.first());
    const opening=await saved(page);
    assert.equal(opening.clubName,'Arsenal');
    if (process.env.DUKB_VERIFY_PREMIER_SCORING === 'yes') {
      assert.equal(opening.premierLeagueScoring, 'premier-league-scoring-2026-v1');
    }
    if (process.env.DUKB_VERIFY_PREMIER_AVAILABILITY === 'yes') {
      assert.equal(opening.premierLeagueAvailability, 'premier-league-availability-2026-v1');
    }
    if (process.env.DUKB_VERIFY_PREMIER_RIVALS === 'yes') {
      assert.equal(opening.premierLeagueRivalAvailability, 'premier-league-rival-availability-2026-v1');
    }
    if (process.env.DUKB_VERIFY_ESTIMATE_LABEL === 'yes') {
      await waitFor(page.locator('[data-cm-deal-note="squad"]'));
      const expected = opening.openingContractTerms === 'club-contracts-2026-v1'
        ? /ratings and wages are game estimates.*published opening term/i : /ratings, wages and deal lengths are game estimates/i;
      assert.match(await page.locator('[data-cm-deal-note="squad"]').innerText(), expected);
    }
    assert(!opening.squad.some(p=>/Valent[ií]n Serrano/i.test(p.name)),'foreign club record leaked into Arsenal');
    for (const [name,age] of Object.entries(actual)) {
      const p=opening.squad.find(entry=>entry.name===name);
      assert.equal(p?.age,age,name);
      const row=rows.filter({has:page.getByText(name,{exact:true})}).first();
      await waitFor(row);
      const label=width<768 ? (await row.innerText()).match(/\b(\d+)y\b/)?.[1] : await row.locator('[data-cm-cell="age"]').innerText();
      assert.equal(Number(label),age,name+' row');
    }
    assert(await compareViewport(page),'Squad horizontal overflow at '+width);
    const shots=process.env.DUKB_ARSENAL_SMOKE_SHOTS;
    if(shots) await page.screenshot({path:path.join(shots,`arsenal-${width}.png`)});
    console.log(`${width}px verified six shown ages, ${opening.squad.length} total squad rows and no namesake`);

    await tap(page.getByRole('tab',{name:'Home',exact:true}));
    await tap(button(/quick sim/i));
    if (await button(/^continue$/i).isVisible()) await tap(button(/^continue$/i));
    await page.waitForFunction(([k,w])=>JSON.parse(localStorage.getItem(k)??'null')?.week>w,[saveKey,opening.week],{timeout:40000});
    const played=await saved(page);
    await page.reload({waitUntil:'domcontentloaded',timeout:45000});
    const resume=button(/^resume career$/i);
    await tap(resume);
    await waitFor(page.locator('[data-cm-main-tabs]'));
    assert.equal((await saved(page)).week, played.week);
    assert.equal((await saved(page)).clubName,'Arsenal');

    await page.close();
    const legacy = await context.newPage();
    legacy.on('pageerror', e=>errors.push(e.message));
    await legacy.goto(base+'/robots.txt',{waitUntil:'domcontentloaded'});
    await legacy.evaluate(([k,v])=>{localStorage.clear();localStorage.setItem(k,v)},[saveKey,oldSave]);
    await legacy.goto(base+'/club-manager?resume=active',{waitUntil:'domcontentloaded',timeout:45000});
    await answerConsent(legacy,{wait:2500});
    const legacyResume=legacy.getByRole('button',{name:/^resume career$/i}).first();
    if(await legacyResume.isVisible()) await tap(legacyResume);
    await waitFor(legacy.locator('[data-cm-main-tabs]'));
    assert.equal((await legacy.locator('h1').first().textContent()).trim(),oldCareer.clubName);
    const reopened=await saved(legacy);
    assert.deepEqual([reopened.clubName,reopened.season,reopened.week],[oldCareer.clubName,oldCareer.season,oldCareer.week]);
    assert(await compareViewport(legacy),'Legacy hub horizontal overflow at '+width);
    assert.equal(reopened.premierLeagueScoring, oldCareer.premierLeagueScoring);
    assert.equal(reopened.premierLeagueAvailability, oldCareer.premierLeagueAvailability);
    assert.equal(reopened.premierLeagueRivalAvailability, oldCareer.premierLeagueRivalAvailability);
    if (process.env.DUKB_VERIFY_CAREER_SQUAD === 'yes') {
      await legacy.close();
      const career = JSON.parse(readFileSync(path.join(project,'scripts/data/careerLeagueWorldSaves1100.json'),'utf8')).saves.find(s=>s.id==='ere'&&s.kind==='player').state;
      Object.assign(career,{currentClub:'Arsenal',currentClubTier:1,currentClubCountry:'England',currentClubColor:'#EF0107',currentLeague:'Premier League',phase:'playing',pendingSummary:null,retired:false,leagueWorld:undefined});
      career.seasons = career.seasons.slice(0,2);
      for (const year of [2025, 2026]) {
        career.seasons.at(-1).year=year-1;
        const athlete = await context.newPage();
        athlete.on('pageerror',e=>errors.push(e.message));
        await athlete.goto(base+'/robots.txt',{waitUntil:'domcontentloaded'});
        await athlete.evaluate(c=>localStorage.setItem('soccerCareerSave',JSON.stringify(c)),career);
        await athlete.goto(base+'/soccer-career',{waitUntil:'domcontentloaded',timeout:45000});
        await answerConsent(athlete,{wait:2000});
        await tap(athlete.locator('[data-squad-tile]'));
        await tap(athlete.locator('[data-squad-open="bench"]'));
        const bench=athlete.locator('[data-squad-screen="bench"]');
        await waitFor(bench);
        assert(await bench.locator('[data-squad-man]').count()>0, 'The saved squad bench was empty');
        assert(!/Valent[ií]n Serrano/i.test(await bench.innerText()), 'the wrong club leaked to Soccer Career');
        await athlete.keyboard.press('Escape');
        await tap(athlete.locator('[data-squad-open="eleven"]'));
        const xi=athlete.locator('[data-squad-screen="eleven"]');
        await waitFor(xi);
        assert.equal(await xi.locator('[data-squad-man]').count(),11);
        assert(!/Valent[ií]n Serrano/i.test(await xi.innerText()));
        assert(await compareViewport(athlete),'Career horizontal overflow at '+width);
        console.log(`${width}px Soccer Career opening ${year}: restored saved pro and checked starters and bench`);
        await athlete.close();
      }
    }
    assert.deepEqual(errors,[]);
    console.log(`${width}px played calendar entry ${opening.week} -> ${played.week}, reopened new save and old ${oldCareer.clubName} week ${oldCareer.week}`);
    await context.close();
  }
} finally { await browser.close(); }
