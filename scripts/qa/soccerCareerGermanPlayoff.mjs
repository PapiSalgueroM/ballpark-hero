// The season seeds give a natural 16th-place finish. No table, result or opponent is injected.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({ stdin: {
  resolveDir: process.cwd(), contents: `
    export * as E from './src/lib/soccerCareerEngine';
    export * as saves from './src/lib/soccerCareerSave';
    export { playedLeagueView } from './src/lib/soccerCareerPlayedLeague';
  `,
}, platform: 'node', format: 'esm', write: false, bundle: true, logLevel: 'error' });
const history = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { E, saves } = history;
const clubs = E.FALLBACK_CLUBS;
const original = Math.random, clock = Date.now;
// Season, academy, season seed offset, name suffix, starting OVR, challenger, optional position.
const starts = [
  [2008, 'Dortmund', 0, 0, 81, 'Nurnberg'],
  [2009, 'Frankfurt', 1, 10, 81, 'Augsburg'],
  [2010, 'Frankfurt', 1, 183, 81, 'Bochum'],
  [2011, 'Hertha Berlin', 1, 1, 81, 'Fortuna Düsseldorf'],
  [2012, 'Frankfurt', 1, 1, 81, 'Kaiserslautern'],
  [2013, 'Werder Bremen', 1, 5, 81, 'Greuther Fürth'],
  [2014, 'Stuttgart', 0, 2, 67, 'Karlsruhe'],
  [2015, 'Hertha Berlin', 1, 0, 81, 'Nurnberg'],
  [2016, 'Leipzig', 1, 0, 81, 'Braunschweig'],
  [2017, 'Leverkusen', 1, 3, 81, 'Holstein Kiel'],
  [2018, 'Werder Bremen', 1, 3, 81, 'Union Berlin'],
  [2019, 'Hertha Berlin', 1, 4, 67, 'Heidenheim'],
  [2020, 'Werder Bremen', 1, 37, 67, 'Holstein Kiel'],
  [2021, 'Hertha Berlin', 1, 51, 81, 'Hamburg'],
  [2022, 'Hertha Berlin', 1, 0, 81, 'Hamburg'],
  [2023, 'Stuttgart', 0, 31, 81, 'Fortuna Düsseldorf'],
  [2024, 'Werder Bremen', 1, 29, 81, 'Elversberg'],
  [2025, 'Werder Bremen', 1, 66, 81, 'Paderborn'],
];
const positions = [
  [2020, 'Stuttgart', 0, 0, 81, 'Holstein Kiel', 'GK'],
  [2021, 'Hertha Berlin', 1, 11, 81, 'Hamburg', 'GK'],
  [2022, 'Werder Bremen', 1, 1, 81, 'Hamburg', 'GK'],
  [2023, 'Stuttgart', 0, 11, 81, 'Fortuna Düsseldorf', 'GK'],
  [2020, 'Stuttgart', 0, 0, 81, 'Holstein Kiel', 'CB'],
  [2021, 'Hertha Berlin', 1, 0, 81, 'Hamburg', 'CB'],
  [2022, 'Hertha Berlin', 1, 0, 81, 'Hamburg', 'CB'],
  [2023, 'Werder Bremen', 1, 0, 81, 'Fortuna Düsseldorf', 'CB'],
  [2020, 'Stuttgart', 0, 0, 81, 'Holstein Kiel', 'CM'],
  [2021, 'Hertha Berlin', 1, 4, 81, 'Hamburg', 'CM'],
  [2022, 'Hertha Berlin', 1, 1, 81, 'Hamburg', 'CM'],
  [2023, 'Stuttgart', 0, 0, 81, 'Fortuna Düsseldorf', 'CM'],
];
function seed(value) {
  Math.random = () => ((value = (Math.imul(1664525, value) + 1013904223) >>> 0) / 4294967296);
}
let reads = 0, maximum = 0;
function reload(state) {
  const raw = saves.serializeSoccerCareerSave(state, 1);
  maximum = Math.max(maximum, raw.length);
  const parsed = saves.parseSoccerCareerSave(raw);
  assert.ok(saves.isSoccerCareerSave(parsed));
  reads++;
  return parsed;
}
function opening([year, employer, offset, suffix, overall, opponent, role], calibrated = false) {
  const player = suffix ? 'Jo Fields ' + suffix : 'Jo Fields';
  const start = year - 2;
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: role ? 84 : 61 };
  const era = start < 2005 ? '2000-04' : start < 2010 ? '2005-09' : start < 2015 ? '2010-14' : start < 2020 ? '2015-19' : '2020-24';
  const youth = E.initCareer(player, 'Germany', role ?? 'ST', era,
    stats, overall, start, clubs, null, 88, null, null, employer);
  seed(12309);
  const offers = E.advanceYouthYear(youth, clubs);
  seed(12310);
  const offer = offers.pendingOffers.find(o => o.club.name === employer);
  assert.ok(offer, employer);
  const signed = E.acceptOffer(offers, offer);
  assert.equal(signed.seasons.at(-1).year + 1, year);
  const career = { ...signed, historicalLeagueFields: 1, historicalPremier: 1, historicalBundesliga: 1, europeanAccess: 2 };
  if (calibrated) career.germanMatchModel = 1;
  seed(1388345438 + offset);
  const [closed, view] = play(reload(E.advanceProSeason(career, clubs, true, false, false, true)));
  assert.equal(view.ownPlace, 16);
  assert.equal(view.survivalOffer?.opponent, opponent);
  assert.equal(view.germanPlayoff, undefined);
  assert.equal(view.rounds.flatMap(r => r.matches).length, 306);
  assert.equal(view.roundsPlayed, 34);
  return { closed, view };
}
function play(c) {
  for (let step = 0; step < 76; step++) {
    const v = E.readPendingPlayedLeague(c);
    assert.ok(v);
    if (v.state === 'finished') return [c, v];
    const action = v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
        : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' };
    c = reload(E.advanceCareerPlayedLeague(c, clubs, action));
  }
  assert.fail('League did not finish');
}

