// Run against the production build on PORT. Only the starting career is seeded.
// The site's own save handler must write the clock, calls and the league result.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { value: { engine: cm, saves } } = await bundleTransferBrief();
const clubs = cm.FALLBACK_CLUBS;
function seeded(seed, run) {
  const random = Math.random, now = Date.now;
  Date.now = () => Date.parse('2026-10-31T12:00:00Z');
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return run(); } finally { Date.now = now; Math.random = random; }
}

const modernGermany = process.argv.includes('--german-stats');
const germany = modernGermany || process.argv.includes('--bundesliga');
const modernSpain = process.argv.includes('--spanish-stats');
const france = process.argv.includes('--french-stats');
const italy = process.argv.includes('--italian-stats');
const english = process.argv.includes('--english-stats');
const forecastEnabled = modernSpain || modernGermany || france || italy;
const spain = modernSpain || process.argv.includes('--la-liga');
assert.ok(!spain || !germany);
assert.ok(!france || !(spain || germany));
assert.ok(!italy || !(france || spain || germany));
const history = italy || france || spain || germany || process.argv.includes('--historical');
const club = italy ? 'Juventus' : france ? 'PSG' : spain ? 'Real Madrid' : germany ? 'Bayern Munich' : 'Arsenal';
function opening() {
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = seeded(2311597295, () => cm.initCareer('Theo Brooks', italy ? 'Italy' : france ? 'France' : spain ? 'Spain' : germany ? 'Germany' : 'England', 'CM', forecastEnabled ? '2020s' : germany || spain ? '2015-19' : history ? '2010s' : '2020s', stats, 76, italy ? 2020 : forecastEnabled ? 2022 : history ? 2015 : 2026, clubs, null, 88, null, null, club, undefined, france));
  const offers = seeded(12309, () => cm.advanceYouthYear(youth, clubs));
  const signed = seeded(12310, () => cm.acceptOffer(offers, offers.pendingOffers.find(offer => offer.club.name === club)));
  if (italy) Object.assign(signed, { italianMatchModel: 1, historicalSerieA: 1, historicalCoppaThrough: 2025 });
  if (france) Object.assign(signed, {
    frenchMatchModel: 1, historicalLigue1: 1, frenchOpeningEntry: 1, frenchCalendar2024: 1,
    historicalCoupe2024: 1, frenchSurvival2024: 1,
  });
  if (modernGermany) Object.assign(signed, { germanMatchModel: 1, historicalBundesligaCalendar: 1,
    germanCalendar2024: 1, germanLeaguePhaseCalendar: 1, historicalPokalCalendar: 1, historicalPokalFrom: 2022,
    historicalPokalPlayer: 1, historicalPokalPlay: 1, historicalPokalKicks: 1, historicalPokalExtraTime: 1,
    germanOpeningEntry: 1, germanOpeningFrom: 2005 });
  if (modernSpain) Object.assign(signed, { spanishCalendarEdition: 2, spanishMatchStats: 1 });
  if (process.argv.includes('--clock')) {
    assert.ok(!history);
    signed.playedPremierClock = 'premier-clock-v2';
  }
  if (process.argv.includes('--english-stats')) {
    assert.ok(!history);
    signed.englishMatchStats = 1;
  }
  if (history) Object.assign(signed, { historicalLeagueFields: 1, historicalPremier: 1, ...((germany || spain) && { historicalBundesliga: 1 }), ...(spain && { historicalLaLiga: 1 }), europeanAccess: 2 });
  else Object.assign(signed, { playedLeagueBook: 'premier-league-match-book-v1', playedLeagueDepth: 'premier-league-squad-depth-v2',
    playedLeagueScoring: 'played-premier-league-scoring-2026-v2', playedPremierStrength: 'played-premier-club-strength-2026-v1' });
  let c = seeded(1388345438, () => cm.advanceProSeason(signed, clubs, true, false, false, true));
  for (let index = 0; index < 30; index++) {
    if (modernGermany) {
      const tie = cm.pokalMatchView(c);
      if (tie) {
        assert.equal(tie.step, 'ready');
        for (const step of ['sim', 'confirm']) c = cm.advanceCareerPlayedLeague(c, clubs, { kind: 'pokal', fixture: tie.fixture, step });
        assert.equal(cm.readPendingPlayedLeague(c).roundsPlayed, index);
      }
    }
    const fixture = cm.readPendingPlayedLeague(c)?.nextOwn?.id;
    assert.ok(fixture);
    const kicked = cm.advanceCareerPlayedLeague(c, clubs, { kind: 'kickoff', fixture });
    const match = cm.readPendingPlayedLeague(kicked)?.live;
    if (match?.appearance?.onAt === 1 && match.appearance.offAt === 91 && match.stop?.kind === 'duel') {
      const raw = saves.serializeSoccerCareerSave(c, 1);
      assert(saves.isSoccerCareerSave(saves.parseSoccerCareerSave(raw)));
      return { raw, fixture, index };
    }
    c = cm.advanceCareerPlayedLeague(c, clubs, { kind: 'round' });
  }
  throw Error('The midfielder never started');
}
const { raw, fixture, index } = opening();
console.log('Opening in round', index + 1, fixture);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch({ timeout: 150000,
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
});
try {
  for (const width of [320, 360, 1366]) {
    const touch = width < 400;
    const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: touch,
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
    const press = async el => {
      await el.waitFor();
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await el.tap(); else await el.press('Enter');
    };
    const read = async () => saves.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
    const clock = page.locator('[data-live-minute]');
    const duel = clock.locator('[data-live-duel]');
    const button = name => page.getByRole('button', { name, exact: true });
    const resume = async () => {
      await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
      await press(page.getByRole('link', { name: 'Resume slot 1' }));
      await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
    };
    const inspect = async name => {
      await clock.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert(await clock.evaluate(node => node.scrollWidth <= node.clientWidth + 1 &&
        [...node.querySelectorAll('button')].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)));
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/live-' + name + '-' + width + '.png', animations: 'disabled' });
    };
    const waitSaved = async (calls, count = index) => {
      // Large saves compress the entire career, including the active match.
      const deadline = Date.now() + 60000;
      do {
        const ledger = (await read()).pendingPlayedLeague?.ledger;
        if (ledger?.rounds.length === count && ledger.inPlay?.calls.length === calls) return;
        await new Promise(resolve => setTimeout(resolve, 150));
      } while (Date.now() < deadline);
      throw Error('The expected matchday or decision was not saved');
    };
    try {
      await resume();
      if (history) {
        const note = page.locator('[data-historical-league]');
        await note.waitFor();
        if (italy) assert.match(await note.innerText(), /Real 2022\/23 clubs, real fixtures/);
        else if (forecastEnabled) assert.match(await note.innerText(), /Real 2024\/25 clubs, real fixtures/);
        else assert.match(await note.innerText(), /Real 2017\/18 clubs/);
        const snapshot = cm.readPendingPlayedLeague(await read());
        assert.equal(snapshot.book, undefined);
        assert.equal(snapshot.table.length, germany || france ? 18 : 20);
        assert.ok(snapshot.table.some(row => row.club === (italy ? 'Monza' : france ? 'Le Havre' : modernGermany ? 'Holstein Kiel' : spain ? 'Leganés' : germany ? 'Hamburg' : 'Huddersfield Town')));
        await press(button('Table'));
        await press(page.getByText('How do ties work?', { exact: true }));
        if (italy) {
          await page.getByText(/A playoff decides it/).waitFor();
          assert.equal(snapshot.totalRounds, 38);
          assert.equal(snapshot.nextOwn.date, '2022-08-27');
          assert.equal(snapshot.table.some(row => row.juventusRuling), false);
        } else if (spain) {
          await page.getByText(/compare their meetings again/).waitFor();
          if (modernSpain) assert.match(await note.innerText(), /top five/);
          else assert.match(await note.innerText(), /top four reach the Champions League/);
          assert.equal(snapshot.totalRounds, 38);
        } else if (france) {
          await page.getByText(/head-to-head points, goal difference, goals and away goals/).waitFor();
          assert.match(await note.innerText(), /automatic relegation spots/);
          assert.equal(snapshot.totalRounds, 34);
          assert.equal(snapshot.nextOwn.date, '2024-08-16');
        } else if (germany) {
          await page.getByText(/aggregate scores in meetings/).waitFor();
          assert.match(await note.innerText(), /16th plays a two-leg playoff/);
          assert.equal(snapshot.totalRounds, 34);
        } else {
          await page.getByText(/skip head-to-head records/).waitFor();
          assert.equal(await page.getByText(/go down|qualify for the Champions League/).count(), 0);
        }
        await press(button('Matchday'));
      }
      const forecast = async (label, image, original) => {
        const panel = page.locator('[data-match-forecast]').filter({ hasText: label });
        const summary = panel.locator('summary');
        await press(summary);
        await panel.locator('dl').waitFor();
        assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
          el.querySelector('summary').offsetHeight >= 44));
        const numbers = (await panel.locator('dd').allTextContents()).map(x => parseInt(x, 10));
        assert.equal(numbers.reduce((a, b) => a + b, 0), 100);
        assert.ok(numbers[0] > numbers[2]);
        if (english) {
          assert.deepEqual(numbers, [77, 17, 6]);
          assert.match(await panel.innerText(), /Arsenal · Home/);
          assert.match(await panel.innerText(), /push harder after halftime/);
        } else if (italy) {
          assert.deepEqual(numbers, [47, 26, 27]);
          assert.match(await panel.innerText(), /Juventus · Home/);
        } else if (modernGermany) {
          assert.deepEqual(numbers, [63, 20, 17]);
          assert.match(await panel.innerText(), /Bayern Munich · Home/);
        } else if (france) {
          assert.deepEqual(numbers, [70, 19, 11]);
          assert.match(await panel.innerText(), /PSG · Away/);
        } else assert.match(await panel.innerText(), /Real Madrid · Away/);
        if (original) {
          assert.deepEqual(numbers, original);
          if (english) assert.match(await panel.innerText(), process.argv.includes('--clock') ? /You won · 4-1/ : /You won · 3-0/);
          else if (italy) assert.match(await panel.innerText(), /You drew · 2-2/);
          else if (modernGermany) assert.match(await panel.innerText(), /You drew · 3-3/);
          else if (france) assert.match(await panel.innerText(), /You won · 1-0/);
          else assert.match(await panel.innerText(), /You won · 3-0/);
        } else assert.doesNotMatch(await panel.innerText(), /You won|You drew|You lost|3-0|3-3/);
        await panel.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (process.env.SHOTS && image) await page.screenshot({ path: process.env.SHOTS + '/' + image + '-' + width + '.png' });
        await press(summary);
        return numbers;
      };
      const prematch = forecastEnabled || english ? await forecast('Match forecast', 'before') : null;
      await press(page.locator('[data-live-kickoff]'));
      await waitSaved(0);
      await press(button('Pause'));
      const at = await clock.getAttribute('data-live-minute');
      const counters = () => clock.locator('[data-league-attempts] strong, [data-league-control] strong').allTextContents();
      const paused = await counters();
      assert.equal(paused.length, 10);
      await press(button('Match speed 1×'));
      assert.equal(await clock.getAttribute('data-live-minute'), at);
      assert.deepEqual(await counters(), paused);
      await press(button('Match speed 2×'));
      await button('Match speed 4×').waitFor();
      assert.equal(await clock.getAttribute('data-live-minute'), at);
      await press(button('Resume'));
      await duel.waitFor();
      const held = await read();
      const live = cm.readPendingPlayedLeague(held).live;
      assert.equal(live.fixture, fixture);
      assert.equal(live.italianModel, italy ? 'serie-a-modern-v1' : undefined);
      if (italy) {
        assert.equal(live.stop.minute, 34);
        assert.equal(live.opponent, 'Roma');
        assert.deepEqual(await counters(), ['4', '2', '2', '0', '0', '1', '53%', '47%', '1', '2']);
      }
      assert.equal(live.spanishShots, modernSpain ? 'laliga-1' : undefined);
      assert.equal(live.frenchModel, france ? 'ligue1-18-v1' : undefined);
      if (france) {
        assert.equal(live.stop.minute, 22);
        assert.equal(live.opponent, 'Le Havre');
        assert.deepEqual(await counters(), ['5', '3', '1', '2', '2', '1', '45%', '55%', '0', '1']);
      }
      assert.equal(live.germanModel, modernGermany ? 'bundesliga-1' : undefined);
      if (modernGermany) {
        assert.equal(live.stop.minute, 28);
        assert.equal(live.opponent, 'Freiburg');
        assert.deepEqual(await counters(), ['4', '4', '1', '1', '0', '0', '55%', '45%', '2', '0']);
      }
      if (modernSpain) {
        assert.equal(live.stop.minute, 16);
        assert.equal(live.opponent, 'Mallorca');
        assert.deepEqual(await counters(), ['3', '2', '0', '1', '1', '0', '58%', '42%', '2', '1']);
      }
      assert.equal(held.pendingPlayedLeague.ledger.premierClock, process.argv.includes('--clock') ? 'premier-clock-v2' : undefined);
      assert.equal(held.playedPremierClock, held.pendingPlayedLeague.ledger.premierClock);
      assert.equal(live.englishShots, process.argv.includes('--english-stats') ? 'premier-1' : undefined);
      assert.equal(await clock.getAttribute('data-live-minute'), String(live.stop.minute));
      await inspect('decision');
      if (width === 360) {
        await page.evaluate(() => {
          const writer = Storage.prototype.setItem;
          window.restoreWrites = () => { Storage.prototype.setItem = writer; };
          Storage.prototype.setItem = function(k, v) {
            if (k === 'soccerCareerSave') throw new DOMException('Storage full', 'QuotaExceededError');
            writer.call(this, k, v);
          };
        });
      }
      await press(duel.locator('[data-live-call="support"]'));
      if (width === 360) {
        const retry = button('Retry save');
        await retry.waitFor();
        assert(await retry.evaluate(node => document.activeElement === node));
        assert.deepEqual(await read(), held);
        await page.evaluate(() => window.restoreWrites());
        await press(retry);
      }
      await waitSaved(1);
      await resume();
      await clock.waitFor();
      assert((await page.getByRole('region', { name: /live match$/ }).count()) === 1);
      assert.ok(Number(await clock.getAttribute('data-live-minute')) >= live.stop.minute);
      assert.equal((await read()).pendingPlayedLeague.ledger.rounds.length, index);
      await press(button('Start second half'));
      await press(button('Pause'));
      await press(button('Match speed 1×'));
      await press(button('Match speed 2×'));
      await button('Match speed 4×').waitFor();
      await press(button('Resume'));
      await duel.waitFor();
      await inspect('second');
      if (italy) {
        assert.equal(await clock.getAttribute('data-live-minute'), '69');
        assert.deepEqual(await counters(), ['6', '9', '2', '1', '0', '1', '53%', '47%', '3', '6']);
      }
      if (france) {
        assert.equal(await clock.getAttribute('data-live-minute'), '64');
        assert.deepEqual(await counters(), ['11', '8', '5', '4', '3', '5', '40%', '60%', '2', '5']);
      }
      if (modernGermany) {
        assert.equal(await clock.getAttribute('data-live-minute'), '59');
        assert.deepEqual(await counters(), ['7', '10', '2', '5', '2', '1', '61%', '39%', '3', '4']);
      }
      if (modernSpain) {
        assert.equal(await clock.getAttribute('data-live-minute'), '77');
        assert.deepEqual(await counters(), ['13', '10', '1', '5', '3', '1', '46%', '54%', '4', '5']);
      }
      await press(duel.locator('[data-live-call="commit"]'));
      await waitSaved(2);
      const score = cm.readPendingPlayedLeague(await read()).live;
      assert.equal(score.stop, null);
      assert.equal(score.spanishShots, live.spanishShots);
      assert.equal(score.germanModel, live.germanModel);
      assert.equal(score.frenchModel, live.frenchModel);
      assert.equal(score.italianModel, live.italianModel);
      await button('Confirm result').waitFor();
      assert.equal(await clock.getAttribute('data-live-minute'), '90');
      const rating = await clock.locator('[data-live-rating]').textContent();
      const goals = side => score.goals.filter(g => g.side === side).length;
      assert.equal(await clock.locator('[data-live-score]').textContent(), [goals('home'), goals('away')].join('–'));
      const attempts = root => root.locator('[data-league-attempts] strong').allTextContents().then(v => v.map(Number));
      const control = root => root.locator('[data-league-control] strong').allTextContents();
      const ball = await control(clock);
      assert.equal(ball.length, 4);
      assert.equal(parseInt(ball[0], 10) + parseInt(ball[1], 10), 100);
      for (const n of ball.slice(2)) assert.match(n, /^\d+$/);
      const stats = await attempts(clock);
      assert.equal(stats.length, 6);
      if (italy) {
        assert.deepEqual(stats, [10, 12, 3, 2, 0, 1]);
        assert.deepEqual(ball, ['54%', '46%', '4', '6']);
        assert.deepEqual([goals('home'), goals('away')], [2, 2]);
      }
      if (france) {
        assert.deepEqual(stats, [13, 11, 5, 4, 3, 5]);
        assert.deepEqual(ball, ['43%', '57%', '2', '7']);
        assert.deepEqual([goals('home'), goals('away')], [0, 1]);
      }
      if (modernGermany) {
        assert.deepEqual(stats, [14, 12, 6, 5, 2, 3]);
        assert.deepEqual(ball, ['60%', '40%', '4', '4']);
        assert.equal(score.goals.at(-1).minute, 83);
        assert.equal(score.goals.at(-1).credit, 'player');
      }
      if (modernSpain) {
        assert.deepEqual(stats, [13, 14, 1, 8, 5, 1]);
        assert.deepEqual(ball, ['44%', '56%', '4', '7']);
      }
      assert.equal(stats[2], goals('home') + stats[5]);
      assert.equal(stats[3], goals('away') + stats[4]);
      assert.ok(stats[0] >= stats[2] && stats[1] >= stats[3]);
      await inspect('full');
      await press(button('Confirm result'));
      await waitSaved(undefined, index + 1);
      const done = await read();
      assert(!done.pendingPlayedLeague.ledger.inPlay);
      assert.equal(done.pendingPlayedLeague.ledger.premierClock, held.playedPremierClock);
      assert.equal(done.pendingPlayedLeague.ledger.strengthSeal, held.pendingPlayedLeague.ledger.strengthSeal);
      const stored = done.pendingPlayedLeague.ledger.rounds.at(-1);
      assert.deepEqual(stored.goals, score.goals);
      assert.deepEqual(stored.liveCalls, ['support', 'commit']);
      await resume();
      const summary = page.locator('[data-matchday-rating] summary');
      await summary.waitFor();
      assert.ok((await summary.innerText()).includes(rating));
      await press(summary);
      assert.deepEqual(await attempts(page.locator('[data-matchday-rating]')), stats);
      assert.deepEqual(await control(page.locator('[data-matchday-rating]')), ball);
      assert.match(await page.locator('[data-matchday-rating]').innerText(), /Good read|Better option/);
      if (forecastEnabled || english) await forecast('Before kickoff', 'comparison', prematch);
      await press(button('Fixtures'));
      if (history) await press(page.getByText('Your match report', { exact: true }));
      else await press(page.locator('[data-played-book-open="' + fixture + '"]'));
      await summary.waitFor();
      assert.ok((await summary.innerText()).includes(rating));
      assert.deepEqual(await attempts(page.locator('[data-matchday-rating]')), stats);
      assert.deepEqual(await control(page.locator('[data-matchday-rating]')), ball);
      if (forecastEnabled || english) {
        await forecast('Before kickoff', null, prematch);
        console.log(engine.name(), width, 'Win, draw and loss forecast unchanged in both match reports', prematch);
      }
      if (history) {
        const book = page.locator('[data-league-meetings]');
        const before = await page.evaluate(() => localStorage.getItem('soccerCareerSave'));
        await press(book.locator('summary'));
        const team = book.getByLabel('League opponent');
        const upcoming = await team.inputValue();
        await team.selectOption({ label: italy ? 'Roma' : france ? 'Le Havre' : modernGermany ? 'Freiburg' : modernSpain ? 'Mallorca' : spain ? 'Atletico Madrid' : germany ? 'Werder Bremen' : 'West Ham' });
        const games = book.getByRole('list', { name: 'Past league results' });
        assert.equal(await games.getByRole('listitem').count(), 1);
        if (italy) {
          const meeting = await games.innerText();
          assert.match(meeting, /2022\/23.*Serie A.*Matchday 3/);
          assert.match(meeting, /Juventus 2-2 Roma/);
          assert.match(meeting, /Home · 90 min/);
          assert.match(await book.locator('[data-meeting-totals]').innerText(), /W 0 · D 1 · L 0/);
        } else if (modernGermany) {
          const meeting = await games.innerText();
          assert.match(meeting, /2024\/25.*Bundesliga.*Matchday 2/);
          assert.match(meeting, /Bayern Munich 3-3 Freiburg/);
          assert.match(meeting, /Home · 90 min/);
          assert.match(await book.locator('[data-meeting-totals]').innerText(), /W 0 · D 1 · L 0/);
        } else if (france) {
          const meeting = await games.innerText();
          assert.match(meeting, /2024\/25.*Ligue 1.*Matchday 1/);
          assert.match(meeting, /PSG 1-0 Le Havre/);
          assert.match(meeting, /Away · 90 min/);
          assert.match(await book.locator('[data-meeting-totals]').innerText(), /W 1 · D 0 · L 0/);
        } else if (modernSpain) {
          const meeting = await games.innerText();
          assert.match(meeting, /2024\/25.*La Liga.*Matchday 1/);
          assert.match(meeting, /Real Madrid 3-0 Mallorca/);
          assert.match(meeting, /Away · 90 min/);
          assert.match(await book.locator('[data-meeting-totals]').innerText(), /W 1 · D 0 · L 0/);
        } else {
          assert.match(await games.innerText(), spain ? /2017\/18.*La Liga.*Matchday 2/ : germany ? /2017\/18.*Bundesliga.*Matchday 1/ : /2017\/18.*Premier League.*Matchday 1/);
          assert.match(await games.innerText(), spain ? /Real Madrid 1-2 Atletico Madrid/ : germany ? /Bayern Munich 1-0 Werder Bremen/ : /Arsenal 2-1 West Ham/);
          assert.match(await games.innerText(), /Home · 90 min/);
          assert.match(await book.locator('[data-meeting-totals]').innerText(), spain ? /W 0 · D 0 · L 1/ : /W 1 · D 0 · L 0/);
        }
        assert.notEqual(await team.inputValue(), upcoming);
        await team.selectOption(upcoming);
        await book.getByText(/No saved meetings/).waitFor();
        assert.equal(await page.evaluate(() => localStorage.getItem('soccerCareerSave')), before);
        assert.ok(await book.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        console.log('League meetings', width, 'one settled result, empty upcoming and unchanged save');
      }
      assert.deepEqual((await read()).pendingPlayedLeague.ledger, done.pendingPlayedLeague.ledger);
      if (italy && width === 320) {
        // Keep using the career from this browser's match. Replay later
        // standings from saved games so the ruling cannot come from UI state.
        let state = done;
        const seen = [];
        for (let turn = 0; turn < 120 && seen.length < 3; turn++) {
          const view = cm.readPendingPlayedLeague(state);
          const row = view.table.find(t => t.club === club);
          const ruling = row.juventusRuling;
          if (ruling && !seen.includes(ruling.date)) {
            const [date, points, message] = [
              ['2023-01-20', 15, /Juventus lost 15 points/],
              ['2023-04-20', 0, /Juventus got 15 points back on appeal/],
              ['2023-05-22', 10, /Juventus lost 10 points/],
            ][seen.length];
            assert.deepEqual(ruling, { date, points });
            assert.equal(row.points, 3 * row.wins + row.draws - points);
            await page.evaluate(save => localStorage.setItem('soccerCareerSave', save), saves.serializeSoccerCareerSave(state, 1));
            await resume();
            await press(button('Table'));
            const notice = page.locator('p').filter({ hasText: message });
            await notice.waitFor();
            assert.equal(await notice.locator('time').getAttribute('datetime'), date);
            assert.ok(await notice.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
            const cell = page.locator('[data-played-league-table-club="Juventus"] td').last();
            assert.equal(await cell.textContent(), String(row.points));
            assert.deepEqual((await read()).pendingPlayedLeague.ledger, state.pendingPlayedLeague.ledger);
            seen.push(date);
            console.log(engine.name(), date, 'deduction', points, 'points displayed', row.points);
          }
          if (view.state === 'finished' || seen.length === 3) break;
          const cup = view.coppaMatch;
          const action = cup?.due ? { kind: 'coppa', action: { fixture: cup.day.fixture, kind: cup.review ? 'continue' : 'sim' } }
            : view.pending ? { kind: 'goal', id: view.pending.id, choice: 'fast' }
            : view.defensePending ? { kind: 'defense', id: view.defensePending.id, choice: 'fast' }
            : { kind: 'round' };
          const next = cm.advanceCareerPlayedLeague(state, clubs, action);
          assert.notEqual(state, next);
          state = next;
        }
        assert.equal(seen.length, 3);
      }
      assert.deepEqual(errors, []);
      console.log(width, 'saved twice, resumed,', goals('home'), goals('away'), 'rating', rating, 'matches both reports');
    } catch (error) {
      console.error(width, errors, (await page.locator('body').innerText()).slice(0, 1250));
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/live-error-' + width + '.png' });
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
