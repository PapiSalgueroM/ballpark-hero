import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const project = process.cwd();
const require = createRequire(path.join(project, 'package.json'));
const { buildSync } = require('esbuild');
const { chromium } = await import(pathToFileURL(path.join(project, 'scripts/lib/playwrightLoader.mjs')));
const { answerConsent } = await import(pathToFileURL(path.join(project, 'scripts/lib/answerConsent.mjs')));
const proofDir = path.resolve(process.env.DUKB_CONTRACT_PROOF_DIST || path.join(tmpdir(), 'dukb-opening-contract-ui-20261209-renewal-product'));
const fixtureDir = path.resolve(process.env.DUKB_CONTRACT_PROOF_EVIDENCE || path.join(tmpdir(), 'dukb-opening-contract-ui-20261209-renewal-evidence'));
const saveKey = 'dukb-club-manager-save';
const edition = 'club-contracts-2026-v1';
const legacyRaw = fs.readFileSync(path.join(project, 'scripts/data/cmBookSaveEvertonFixture.json'), 'utf8');
const legacy = JSON.parse(legacyRaw);
const widths = (process.env.DUKB_CONTRACT_PROOF_WIDTHS || '320,390,768,1366').split(',').map(Number);
const report = {};
fs.mkdirSync(fixtureDir, { recursive: true });

function finishedCareer() {
  const artifact = buildSync({
    stdin: { contents: `
      import { finishSeason, playNextEntry, renewalTerms, expiringDeals, startCareer } from './src/lib/clubManager';
      import { turnOnNoSack } from './src/lib/clubManagerStart';
      import { withSeed } from './src/lib/managerHotSeat';
      const opts = {
        championshipPlayoffs:true, bundesligaPlayoff:true, frenchPlayoffs:true, inSeasonRatings:true, worldRatingTiming:true,
        opening2026Loans:true, opening2026Transfers:true, premierLeagueScoring:'premier-league-scoring-2026-v1',
        premierLeagueAvailability:'premier-league-availability-2026-v1',
        premierLeagueRivalAvailability:'premier-league-rival-availability-2026-v1', openingContractTerms:'club-contracts-2026-v1',
      };
      const realNow = Date.now;
      try {
        Date.now = () => 1791633600000;
        returnProof(withSeed(116137, () => {
          let state = turnOnNoSack(startCareer('Liverpool','now',undefined,undefined,undefined,undefined,opts));
          if (!state) throw new Error('Could not start keeper-proof save');
          for (let event = 0; state.week < state.calendar.length && event < 120; event += 1) {
            const step = playNextEntry(state, {skipHalftime:true});
            if (step.state.week <= state.week) throw new Error('Stopped at calendar '+state.week+' for '+(step.blocked || step.kind));
            state = step.state;
          }
          if (state.week !== state.calendar.length) throw new Error('Incomplete playoff campaign');
          const final = finishSeason(state).state;
          const vanDijk = final.squad.find(p => p.name === 'Virgil van Dijk');
          if (!vanDijk || !expiringDeals(final).some(d => d.player.id === vanDijk.id) || !final.pendingSummary)
            throw new Error('Actual full campaign failed to reach contract checkpoint');
          return { save: final, renewal: renewalTerms(vanDijk), playerId: vanDijk.id };
        }));
      } finally { Date.now = realNow; }
    `, resolveDir: project },
    platform: 'node', format: 'cjs', bundle: true, write: false, logLevel: 'silent', alias: { '@': './src' },
  });
  let result;
  new Function('require', 'returnProof', artifact.outputFiles[0].text)(require, value => result = value);
  return result;
}

const final = finishedCareer();
fs.writeFileSync(path.join(fixtureDir, 'liverpool-final.json'), JSON.stringify(final.save));
console.log(`Full season fixture used ${final.save.resultLog.length} retained match reports and reached Liverpool week ${final.save.week}`);

