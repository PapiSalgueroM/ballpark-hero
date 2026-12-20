// Exercise the ceremony on a local build, using a disposable career and no external traffic.
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { value: { engine, saves } } = await bundleTransferBrief();
const clubs = engine.FALLBACK_CLUBS;
function fourthPlace() {
  const random = Math.random;
  try {
    let seed = 361;
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    const skills = { pace: 93, shooting: 93, passing: 93, dribbling: 93, defending: 93, physical: 93, reflexes: 93 };
    const start = engine.initCareer('Alex Bailey', 'England', 'ST', '2020s', skills, 93, 2026, clubs, null, 99);
    const club = clubs.find(team => team.name === 'Liverpool');
    const signed = engine.acceptOffer(start, { club, contractYears: 5, wage: 300000, transferFee: 0 });
    const end = engine.advanceProSeason({ ...signed, phase: 'playing', age: 26, rival: null, competitiveAwards: true }, clubs);
    const summary = end.phase === 'newspaper' ? engine.dismissNewspaper(end) : end;
    return engine.dismissSummary(summary, clubs);
  } finally {
    Math.random = random;
  }
}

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
    await context.route('**/*', route => new URL(route.request().url()).origin === origin && route.request().method() === 'GET'
      ? route.continue() : route.abort());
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
    const history = page.getByRole('button', { name: 'Ballon d’Or history' });
    const table = page.getByRole('table', { name: 'Voting points' });
    const rivals = page.getByRole('combobox', { name: 'Compare your season with' });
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
      await page.getByText('Performance +16 · Honours -27', { exact: true }).waitFor();
      assert.equal(await rivals.locator('option').count(), 9);
      await fit();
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
      await page.reload({ waitUntil: 'domcontentloaded' });
      await activate(history);
      await gap.waitFor();
      await fit();
      const saved = saves.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
      const row = saved.seasons.at(-1);
      assert.equal(saved.pendingBallonDor, null);
      assert.equal(row.ballonDorRank, 4);
      const ballot = engine.ballonVotesFor(saved).get(row.year);
      assert.deepEqual(ballot.vote, night.vote);
      assert.deepEqual(ballot.nominees.map(n => n.points), night.nominees.map(n => n.points));
      assert.deepEqual(errors, []);
      console.log(width, 'Fourth place, all nine comparisons, final scores and history after reload passed');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