function act(s, action) {
  const step = { kind: 'german-playoff', action };
  const next = E.advanceCareerPlayedLeague(s, clubs, step);
  assert.notEqual(next === s, true, JSON.stringify(step));
  const saved = reload(next);
  assert.equal(E.advanceCareerPlayedLeague(saved, clubs, step), saved, 'duplicate decision');
  if (saved.pendingPlayedLeague) {
    assert.equal(E.advanceCareerPlayedLeague(saved, clubs, { kind: 'finish' }), saved);
    assert.equal(E.advanceCareerPlayedLeague(saved, clubs, action), saved, 'cannot send to domestic cup');
  }
  return saved;
}

function checkRecord(closed, view, final) {
  const row = final.seasons.at(-1);
  const saved = E.readCareerPlayedLeague(row);
  assert.ok(saved, 'completed league');
  const played = history.playedLeagueView(saved);
  const { tie, marks, totals } = played.survival;
  assert.equal(row.leagueApps, view.stats.apps);
  assert.equal(row.leagueFinish, 16);
  assert.deepEqual(played.table, view.table);
  assert.deepEqual(played.rounds, view.rounds);
  assert.equal(marks[0].minutes, 90);
  assert.equal(marks[1].minutes, tie.extraTime ? 120 : 90);
  assert.equal(marks[0].conceded, tie.leg1[1]);
  assert.equal(marks[1].conceded, tie.leg2[0]);
  assert.equal(tie.second, view.survivalOffer.opponent);
  assert.equal(totals.apps, 2);
  const budget = closed.pendingPlayedLeague.baseline;
  for (const [field, other] of [['apps', 'otherApps'], ['goals', 'otherGoals'], ['assists', 'otherAssists'], ['cleanSheets', 'otherSheets']]) {
    assert.equal(row[field], view.stats[field] + totals[field] + budget[other], field);
  }
  const [gf, ga] = [tie.leg1[0] + tie.leg2[1], tie.leg1[1] + tie.leg2[0]];
  assert.deepEqual(tie.aggregate, [gf, ga]);
  assert.ok(totals.goals + totals.assists <= gf);
  if (view.position === 'GK' || view.position === 'CB') {
    assert.equal(totals.cleanSheets, Number(tie.leg1[1] === 0) + Number(tie.leg2[0] === 0));
  }
  const away = gf === ga && tie.year < 2021 && tie.leg2[1] !== tie.leg1[1];
  assert.equal(tie.awayGoals, away);
  if (gf === ga && !away) assert.ok(tie.extraTime && tie.shootout);
  const safe = gf !== ga ? gf > ga : away ? tie.leg2[1] > tie.leg1[1] : tie.shootout[1] > tie.shootout[0];
  assert.equal(tie.winner, safe ? tie.first : tie.second);
  assert.equal(played.germanPlayoff.winner, tie.winner);
  return played.survival;
}