const port = Number(process.env.DUKB_CONTRACT_PROOF_PORT || 4269);
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, [path.join(project, 'scripts/lib/hostLikeServer.mjs'), proofDir, String(port)], {
  windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
});
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Temporary host did not start')), 10000);
  server.stdout.once('data', () => { clearTimeout(timer); resolve(); });
  server.once('error', err => { clearTimeout(timer); reject(err); });
  server.once('exit', code => { clearTimeout(timer); reject(new Error('Temporary host exited '+code)); });
});

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: ['--disable-dev-shm-usage'],
}).catch(error => { server.kill(); throw error; });
const wait = loc => loc.waitFor({ state: 'visible', timeout: 30000 });
async function tap(loc) { await wait(loc); await loc.click({ timeout: 15000 }); }
const button = (page, name) => page.getByRole('button', { name }).first();
const tab = (page, title) => page.getByRole('tab', { name: title, exact: true });
async function readSave(page) { return page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), saveKey); }
async function pageWithSave(context, content) {
  const page = await context.newPage();
  await page.goto(origin + '/robots.txt', { waitUntil: 'domcontentloaded' });
  await page.evaluate(([key, value]) => {
    localStorage.setItem(key, value);
    sessionStorage.setItem('dukb-cm-land-on-hub', '1');
  }, [saveKey, content]);
  await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
  await answerConsent(page, { wait: 1200 });
  const resume = button(page, /^resume career$/i);
  if (await resume.isVisible()) await tap(resume);
  return page;
}
async function verifyGuide(page) {
  await tap(button(page, /^how to play$/i));
  const who = page.getByRole('region', { name: 'Game instructions' });
  await wait(who);
  const guide = who.locator('[data-cm-help="game-deals"]');
  const text = await guide.innerText();
  assert.match(text, /Wages are game estimates/);
  assert.match(text, /a published term through 2026\/27/);
  assert.match(text, /new three-year deal/);
  const fits = await who.evaluate(node => node.scrollWidth <= node.clientWidth + 1);
  assert(fits, 'Guide content exceeded its width');
  await page.keyboard.press('Escape');
  await who.waitFor({ state: 'hidden', timeout: 10000 });
}
async function fit(page, width, stage, minimumLabels) {
  const result = await page.evaluate(() => {
    const selectors = '[data-cm-opening-contract], [data-cm-opening-loan-end], [data-cm-opening-purchase-option-eur]';
    const labels = [...document.querySelectorAll(selectors)];
    const visible = labels.filter(node => node.getClientRects().length > 0);
    const over = visible.flatMap(node => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      return box.left < -0.5 || box.right > innerWidth + 0.5 ? [node.textContent.trim()] : [];
    });
    return { width: document.documentElement.scrollWidth, labelCount: visible.length, over };
  });
  assert(result.width <= width + 1, `${stage} layout overflows at ${width}: ${JSON.stringify(result)}`);
  assert.equal(result.over.length, 0, `${stage} cropped labels at ${width}: ${JSON.stringify(result)}`);
  assert(result.labelCount >= minimumLabels, `${stage} labels missing at ${width}: ${JSON.stringify(result)}`);
  return result;
}

