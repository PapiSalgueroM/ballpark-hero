// Isolated production preview. Use a simulated final and sign with the team
// that beat us, then confirm their place and the original two sides on reload.
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief, seeded, transferFixture } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { value: bundle } = await bundleTransferBrief();
const { engine, saves } = bundle;
function fixture() {
  const career = transferFixture(bundle);
  const prior = career.seasons.slice(0, -1);
  const arsenal = engine.FALLBACK_CLUBS.find(c => c.name === 'Arsenal');
  Object.assign(career, { playerName: 'Theo Brooks', currentClub: arsenal.name, currentClubTier: arsenal.tier,
    currentClubCountry: arsenal.country, currentClubColor: arsenal.color, currentLeague: arsenal.league,
    overall: 92, position: 'ST', internationalCareer: true });
  for (const skill of ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'reflexes']) career[skill] = 92;
  assert.equal(engine.calcOverall(career, career.position), career.overall);
  const row = { ...career.seasons.at(-1), club: arsenal.name, clubCountry: arsenal.country, clubTier: arsenal.tier,
    type: 'playing', ovr: 92, apps: 45, leagueApps: 32, rating: 8, goals: 30, assists: 12,
    leagueTitle: false, leagueFinish: 6, leagueSize: 20, championsLeague: false };
  delete row.leagueWorld;
  delete row.playedLeague;
  delete row.cupRun;
  delete row.derbies;
  delete career.leagueWorld;
  for (let seed = 1; seed <= 4000; seed++) {
    const run = seeded(seed, () => engine.simulateUCL({ ...career, seasons: prior }, row)).value;
    const final = run.matches.at(-1);
    if (run.result !== 'Final' || final.decidedBy !== 'penalties') continue;
    const other = engine.FALLBACK_CLUBS.find(c => c.name === final.opponent);
    if (!other || other.name === arsenal.name) continue;
    const campaign = { ...run, seasonYear: row.year, club: arsenal.name };
    career.seasons = [...prior, { ...row, clubCupRun: campaign }];
    career.lastUCLResult = campaign;
    career.transferSituation = { type: 'one_offer', offer: { club: other, wage: 160000, transferFee: 15, contractYears: 3 } };
    const raw = saves.serializeSoccerCareerSave(career, 1);
    assert(saves.isSoccerCareerSave(saves.parseSoccerCareerSave(raw)));
    return { raw, final, campaign, team: other.name };
  }
  throw Error('Missing a real simulated shootout');
}
const { raw, final, campaign, team } = fixture();
console.log('Simulated final', campaign.club, team, final.pensFor, final.pensAgainst);
const browser = await chromium.launch({ timeout: 150000 });
try {
  for (const width of [320, 360, 1366]) {
    const touch = width < 400;
    const context = await browser.newContext({ viewport: { width, height: 940 }, hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference', serviceWorkers: 'block' });
    await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    await context.addInitScript(save => {
      if (localStorage.getItem('fixture')) return;
      localStorage.setItem('fixture', 'yes');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('seasonCentre:help', '1');
      localStorage.setItem('soccerCareerSave', save);
    }, raw);
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const act = async el => {
      await el.scrollIntoViewIfNeeded();
      if (touch) await el.tap();
      else await el.press('Enter');
    };
    const read = async () => saves.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
    const inspect = async (node, name) => {
      await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'page fits');
      assert(await node.evaluate(el => el.scrollWidth <= el.clientWidth + 1), name + ' fits');
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '-' + width + '.png', animations: 'disabled' });
    };
    const button = name => page.getByRole('button', { name, exact: true });
    const report = page.getByRole('region', { name: 'Continental cup result' });
    const outlook = page.getByRole('region', { name: 'Tournament outlook' });
    const start = async () => {
      await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
      await act(page.getByRole('link', { name: 'Resume slot 1' }));
    };
    try {
      await start();
      const route = page.locator('[data-club-entry="holders"]');
      await route.waitFor();
      assert.match(await route.innerText(), /Defending champions/);
      await inspect(route, 'transfer-qualification');
      await act(button('Review contract with ' + team));
      const dialog = page.getByRole('dialog', { name: 'Review contract' });
      await dialog.waitFor();
      assert.equal((await read()).currentClub, 'Arsenal');
      await act(dialog.getByRole('button', { name: 'Sign contract', exact: true }));
      await outlook.waitFor();
      assert((await outlook.textContent()).includes(team));
      assert.match(await outlook.innerText(), /Defending champions/);
      await page.getByText('Signed with ' + team + '!', { exact: true }).waitFor({ state: 'hidden' });
      await inspect(outlook, 'cup-outlook');
      const untouched = await read();
      await act(outlook.locator('summary'));
      const grade = outlook.getByRole('slider', { name: 'Trial average rating' });
      await grade.press('Home');
      await outlook.getByRole('slider', { name: 'Trial club goals' }).press('Home');
      assert.match(await outlook.innerText(), /Trial score/);
      await inspect(outlook.locator('details'), 'squad-chances');
      await act(outlook.getByRole('button', { name: 'Reset preview' }));
      assert.equal(await grade.inputValue(), '8');
      assert.deepEqual(await read(), untouched);
      await act(outlook.locator('summary'));
      const verify = async () => {
        const text = await report.innerText();
        assert(text.includes('Arsenal · ' + campaign.seasonYear));
        assert(text.includes('Arsenal · ' + final.pensFor + '-' + final.pensAgainst + ' on penalties'));
        assert(text.includes('on aggregate'));
        assert(text.includes(' · ' + campaign.playerAssists + (campaign.playerAssists === 1 ? ' assist' : ' assists')));
        const current = await read();
        assert.equal(current.currentClub, team);
        assert.deepEqual(current.lastUCLResult, campaign);
        assert.deepEqual(current.seasons.at(-1).clubCupRun, campaign);
      };
      await verify();
      await inspect(report, 'cup-history');
      await act(report.locator('summary').first());
      await report.getByText('MD1', { exact: true }).waitFor();
      await start();
      await outlook.waitFor();
      await verify();
      assert.deepEqual(errors, []);
      console.log(width, 'Transfer, new entry, trial squad and reset, two legs, shootout, assists, group matches and save reload passed');
    } catch (err) {
      console.error(width, errors, (await page.locator('body').innerText()).slice(0, 900));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
