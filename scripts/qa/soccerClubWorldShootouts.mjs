// Run this script from the repo root. Pass --browser [--webkit] with a local build on PORT.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as engine from './src/lib/soccerCareerEngine';
    export * as cup from './src/lib/soccerClubWorldCup';
    export * as saves from './src/lib/soccerCareerSave';
    export {savedCupSteps, recordedClubWorldTotals} from './src/lib/soccerCareerCupPlayback';
    export {savedSeasonCompetitions} from './src/lib/soccerSeasonCompetitions';
    export {keyedRng} from './src/lib/keyedRng';
  ` }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
});
const { engine, cup, saves, savedCupSteps, recordedClubWorldTotals, savedSeasonCompetitions, keyedRng } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { FALLBACK_CLUBS: clubs } = engine;

function play(seed) {
  const random = Math.random, now = Date.now;
  let time = Date.UTC(2026, 7, 1);
  Date.now = () => time++;
  Math.random = keyedRng('verified club world cup fixture');
  try {
    const club = clubs.find(c => c.name === 'Chelsea');
    const attrs = { pace: 90, shooting: 90, passing: 90, dribbling: 90, defending: 90, physical: 90, reflexes: 90 };
    const s = engine.initCareer('Chelsea Cup Fixture ' + seed, 'England', 'ST', '2020-24', attrs, 90, 2020, clubs);
    Object.assign(s, { phase: 'playing', age: 24, overall: 90, contractYearsLeft: 4, currentClub: club.name,
      currentClubCountry: club.country, currentClubTier: club.tier, currentClubColor: club.color, currentLeague: club.league });
    s.seasons.push({ ...s.seasons[0], year: 2023, age: 24, club: club.name, clubCountry: club.country, clubTier: club.tier,
      type: 'playing', apps: 40, leagueApps: 32, rating: 7.8, goals: 24 });
    return engine.advanceProSeason(s, clubs, true);
  } finally { Math.random = random; Date.now = now; }
}

// Count attempts independently of the game's shootout validator.
function recount(match) {
  const { first, kicks } = match.shootout;
  assert.ok(first === 0 || first === 1);
  assert.match(kicks, /^[01]{6,60}$/);
  const taken = [0, 0], goals = [0, 0], scores = [];
  for (const [i, kick] of [...kicks].entries()) {
    const side = (first + i) % 2;
    taken[side]++;
    goals[side] += Number(kick);
    scores.push([...goals]);
    const ended = i < 10 ? goals.some((n, team) => n > goals[1 - team] + 5 - taken[1 - team])
      : taken[0] === taken[1] && goals[0] !== goals[1];
    assert.equal(ended, i === kicks.length - 1);
  }
  assert.equal(goals[0] > goals[1] ? match.home : match.away, match.winner);
  assert.equal(match.penalties, match.winner);
  assert.deepEqual(cup.clubWorldShootout(match), { first, kicks, home: goals[0], away: goals[1] });
  return scores;
}

function tournaments() {
  const entrants = Object.values(cup.CLUB_WORLD_CUP_2025_GROUPS).flat();
  const totals = { tournaments: 0, campaigns: 0, matches: 0, shootouts: 0, kicks: 0, homeFirst: 0, awayFirst: 0,
    early: 0, sudden: 0, finals: 0 };
  const random = Math.random;
  Math.random = () => { throw Error('Unexpected global draw'); };
  try {
    for (let i = 0; i < 64; i++) {
      totals.tournaments++;
      const seed = 'club shootouts ' + i;
      const tier = name => 1 + (i + entrants.indexOf(name)) % 4;
      const fixtures = new Map();
      const sheets = new Map();
      for (const [n, club] of entrants.entries()) {
        totals.campaigns++;
        const form = { overall: 90, lastGoals: 20, lastRating: 8, position: n % 2 ? 'ST' : 'GK', isCaptain: false, age: 25 };
        const args = [club, seed, tier, form, 0.82];
        const original = cup.clubWorldCup2025Campaign(...args);
        const current = cup.clubWorldCup2025Campaign(...args, true);
        const complete = cup.clubWorldCup2025Campaign(...args, 'events');
        for (const match of complete.matches) {
          const key = [match.stage, match.home, match.away].join('/');
          const shots = match.attempts.shots;
          if (sheets.has(key)) assert.deepEqual(shots, sheets.get(key));
          else sheets.set(key, shots);
          delete match.attempts;
        }
        assert.deepEqual(complete, current);
        const row = { year: 2024, club, clubWorldCup: current };
        assert.deepEqual(cup.readClubWorldCup(JSON.parse(JSON.stringify(row))), current);
        assert.equal(cup.wonClubWorldCup(row), current.champion === club && current.apps > 0);
        for (const match of current.matches) {
          assert.equal(!!match.shootout, !!match.penalties);
          const key = [match.stage, match.home, match.away].join('/');
          const prior = fixtures.get(key);
          if (prior) {
            assert.notEqual(prior.club, club);
            assert.deepEqual(prior.record, match.shootout);
            assert.equal(prior.visits++, 1);
          } else {
            fixtures.set(key, { club, record: match.shootout, visits: 1 });
            totals.matches++;
            if (match.shootout) {
              const count = recount(match).length;
              totals.shootouts++;
              totals.kicks += count;
              totals[match.shootout.first ? 'awayFirst' : 'homeFirst']++;
              if (count < 10) totals.early++;
              if (count > 10) totals.sudden++;
              if (match.stage === 'Final') totals.finals++;
            }
          }
          delete match.shootout;
        }
        assert.deepEqual(current, original);
      }
      assert.equal(sheets.size, 63);
      assert.equal(fixtures.size, 63);
      for (const fixture of fixtures.values()) assert.equal(fixture.visits, 2);
    }
  } finally { Math.random = random; }
  for (const n of Object.values(totals)) assert.ok(n > 0);
  console.log('Tournament comparisons', JSON.stringify(totals));
}

// Recount independently. The stored fixture uses bracket order but the
// score, saves, blocks and goal credits must all follow the career club.
function checkAttempts(career, row, comp, counts) {
  const campaign = row.clubWorldCup;
  const summary = { games: 0, shots: 0, onTarget: 0, saves: 0, goals: 0 };
  for (const [index, match] of campaign.matches.entries()) {
    const steps = savedCupSteps(career, row, comp, index);
    const away = campaign.club === match.away;
    const lines = { shots: [0, 0], onTarget: [0, 0], saves: [0, 0], blocks: [0, 0] };
    const goals = [0, 0];
    const credits = { goals: [], assists: [] };
    const attempts = match.attempts.shots;
    let cursor = 0;
    assert.equal(steps[0].label, 'Kickoff');
    let last = 0;
    for (const step of steps) {
      if (step.shootout) {
        assert.equal(step.attempts, undefined);
        continue;
      }
      if (step.label.includes('′')) {
        const [minute, side, result] = attempts[cursor++];
        assert.ok(minute > last && minute <= (match.extraTime ? 120 : 90));
        last = minute;
        const attacking = away ? 1 - side : side;
        const label = { goal: 'Goal', block: 'Shot blocked', save: 'Shot saved', wide: 'Shot wide' }[result];
        assert.equal(step.label, minute + '′ · ' + label);
        assert.ok(step.detail.startsWith(side === 0 ? match.home : match.away));
        lines.shots[attacking]++;
        if (result === 'goal') goals[attacking]++;
        if (result === 'save' || result === 'goal') lines.onTarget[attacking]++;
        if (result === 'save') lines.saves[1 - attacking]++;
        if (result === 'block') lines.blocks[1 - attacking]++;
        if (step.detail.includes('You scored')) credits.goals.push(minute);
        if (step.detail.includes('Your assist')) credits.assists.push(minute);
        if (step.detail.includes(' · ')) {
          assert.equal(attacking, 0);
          assert.equal(result, 'goal');
        }
        counts[result]++;
        if (minute > 90) counts.extraAttempts++;
      }
      if (step.label === '90 minutes') assert.deepEqual(goals, [match.homeGoals, match.awayGoals]);
      assert.deepEqual(step.score, goals);
      assert.deepEqual(step.attempts, lines);
    }
    assert.equal(cursor, attempts.length);
    assert.equal(credits.goals.length, match.player?.goals ?? 0);
    assert.equal(credits.assists.length, match.player?.assists ?? 0);
    counts.scored += credits.goals.length;
    counts.assisted += credits.assists.length;
    counts.games++;
    if (match.extraTime) counts.extraGames++;
    if (match.player === undefined) counts.didNotPlay++;
    const shown = comp.matches[index];
    assert.deepEqual(goals, [shown.goalsFor, shown.goalsAgainst]);
    summary.games++;
    summary.shots += lines.shots[0];
    summary.onTarget += lines.onTarget[0];
    summary.saves += lines.saves[0];
    summary.goals += goals[0];
  }
  assert.deepEqual(recordedClubWorldTotals(row), summary);
}

function careers() {
  const counts = { games: 0, extraGames: 0, extraAttempts: 0, goal: 0, save: 0, block: 0, wide: 0, scored: 0, assisted: 0, didNotPlay: 0 };
  const totals = { careers: 0, shootouts: 0, wins: 0, losses: 0, sudden: 0, kicks: 0 };
  for (let i = 0; i < 120; i++) {
    const original = play(i);
    assert.ok(saves.isSoccerCareerSave(original));
    const before = cup.readClubWorldCup(original.seasons.at(-1));
    assert.ok(before);
    const save = saves.serializeSoccerCareerSave(original, 1);
    const loaded = engine.repairCareer(saves.parseSoccerCareerSave(save));
    const row = loaded.seasons.at(-1);
    const campaign = cup.readClubWorldCup(row);
    assert.deepEqual(campaign, before);
    totals.careers++;
    const comp = savedSeasonCompetitions(loaded, row).find(c => c.id === 'club-world-cup');
    checkAttempts(loaded, row, comp, counts);
    const previous = structuredClone(row);
    for (const game of previous.clubWorldCup.matches) delete game.attempts;
    for (const [index, game] of campaign.matches.entries()) {
      if (!game.penalties) continue;
      const scores = recount(game);
      totals.shootouts++;
      totals[game.winner === campaign.club ? 'wins' : 'losses']++;
      if (scores.length > 10) totals.sudden++;
      totals.kicks += scores.length;
      const steps = savedCupSteps(loaded, previous, comp, index);
      const complete = savedCupSteps(loaded, row, comp, index);
      assert.deepEqual(complete.filter(s => s.shootout), steps.filter(s => s.shootout));
      assert.equal(steps.length, scores.length + 3);
      assert.deepEqual(steps[0].score, [game.homeGoals, game.awayGoals]);
      const matchScore = game.homeGoals + game.extraTime.homeGoals;
      assert.deepEqual(steps[1].score, [matchScore, matchScore]);
      for (const [n, pair] of scores.entries()) {
        const kick = steps[n + 2];
        const side = (game.shootout.first + n) % 2 ? game.away : game.home;
        assert.equal(kick.shootout, true);
        assert.equal(kick.label, 'Kick ' + (n + 1) + (game.shootout.kicks[n] === '1' ? ' · Scored' : ' · Missed'));
        assert.ok(kick.detail.startsWith(side + ' · '));
        assert.equal(kick.detail.includes('Sudden death'), n >= 10);
        assert.deepEqual(kick.score, game.home === campaign.club ? pair : [...pair].reverse());
      }
      assert.deepEqual(steps.at(-1).score, steps.at(-2).score);
      const result = [...scores.at(-1)].sort((a, b) => b - a).join('-');
      assert.ok(comp.matches[index].note.includes(game.winner + ' won ' + result + ' on penalties.'));
    }
    assert.deepEqual(campaign, before);
  }
  for (const n of Object.values(totals)) assert.ok(n > 0);
  console.log('Recovered careers', JSON.stringify(totals));
  for (const n of Object.values(counts)) assert.ok(n > 0);
  console.log('Attempt checks', JSON.stringify(counts));
}

async function checkBrowsers() {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const safari = process.argv.includes('--webkit');
  const browser = await (safari ? webkit : chromium).launch({ timeout: 150000,
    ...(safari && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {}) });
  const name = safari ? 'webkit' : 'chromium';
  async function verify(width, career, task) {
    const touch = width < 500;
    const context = await browser.newContext({ viewport: { width, height: width === 328 ? 554 : 840 }, hasTouch: touch,
      reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
        { name: 'soccerCareerSave', value: saves.serializeSoccerCareerSave(career, 1) },
      ] }] } });
    await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    const press = async node => {
      await node.waitFor();
      await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await node.tap(); else await node.press('Enter');
    };
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const resume = async () => {
      await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
      await press(page.getByRole('link', { name: 'Resume slot 1' }));
      await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
    };
    const raw = () => page.evaluate(() => localStorage.getItem('soccerCareerSave'));
    const read = async () => saves.parseSoccerCareerSave(await raw());
    const inspect = async (node, name) => {
      await node.waitFor();
      await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Page overflow');
      assert(await node.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && [...el.querySelectorAll('button')]
        .every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)), name + ' layout');
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '-' + width + '.png', animations: 'disabled' });
    };
    try {
      await resume();
      await task({ press, button, page, resume, raw, read, inspect });
      assert.deepEqual(errors, []);
    } catch (error) {
      console.error(width, errors, (await page.locator('body').innerText()).slice(-450));
      throw error;
    } finally { await context.close(); }
  }
  try {
    for (const [width, seed, legacy, selected] of [
      [320, 14], [1080, 17], [320, 58], [1080, 36], [320, 11, true],
      [328, 9, false, 1], [320, 9, false, 1], [1080, 14, false, 6], [320, 58, false, 4], [1080, 17, false, 3],
    ]) {
      const career = { ...play(seed), phase: 'playing', pendingBallonDor: null, pendingSummary: null,
        pendingNews: [], pendingEvents: [], pendingOffers: [] };
      const row = career.seasons.at(-1);
      const campaign = cup.readClubWorldCup(row);
      const originalFormat = selected === undefined;
      if (originalFormat) for (const match of campaign.matches) delete match.attempts;
      const index = selected ?? campaign.matches.findIndex(m => m.penalties);
      const game = campaign.matches[index];
      if (legacy) delete game.shootout;
      const competition = savedSeasonCompetitions(career, row).find(c => c.id === 'club-world-cup');
      const steps = savedCupSteps(career, row, competition, index);
      if (originalFormat) assert.equal(steps.length, (legacy ? 0 : game.shootout.kicks.length) + 3);
      else {
        assert.equal(steps[0].label, 'Kickoff');
        assert.equal(steps.length, game.attempts.count + (game.extraTime ? 5 : 3) + (game.penalties ? game.shootout.kicks.length + 1 : 0));
      }
      await verify(width, career, async ({ press, button, page, resume, raw, read, inspect }) => {
        const panel = page.getByRole('region', { name: 'Cup replay' });
        async function open() {
          await press(button(/Season replays/i));
          await press(page.locator('[data-replay-row]').first());
          await press(page.locator('[data-centre-competition="club-world-cup"]').first());
          const grid = page.getByRole('region', { name: 'Club cup stats' });
          await page.locator('[data-centre-cup-open="' + index + '"]').waitFor();
          if (originalFormat) assert.equal(await grid.count(), 0);
          else {
            const total = recordedClubWorldTotals(row);
            assert.equal(total.games, campaign.matches.length);
            assert.deepEqual(await grid.locator('dd').allTextContents(), [total.shots, total.onTarget, total.goals, total.saves].map(String));
          }
          await press(page.locator('[data-centre-cup-open="' + index + '"]'));
          await press(button('Replay cup tie'));
          await panel.getByText(originalFormat ? '90 minutes' : 'Kickoff', { exact: true }).waitFor();
        }
        await open();
        const before = await raw();
        async function check(i) {
          const step = steps[i];
          const status = panel.getByRole('status');
          await status.getByText(step.label, { exact: true }).waitFor();
          assert.equal(await status.locator('strong').textContent(), step.score.join('-'));
          assert.equal(await status.getByText('Penalties', { exact: true }).count(), Number(!!step.shootout));
          const cells = await status.locator('dd').allTextContents();
          assert.deepEqual(cells, step.attempts ? ['shots', 'onTarget', 'blocks', 'saves'].map(key => step.attempts[key].join('-')) : []);
          if (step.detail) assert.ok((await status.innerText()).includes(step.detail));
          if (i < steps.length - 1) assert.doesNotMatch(await status.innerText(), /won on penalties/);
        }
        await check(0);
        if (width === 328) {
          // Check the actual viewport before Playwright can scroll a control into view.
          const visible = async () => {
            const hidden = await panel.evaluate(el => [...el.querySelectorAll('h4, strong, button, dd')].filter(item => {
              const box = item.getBoundingClientRect();
              return !item.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
                || box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight;
            }).map(item => item.innerText));
            assert.deepEqual(hidden, []);
          };
          await visible();
          const goal = steps.findIndex(s => s.detail?.includes('You scored'));
          assert.ok(goal > 0);
          for (let n = 0; n < goal; n++) await button('Next moment').tap();
          await check(goal);
          await visible();
          await button('Skip to end').tap();
          await check(steps.length - 1);
          await visible();
          await button('Close cup replay').tap();
          await page.locator('[data-centre-competitions]').waitFor();
          await button('Replay cup tie').tap();
          await check(0);
          await visible();
          console.log(name, '328 x 554 score and controls visible at kickoff, goal, full-time and reopen');
        }
        for (let i = 1; i < steps.length; i++) {
          await press(button('Next moment'));
          await check(i);
          if (i === 12 || i === steps.length - 1 || /You scored|Your assist/.test(steps[i].detail ?? '')) {
            await inspect(panel, name + (originalFormat ? '-' : '-shots-') + seed + '-' + i);
          }
        }
        await press(button('Previous moment'));
        await check(steps.length - 2);
        await press(button('Skip to end'));
        await check(steps.length - 1);
        await press(button('Restart'));
        await check(0);
        if (!originalFormat) {
          await press(button('Next moment'));
          await check(1);
          await press(button('Play'));
          await press(button('Pause'));
          await press(button('Close cup replay'));
          await press(button('Replay cup tie'));
          await check(0);
          await press(button('Next moment'));
          await check(1);
        }
        assert.equal(await raw(), before);
        await resume();
        await open();
        await check(0);
        await press(button('Skip to end'));
        await check(steps.length - 1);
        assert.deepEqual(cup.readClubWorldCup((await read()).seasons.at(-1)), campaign);
        console.log(name, width, seed, game.home, game.away, steps.length, 'steps, back, skip, restart and reload passed');
      });
    }
  } finally { await browser.close(); }
}

if (process.argv.includes('--browser')) await checkBrowsers();
else { tournaments(); careers(); }