try {
  for (const width of widths) {
    const errors = [];
    const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 960 }, hasTouch: width < 700 });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === origin || url.protocol === 'data:' ? route.continue() : route.abort();
    });
    context.on('page', p => p.on('pageerror', err => errors.push(err.message)));
    try {
      const page = await context.newPage();
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await answerConsent(page, { wait: 2500 });
      await verifyGuide(page);
      await tap(button(page, /2026-27/i));
      await tap(button(page, /England/i));
      await tap(button(page, /Premier League/i));
      await tap(button(page, /\bLiverpool\b/i));
      await tap(button(page, /take the job/i));
      await tap(button(page, /skip: just manage/i));
      await wait(page.locator('[data-cm-main-tabs]'));
      await verifyGuide(page);

      const opening = await readSave(page);
      assert.equal(opening.openingContractTerms, edition);
      assert.equal(opening.clubName, 'Liverpool');
      const loan = opening.squad.find(p => p.name.startsWith('Ronald'));
      const vanDijk = opening.squad.find(p => p.name === 'Virgil van Dijk');
      const unknown = opening.squad.find(p => p.name.startsWith('Alisson'));
      assert(loan?.onLoan && loan.loanFrom === 'Barcelona' && unknown?.openingContract?.status === 'undisclosed');
      assert.equal(vanDijk.openingContract.endSummerYear, 2027);
      assert.equal(vanDijk.openingContract.exactEnd, undefined);
      await tap(tab(page, 'Squad'));
      for (const player of [loan, vanDijk, unknown]) {
        const row = page.locator(`[data-cm-squad-row="${player.id}"]`);
        await tap(row.locator('button[aria-expanded]'));
        await wait(page.locator(`[data-cm-squad-detail="${player.id}"]`));
      }
      const loanDetail = await page.locator(`[data-cm-squad-detail="${loan.id}"]`).innerText();
      assert.match(loanDetail, /On loan from Barcelona/);
      assert.match(loanDetail, /Barcelona contract ends 30 June 2031/);
      assert.match(loanDetail, /Loan ends 30 June 2027/);
      assert.match(loanDetail, /Reported purchase option €55m \(for reference\)/);
      assert.match(loanDetail, /Game wage/);
      assert.match(await page.locator(`[data-cm-squad-detail="${vanDijk.id}"]`).innerText(), /Published contract through 2026\/27/);
      assert.match(await page.locator(`[data-cm-squad-detail="${unknown.id}"]`).innerText(), /Opening end unpublished/);
      await wait(page.locator(`[data-cm-opening-loan="${loan.id}"]`));
      assert.equal(await page.locator(`[data-cm-opening-loan="${loan.id}"] [data-cm-opening-purchase-option-eur]`).getAttribute('data-cm-opening-purchase-option-eur'), '55');
      assert.equal(await page.locator(`[data-cm-opening-loan="${loan.id}"] button`).count(), 0);
      const squadFit = await fit(page, width, 'Fresh Squad and Contracts', 8);
      await page.locator(`[data-cm-squad-detail="${loan.id}"] [data-cm-detail="deal"]`).screenshot({path:path.join(fixtureDir,`loan-${width}.png`)});
      const unopened = page.locator('[data-cm-unpublished-toggle]');
      const eligible = opening.squad.filter(p=>p.openingContract?.status==='undisclosed'&&!p.onLoan&&!p.isYouth&&!p.generated&&!p.academyGrad);
      const choices = page.locator('[data-cm-unpublished-deal]');
      const section = page.locator('#cm-unpublished-deals');
      assert(eligible.length > 3, 'Paging fixture lacked enough owned players');
      assert.equal(await unopened.getAttribute('aria-expanded'), 'false');
      assert.equal(await choices.count(), 0);
      await tap(unopened);
      await wait(section);
      const firstPage = await choices.evaluateAll(rows=>rows.map(row=>row.getAttribute('data-cm-unpublished-deal')));
      assert.deepEqual(firstPage, eligible.slice(0,3).map(p=>p.id));
      await tap(section.getByRole('button',{name:'Next unpublished deals'}));
      const secondPage = await choices.evaluateAll(rows=>rows.map(row=>row.getAttribute('data-cm-unpublished-deal')));
      assert.deepEqual(secondPage, eligible.slice(3,6).map(p=>p.id));
      await tap(section.getByRole('button',{name:'Previous unpublished deals'}));
      assert.equal(await choices.filter({hasText:loan.name}).count(), 0);
      const chosen = page.locator(`[data-cm-unpublished-deal="${firstPage[0]}"]`);
      assert.match(await chosen.innerText(), /Opening end unpublished/);
      assert.equal(await chosen.getByRole('button',{name:/^\+Clause/}).count(), 1);
      const unpublishedFit=await fit(page,width,'Unpublished renewal desk',9);
      await chosen.scrollIntoViewIfNeeded();
      const skipLinkIsHidden = await page.locator('.dukb-skip-link').evaluate(node => node.getBoundingClientRect().bottom <= 0);
      assert(skipLinkIsHidden, 'The keyboard skip link covered the scrolled pointer view');
      await page.screenshot({path:path.join(fixtureDir,`unpublished-${width}.png`)});
      await tap(chosen.getByRole('button',{name:/^Renew/}));
      await page.waitForFunction(([key,id])=> {
        const found=JSON.parse(localStorage.getItem(key)??'null')?.squad.find(p=>p.id===id);
        return found && !found.openingContract && found.contractYears > 1;
      }, [saveKey,firstPage[0]]);
      const newlySigned=await readSave(page);
      assert(newlySigned.budget < opening.budget);
      assert.equal(await chosen.count(), 0);
      assert.match(await unopened.textContent(), new RegExp(String(eligible.length-1)));
      await tap(tab(page, 'Home'));
      await tap(button(page, /quick sim/i));
      await tap(button(page, /^continue$/i));
      await wait(page.locator('[data-cm-main-tabs]'));
      await page.waitForFunction(([key, week]) => JSON.parse(localStorage.getItem(key) ?? 'null')?.week > week, [saveKey, opening.week]);
      const played = await readSave(page);
      assert(played.resultLog.length > opening.resultLog.length, 'Quick Sim did not close a match');
      await page.reload({ waitUntil: 'domcontentloaded' });
      const resume = button(page, /^resume career$/i);
      await tap(resume);
      await wait(page.locator('[data-cm-main-tabs]'));
      assert.equal((await readSave(page)).week, played.week);
      await page.close();

      const ending = await pageWithSave(context, JSON.stringify(final.save));
      const checkpoint = ending.locator('[data-cm-deals]');
      await wait(checkpoint);
      const row = checkpoint.locator('[data-cm-deal]').filter({ hasText: 'Virgil van Dijk' });
      assert.equal(await row.getAttribute('data-cm-deal'), 'open');
      assert.equal(await row.locator('[data-cm-opening-contract-end]').getAttribute('data-cm-opening-contract-end'), '2027');
      assert.match(await row.innerText(), /Game wage/);
      assert.equal(await checkpoint.getByText(/Alisson/).count(), 0);
      const checkpointFit = await fit(ending, width, 'Summer contract decisions', 1);
      await tap(row.locator('[data-cm-deal-renew]'));
      await ending.waitForFunction(([key, id]) => {
        const player = JSON.parse(localStorage.getItem(key) ?? 'null')?.squad.find(p => p.id === id);
        return player && !player.openingContract && player.contractYears > 1;
      }, [saveKey, final.playerId]);
      const signed = await readSave(ending);
      const player = signed.squad.find(p => p.id === final.playerId);
      assert.equal(player.wage, final.renewal.wage);
      assert.equal(player.contractYears, final.renewal.years);
      assert.equal(signed.budget, Math.round((final.save.budget - final.renewal.fee) * 10) / 10);
      assert.equal(await row.getAttribute('data-cm-deal'), 'renewed');
      await ending.close();

      const old = await pageWithSave(context, legacyRaw);
      await wait(old.locator('[data-cm-main-tabs]'));
      const saved = await readSave(old);
      assert.deepEqual([saved.clubName, saved.season, saved.week, saved.openingContractTerms], [legacy.clubName, legacy.season, legacy.week, undefined]);
      await tap(tab(old, 'Squad'));
      const squadNote = old.locator('[data-cm-deal-note="squad"]');
      await wait(squadNote);
      assert.match(await squadNote.innerText(), /Ratings, wages and deal lengths are game estimates/);
      assert.equal(await old.locator('[data-cm-opening-contract]').count(), 0);
      const legacyFit = await fit(old, width, 'Legacy Everton', 0);
      if (width === 320) {
        await old.close();
        const damaged = structuredClone(opening);
        const corrupted = damaged.squad.find(p=>p.id===loan.id);
        corrupted.openingContract.exactEnd='2031-02-29';
        corrupted.openingLoan.endDate='2027-06-31';
        const repairedPage=await pageWithSave(context,JSON.stringify(damaged));
        await wait(repairedPage.locator('[data-cm-main-tabs]'));
        await tap(tab(repairedPage,'Squad'));
        await tap(repairedPage.locator(`[data-cm-squad-row="${loan.id}"] button[aria-expanded]`));
        const damagedDetail = repairedPage.locator(`[data-cm-squad-detail="${loan.id}"]`);
        await wait(damagedDetail);
        assert.match(await damagedDetail.innerText(),/Barcelona contract through 2030\/31/);
        assert.equal(await damagedDetail.locator('[data-cm-opening-loan-end]').count(),0);
        await repairedPage.close();
      }
      assert.deepEqual(errors, []);
      report[width] = { squadFit, unpublishedFit, checkpointFit, legacyFit, freshFixture: [opening.week, played.week], renewedYears: player.contractYears, legacyWeek: saved.week };
      console.log(`${width}px passed published terms, dated loan, full time and reload, published and unpublished renewals, and legacy Everton week ${saved.week}`);
    } finally { await context.close(); }
  }
  fs.writeFileSync(path.join(fixtureDir, 'report.json'), JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.kill();
}
