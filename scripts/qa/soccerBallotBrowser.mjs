// Exercise the ceremony on a local build, using a disposable career and no external traffic.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from '../lib/playwrightLoader.mjs';
import { engine, fourthPlace, saves } from './soccerBallotFixture.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Content-Type': 'application/json' };
const user = { id: '11110000-0000-4000-8000-000000000001', role: 'authenticated', user_metadata: {}, app_metadata: {}, email: 'fixture@example.test' };
const sessionKey = readFileSync('src/integrations/supabase/clientReady.ts', 'utf8').match(/AUTH_STORAGE_KEY = '([^']+)'/)[1];
const game = fourthPlace();
assert.equal(game.phase, 'ballon_dor');
const night = game.pendingBallonDor;
assert.equal(night.playerRank, 4);
assert.equal(night.playerPoints, 50);
assert.equal(night.nominees[0].points, 61);
const raw = saves.serializeSoccerCareerSave(game, 1);
const browser = await chromium.launch({ timeout: 150000 });
try {
  for (const width of [320, 360, 1366]) {
    const mobile = width < 400;
    const context = await browser.newContext({ viewport: { width, height: 880 }, hasTouch: mobile,
      reducedMotion: mobile ? 'reduce' : 'no-preference', serviceWorkers: 'block' });
    const reports = [];
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin && request.method() === 'GET') return route.continue();
      const send = obj => route.fulfill({ status: 200, headers, body: JSON.stringify(obj) });
      if (request.method() === 'OPTIONS') return send({});
      if (url.pathname === '/functions/v1/report-relay') {
        if (request.method() === 'POST') reports.push(request.postDataJSON());
        return send({ ok: true });
      }
      if (request.method() === 'GET') {
        if (url.pathname === '/auth/v1/user') return send(user);
        if (url.pathname === '/rest/v1/user_roles') return send([{ role: 'admin' }]);
        if (url.pathname === '/rest/v1/question_reports') return send(reports.map((r, i) => ({
          ...r, id: '22220000-0000-4000-8000-00000000000' + i, emailed: true, admin_note: null,
          status: 'new', resolved: false, created_at: r.game_context.submittedAt, resolved_at: null,
          priority: 'high', fix_ref: null,
        })));
      }
      return route.abort();
    });
    await context.addInitScript(value => {
      if (localStorage.getItem('seed')) return;
      localStorage.setItem('seed', 'yes');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('seasonCentre:help', '1');
      localStorage.setItem('soccerCareerSave', value);
    }, raw);
    const page = await context.newPage();
    page.setDefaultTimeout(75000);
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const activate = element => mobile ? element.tap() : element.press('Enter');
    const fit = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const shot = async (element, name) => {
      if (!process.env.SHOTS) return;
      await element.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.screenshot({ path: process.env.SHOTS + '/ballot-' + name + '-' + width + '.png', animations: 'disabled' });
    };
    const readSave = async () => saves.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
    const report = async include => {
      const before = reports.length;
      await activate(table.locator('..').getByRole('button', { name: 'Report a problem', exact: true }));
      const dialog = page.getByRole('dialog', { name: 'Report a problem' });
      await activate(dialog.getByRole('button', { name: 'Bug', exact: true }));
      await dialog.getByLabel('Describe the problem').fill('The points look wrong.');
      const details = dialog.getByRole('checkbox', { name: /Include game and browser details/ });
      if (include) await details.check();
      else await details.uncheck();
      await activate(dialog.getByRole('button', { name: 'Submit Report' }));
      await dialog.getByText('Thanks for reporting!').waitFor();
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(reports.length, before + 1);
      assert.equal(reports.at(-1).game_type, 'soccer-career');
      return reports.at(-1).game_context;
    };
    const history = page.getByRole('button', { name: 'Ballon d’Or history' });
    const table = page.getByRole('table', { name: 'Voting points' });
    const rivals = page.getByRole('combobox', { name: 'Compare your season with' });
    const shortlist = async from => {
      const toggle = page.getByRole('button', { name: 'Season dates, keepers and teammates' });
      await activate(toggle);
      const facts = page.locator('[data-ballot-field]');
      await facts.waitFor();
      const text = await facts.innerText();
      assert(text.includes('Liverpool · ' + night.year), text.slice(0, 160));
      const club = night.nominees.filter(n => n.club === 'Liverpool');
      assert(text.includes(club.reduce((sum, n) => sum + n.points, 0) + ' points across ' + club.length));
      assert.equal(await facts.getByText('Your score', { exact: true }).count(), 1);
      const keepers = night.nominees.filter(n => n.position === 'GK');
      if (!keepers.length) assert(text.includes('No goalkeeper made this shortlist.'));
      else for (const keeper of keepers) assert(text.includes(keeper.name));
      await fit();
      if (from === 'ceremony') await shot(facts, 'season');
      await activate(toggle);
      await facts.waitFor({ state: 'hidden' });
      console.log(width, from, night.year, 'club finalists', club.length, 'keepers', keepers.length);
    };
    const gap = page.getByText('11 points behind', { exact: true });
    try {
      await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
      await activate(page.getByRole('link', { name: 'Resume slot 1' }));
      const toggle = page.locator('summary').filter({ hasText: 'Compare scores' });
      await toggle.waitFor();
      assert.equal(await history.count(), 0, 'A pending vote must not appear in history');
      await activate(toggle);
      await table.waitFor();
      await gap.waitFor();
      await page.getByText('Why you finished fourth', { exact: true }).waitFor();
      await activate(page.getByRole('button', { name: 'Compare with third place' }));
      assert.equal(await rivals.inputValue(), '2');
      await fit();
      await rivals.selectOption('0');
      await gap.waitFor();
      await shortlist('ceremony');
      await page.getByText('Performance +16 · Honours -27', { exact: true }).waitFor();
      assert.equal(await rivals.locator('option').count(), 9);
      const projection = page.locator('summary').filter({ hasText: 'What would it take' });
      await activate(projection);
      await activate(page.getByRole('button', { name: 'Try +12 goals', exact: true }));
      await page.getByText('62 vs 61', { exact: true }).waitFor();
      await shot(projection.locator('..'), 'projection');
      await page.getByLabel('Extra goals').press('ArrowLeft');
      await page.getByText(/Tied\. The listed rival/).waitFor();
      await activate(page.getByRole('button', { name: 'Try +23 assists', exact: true }));
      await page.getByText('61.5 vs 61', { exact: true }).waitFor();
      await fit();
      const attached = await report(true);
      assert.equal(attached.contextTruncated, false);
      assert.equal(attached.ballot.you.points, 50);
      assert.equal(attached.ballot.you.assists, night.vote.assists);
      assert.equal(attached.ballot.rival.points, 61);
      assert.equal(attached.ballot.rank, 4);
      assert.equal(attached.ballot.against, 1);
      for (const n of night.nominees) assert(!JSON.stringify(attached.ballot).includes(n.name));
      assert.deepEqual((await readSave()).pendingBallonDor.vote, night.vote);
      console.log(width, 'Projected lead and tie, private recorded scores and unchanged pending vote passed');
      await activate(page.getByRole('button', { name: /^Continue/ }).first());
      await activate(history);
      await page.getByRole('combobox', { name: 'Award season' }).waitFor();
      await gap.waitFor();
      await page.getByText('Your finish · #4 · Competitive').waitFor();
      for (const [i, rival] of night.nominees.filter(n => !n.isPlayer).entries()) {
        await rivals.selectOption(String(i));
        const diff = night.playerPoints - rival.points;
        const unit = Math.abs(diff) === 1 ? 'point' : 'points';
        const label = diff ? `${Math.abs(diff)} ${unit} ${diff > 0 ? 'ahead' : 'behind'}` : 'Level on points';
        await page.getByText(label, { exact: true }).waitFor();
        const scores = table.getByRole('row').last().getByRole('cell');
        assert.deepEqual(await scores.allTextContents(), [String(night.playerPoints), String(rival.points)]);
        await fit();
      }
      const archived = await report(width !== 320);
      if (width === 320) {
        for (const key of ['ballot', 'diagnostics', 'soccerProgress']) assert(!(key in archived));
      } else {
        assert.equal(archived.ballot.against, 10);
        assert.equal(archived.ballot.rival.points, night.nominees[9].points);
      }
      await page.reload({ waitUntil: 'domcontentloaded' });
      await activate(history);
      await gap.waitFor();
      await fit();
      await shortlist('archive');
      const saved = await readSave();
      const row = saved.seasons.at(-1);
      assert.equal(saved.pendingBallonDor, null);
      assert.equal(row.ballonDorRank, 4);
      const ballot = engine.ballonVotesFor(saved).get(row.year);
      assert.deepEqual(ballot.vote, night.vote);
      assert.deepEqual(ballot.nominees.map(n => n.points), night.nominees.map(n => n.points));
      console.log(width, 'Fourth place, all nine comparisons, final scores and history after reload passed');
      const playing = { ...saved, phase: 'playing' };
      await page.evaluate(value => localStorage.setItem('soccerCareerSave', value), saves.serializeSoccerCareerSave(playing, 1));
      await page.reload({ waitUntil: 'domcontentloaded' });
      const target = page.locator('[data-season-ambition]:visible');
      await activate(target);
      const option = page.locator('[data-ambition-option="ballot"]');
      await option.waitFor();
      const points = night.nominees[2].points + 0.5;
      assert((await option.innerText()).includes(points + ' pts'));
      await shot(option, 'target');
      await fit();
      await activate(option);
      await target.getByText(/Ballon d’Or points/).waitFor();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await target.getByText(/Ballon d’Or points/).waitFor();
      const held = (await readSave()).seasonAmbition;
      assert.equal(held.target, points);
      assert.equal(held.year, row.year + 1);
      assert.equal(held.stat, 'ballot');
      await activate(target);
      await activate(page.getByRole('button', { name: 'Clear this target' }));
      await target.getByText(/Choose a personal challenge/).waitFor();
      assert.equal((await readSave()).seasonAmbition, undefined);
      console.log(width, 'Pin, reload and clear the third-place benchmark passed');
      await page.evaluate(({ key, user }) => localStorage.setItem(key, JSON.stringify({
        access_token: 'isolated-fixture', refresh_token: 'isolated-fixture', expires_in: 7200,
        expires_at: Math.floor(Date.now() / 1000) + 7200, token_type: 'bearer', user,
      })), { key: sessionKey, user });
      await page.goto(origin + '/admin/reports', { waitUntil: 'domcontentloaded' });
      const cards = page.locator('[data-report]');
      await cards.first().waitFor();
      assert.equal(await cards.count(), 2);
      const query = page.getByRole('searchbox', { name: 'Search reports' });
      await query.fill('“34 performance” "27 honours"');
      assert.equal(await cards.count(), 1);
      await query.fill('compared with #1');
      assert.equal(await cards.count(), 1);
      const comparison = cards.getByRole('region', { name: 'Soccer Career progress' });
      const summary = await comparison.innerText();
      assert(summary.includes('Player #4'));
      assert(summary.includes('Compared with #1'));
      assert(summary.includes('34 performance + 27 honours = 61'));
      assert(!summary.includes('61.5'));
      await shot(comparison, 'admin');
      await fit();
      await query.fill('compared with #10');
      assert.equal(await cards.count(), width === 320 ? 0 : 1);
      assert.deepEqual(errors, []);
      console.log(width, 'Local admin search matched recorded ballots only');
    } catch (error) {
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/ballot-failed-' + width + '.png' });
      throw error;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
