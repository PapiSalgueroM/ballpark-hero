import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

// Exercise the real application response and both ways into the offer.
export async function appointmentBrowser(cm, reload, state, original, club = 'Amiens') {
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const [from, to, league, competition] = {
    Amiens: ['ligue22020', 'ligue12020', 'Ligue 1', 'Coupe de France'],
    Bordeaux: ['bundesliga2020', 'ligue12020', 'Ligue 1', 'Coupe de France'],
    'Bayern Munich': ['ligue12020', 'bundesliga2020', 'Bundesliga', 'DFB-Pokal'],
  }[club];
  assert.equal(cm.careerLeagueOf(state).id, from);
  assert.equal(state.clubName, club === 'Bordeaux' ? 'Bayern Munich' : 'Dijon');
  const stream = cm.keyedRng('application at Dijon'), rolls = [.4, .001];
  Math.random = () => rolls.shift() ?? stream();
  let s = cm.applyForJob(state, club);
  assert.equal(s?.jobHunt.open.status, 'pending');
  for (let i = 0; i < 6 && s.jobHunt.open.status === 'pending'; i++) {
    s = reload(cm.playNextEntry(s, { skipHalftime: true, noCoach: true }).state);
  }
  assert.equal(s.jobHunt.open.status, 'accepted');
  const record = cm.germanOfferRecord(s, club);
  assert.ok(record && record.league === league);
  const saved = JSON.stringify(cm.trimCareer(s));
  const before = JSON.parse(saved);
  Math.random = original;
  const browser = await chromium.launch({ timeout: 120000 });
  try {
    for (const width of [320, 1366]) {
      const touch = width === 320;
      const context = await browser.newContext({ viewport: { width, height: touch ? 568 : 840 }, hasTouch: touch,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: key, value: saved }, { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
        ] }] } });
      await context.route('**/*', route => new URL(route.request().url()).origin === origin && route.request().method() === 'GET'
        ? route.continue() : route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (touch) await node.tap(); else await node.press('Enter');
      };
      const resume = async () => {
        await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await page.getByTestId('cm-show-slots').waitFor();
      };
      try {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await resume();
        const tile = page.locator('[data-cm-hub-tiles]').getByText(touch ? 'Inbox' : 'Manager', { exact: true });
        await press(tile.locator('xpath=ancestor::button[1]'));
        const preview = page.getByRole('region', { name: 'Season you’ll inherit' });
        await preview.waitFor();
        const text = await preview.innerText();
        assert.ok(text.includes(competition + ' · ' + record.cup));
        assert.ok(text.includes(record.points + ' pts from ' + record.games + ' games'));
        assert.ok(await preview.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
        assert.equal((await read()).clubName, state.clubName);
        await press(page.getByRole('button', { name: 'Join ' + club + ' now' }));
        await page.waitForFunction(([k, target]) => JSON.parse(localStorage.getItem(k))?.clubName === target, [key, club]);
        const after = await read();
        assert.deepEqual(after.pairResults, before.pairResults);
        assert.deepEqual(after.table, before.world[to].table);
        assert.deepEqual(after.world[from].table, before.table);
        if (club !== 'Amiens') {
          const neutral = list => list.map(t => ({ ...t, mine: false }));
          assert.deepEqual(neutral(after.cupBracket), before.otherDomesticCup.bracket);
          assert.deepEqual(after.domesticCupScorers, before.otherDomesticCup.scorers);
          assert.deepEqual(after.otherDomesticCup.bracket, neutral(before.cupBracket));
          assert.deepEqual(after.otherDomesticCup.scorers, before.domesticCupScorers);
        }
        await page.reload({ waitUntil: 'domcontentloaded' });
        await resume();
        const resumed = await read();
        assert.equal(resumed.clubName, club);
        for (const k of ['pairResults', 'table', 'cupBracket', 'otherDomesticCup', 'domesticCupScorers', 'squad', 'leagueClubs', 'week']) assert.deepEqual(resumed[k], after[k], k);
        assert.deepEqual(errors, []);
        console.log(state.clubName, 'to', club, width, touch ? 'Inbox' : 'Manager', 'resumed', record.points, 'points from', record.games);
      } catch (e) {
        console.error(errors, (await page.locator('body').innerText()).slice(0, 800));
        throw e;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