function playTie(closed, view, steps = [], aim = 'centre') {
  const { fixture } = view.survivalOffer;
  let s = act(closed, { kind: 'cup-start', fixture });
  let index = 0;
  for (let i = 0; i < 11; i++) {
    const { match, extraNeeded, duel } = E.survivalMatchView(s);
    const { fixture, stop } = match;
    const action = stop ? { kind: 'cup-call', id: stop.id, choice: steps[index++] ?? 'fast' }
      : extraNeeded ? { kind: 'cup-extra', fixture }
        : duel && !duel.result ? { kind: 'cup-kick', fixture, aim } : { kind: 'cup-confirm', fixture };
    s = act(s, action);
    if (s.pendingPlayedLeague) continue;
    return { ...checkRecord(closed, view, s), career: s };
  }
  assert.fail('Tie did not finish');
}

function audit() {
  const counters = { matches: 0, extraTime: 0, shootouts: 0, away: 0, cleanSheets: 0 };
  for (const row of [...starts, ...positions]) {
    const { closed, view } = opening(row);
    seed(613);
    const { tie, totals, career } = playTie(closed, view);
    counters.matches += totals.apps;
    counters.extraTime += Number(tie.extraTime);
    counters.shootouts += Number(!!tie.shootout);
    counters.away += Number(tie.awayGoals);
    counters.cleanSheets += totals.cleanSheets;
    seed(613);
    const skipped = reload(E.advanceCareerPlayedLeague(closed, clubs, { kind: 'finish' }));
    const original = skipped.seasons.at(-1);
    const after = career.seasons.at(-1);
    assert.equal(after.apps, original.apps + 2);
    assert.deepEqual(after.cupRun, original.cupRun);
    assert.deepEqual(after.clubCupRun, original.clubCupRun);
    const leagueAwards = c => c.awards.filter(a => ['Golden Boot', 'Golden Glove', 'Player of the Month'].includes(a.name));
    assert.deepEqual(leagueAwards(career), leagueAwards(skipped));
    const saved = E.readCareerPlayedLeague(original);
    assert.ok(saved);
    const control = history.playedLeagueView(saved);
    assert.equal(control.survival, undefined);
    assert.equal(control.survivalOffer, undefined);
    assert.deepEqual(control.germanPlayoff.leg1, tie.leg1);
    assert.deepEqual(control.germanPlayoff.leg2, tie.leg2);
    assert.equal(control.germanPlayoff.extraTime, tie.extraTime);
    assert.equal(control.germanPlayoff.awayGoals, tie.awayGoals);
    if (tie.shootout) {
      for (const aim of ['left', 'right']) assert.deepEqual(playTie(closed, view, [], aim).totals, totals);
    }
    if (tie.year === 2022 && view.position === 'ST') {
      assert.equal(tie.winner, 'Hamburg');
      const changed = playTie(closed, view, ['fast', 'support']);
      assert.equal(changed.totals.assists, totals.assists + 1);
      assert.deepEqual(changed.career.seasons.at(-1).cupRun, original.cupRun);
      assert.equal(changed.tie.winner, 'Hertha Berlin');
      assert.deepEqual(changed.tie.shootout, [2, 4]);
    }
    console.log(tie.year, view.position, tie.first, tie.second, tie.winner, tie.leg1, tie.leg2, tie.shootout);
  }
  assert.equal(starts.length, 18);
  assert.equal(positions.length, 12);
  console.log({ ...counters, reads, maximum });
}
// Separate starts for new careers. Never replace the existing 30 save comparisons.
function auditNewModel() {
  const examples = [
    [[2020, 'Werder Bremen', 1, 37, 67, 'Holstein Kiel'], [1, 2], [2, 3], 'Werder Bremen'],
    [[2021, 'Hertha Berlin', 12, 51, 81, 'Hamburg'], [2, 1], [3, 1], 'Hamburg'],
    [[2022, 'Hertha Berlin', 2, 0, 81, 'Hamburg'], [1, 1], [5, 2], 'Hamburg'],
    [[2023, 'Stuttgart', 0, 31, 81, 'Fortuna Düsseldorf'], [1, 1], [2, 3], 'Stuttgart'],
    [[2024, 'Werder Bremen', 1, 41, 81, 'Elversberg'], [2, 0], [1, 2], 'Werder Bremen'],
    [[2025, 'Werder Bremen', 1, 66, 81, 'Paderborn'], [5, 0], [0, 0], 'Werder Bremen'],
  ];
  for (const [start, first, second, winner] of examples) {
    const { closed, view } = opening(start, true);
    const league = closed.pendingPlayedLeague.ledger;
    assert.equal(league.germanModel, 'bundesliga-1');
    assert.ok(league.germanModelSeal);
    seed(613);
    const { tie, career } = playTie(closed, view);
    assert.deepEqual(tie.leg1, first);
    assert.deepEqual(tie.leg2, second);
    assert.equal(tie.winner, winner);
    assert.equal(tie.awayGoals, start[0] === 2020);
    assert.equal(tie.extraTime, start[0] === 2023);
    const row = career.seasons.at(-1);
    assert.equal(row.playedGermanModelSeal, league.germanModelSeal);
    assert.equal(E.readCareerPlayedLeague({ ...row, playedGermanModelSeal: undefined }), null);
    assert.equal(E.readCareerPlayedLeague({ ...row, playedGermanModelSeal: 'stale' }), null);
    seed(613);
    const skipped = reload(E.advanceCareerPlayedLeague(closed, clubs, { kind: 'finish' }));
    const fast = skipped.seasons.at(-1);
    const settled = history.playedLeagueView(E.readCareerPlayedLeague(fast));
    assert.equal(settled.survival, undefined);
    assert.deepEqual(settled.table, view.table);
    assert.deepEqual(settled.germanPlayoff.leg1, first);
    assert.deepEqual(settled.germanPlayoff.leg2, second);
    assert.equal(row.apps, fast.apps + 2);
    assert.deepEqual(row.cupRun, fast.cupRun);
    assert.deepEqual(row.clubCupRun, fast.clubCupRun);
    console.log(tie.year, tie.first, tie.second, winner, first, second, 'live and fast legs matched');
  }
  console.log('New model, 12 playoff legs, saves read', reads);
}
async function inspect() {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = 'soccerCareerSave';
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const [year, width] of [[2020, 320], [2022, 1366]]) {
      const { closed, view } = opening(starts.find(r => r[0] === year));
      const { tie, totals, marks, legs, shootout, keeper } = playTie(closed, view, year === 2022 ? ['fast', 'support'] : []);
      const expected = { tie, totals, marks, legs, shootout, keeper };
      Date.now = clock;
      Math.random = original;
      const touch = width === 320;
      const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: touch,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
          { name: key, value: saves.serializeSoccerCareerSave(closed, 1) },
        ] }] } });
      await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
        ? route.continue() : route.abort());
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(60000);
      const game = page.locator('[data-live-minute]');
      const button = name => page.getByRole('button', { name, exact: true });
      const raw = () => page.evaluate(k => localStorage.getItem(k), key);
      const read = async () => saves.parseSoccerCareerSave(await raw());
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (touch) await node.tap(); else await node.press('Enter');
      };
      const submit = async node => {
        const before = await raw();
        await press(node);
        await page.waitForFunction(([k, old]) => localStorage.getItem(k) !== old, [key, before]);
        return read();
      };
      const resume = async () => {
        await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
        await press(page.getByRole('link', { name: 'Resume slot 1' }));
        await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
      };
      const inspectWidth = async (node, label) => {
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.ok(await node.evaluate(el => el.scrollWidth <= el.clientWidth + 1
          && [...el.querySelectorAll('button')].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)));
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/survival-' + year + '-' + label + '.png' });
      };
      const speed = async () => {
        await press(button('Pause'));
        await press(button('Match speed 1×'));
        await press(button('Match speed 2×'));
        await press(button('Resume'));
      };
      const call = async (which, count, support = false) => {
        await game.locator('[data-live-duel]').waitFor();
        const choice = support ? game.locator('[data-live-call="support"]') : button('Let it play');
        const next = await submit(choice);
        assert.equal(next.pendingPlayedLeague.survivalLive[which].length, count);
        return next;
      };
      try {
        await resume();
        const offer = page.getByRole('region', { name: 'Relegation playoff' });
        await offer.waitFor();
        assert.ok((await offer.innerText()).includes(expected.tie.second));
        await inspectWidth(offer, 'offer');
        await press(button('Table'));
        await page.getByText(/Relegation playoff vs/).waitFor();
        assert.equal(await page.locator('[data-german-playoff]').count(), 0);
        await press(button('Matchday'));
        await submit(button('Play the first leg'));
        await speed();
        await call('home', 1);
        await press(button('Start second half'));
        await call('home', 2, year === 2022);
        const away = await submit(button('Start second leg'));
        assert.deepEqual(away.pendingPlayedLeague.survivalLive.away, []);
        await resume();
        await game.waitFor();
        assert.deepEqual((await read()).pendingPlayedLeague, away.pendingPlayedLeague);
        const info = game.locator('[data-live-playoff]');
        assert.ok((await info.innerText()).includes(expected.tie.leg1.join('-')));
        await speed();
        await game.locator('[data-live-duel]').waitFor();
        await inspectWidth(game, 'away');
        await call('away', 1);
        await press(button('Start second half'));
        await call('away', 2);
        if (year === 2022) {
          const extra = await submit(button('Play extra time'));
          const stop = E.survivalMatchView(extra).match.stop;
          assert.ok(stop.minute > 90);
          if (stop.minute > 105) await press(button('Start second half'));
          await call('away', 3);
          if (stop.minute <= 105) await press(button('Start second half'));
          const saved = await submit(button('Centre'));
          assert.equal(saved.pendingPlayedLeague.survivalLive.aim, 'centre');
          await resume();
          await game.locator('[data-final-shootout]').waitFor();
          assert.ok((await game.innerText()).includes('You win on penalties · 4-2'));
        }
        await button('Confirm result').waitFor();
        const result = await info.innerText();
        assert.ok(result.includes(year === 2022 ? 'You stay up on penalties.' : 'You stay up on away goals.'));
        assert.ok(result.includes('Aggregate · ' + expected.tie.second + ' 4-4 ' + view.club));
        await inspectWidth(game, 'result');
        const settled = await submit(button('Confirm result'));
        assert.deepEqual(checkRecord(closed, view, settled), expected);
        await page.reload({ waitUntil: 'domcontentloaded' });
        assert.deepEqual(checkRecord(closed, view, await read()), expected);
        assert.deepEqual(errors, []);
        console.log('Survival', year, width, result.replaceAll('\n', ' '));
      } catch (e) {
        console.log('Browser failure', year, width, errors, (await page.locator('body').innerText()).slice(0, 1400));
        throw e;
      } finally {
        await context.close();
        Date.now = () => 1791658800000;
      }
    }
  } finally { await browser.close(); }
}

try {
  Date.now = () => 1791658800000;
  if (process.argv.includes('--browser')) await inspect();
  else if (process.argv.includes('--calibrated')) auditNewModel();
  else audit();
} catch (e) {
  console.error(e.message.slice(0, 580), String(e.stack).split('\n').slice(0, 10).map(l =>
    l.length < 240 ? l : l.slice(0, 64) + ' ... ' + l.slice(-48)));
  process.exitCode = 1;
} finally {
  Math.random = original;
  Date.now = clock;
}
