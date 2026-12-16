import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const bundle = process.env.MLB_DATE_ADVANCE_BUNDLE;
assert(/^index-[\w-]+\.js$/.test(bundle), 'Pin the exact built asset.');
const predecessor = process.argv.includes('--predecessor');
const regularRng = process.argv.includes('--regular-rng');
const octoberRng = process.argv.includes('--october-rng');
const draftHistory = process.argv.includes('--draft-history');
const winterRng = draftHistory || process.argv.includes('--winter-rng');
const key = 'mlb-front-office-save-v1';
const read = page => page.evaluate(key => localStorage.getItem(key), key);
const digest = raw => createHash('sha256').update(raw).digest('hex');
const play = page => page.getByText('Play', { exact: true }).click();
const picker = page => page.getByRole('combobox', { name: 'Advance through date' });
const selectDate = (page, round) => picker(page).selectOption(String(round));
const dateButton = page => page.getByRole('button', { name: 'Play through date', exact: true });

const harness = buildSync({ stdin: { resolveDir: process.cwd(), contents: `
  import { MLB_ROUNDS, mlbAiMoves, runMlbPlayoffs, setMlbOctoberRotation, simMlbRound } from './src/lib/mlbFrontOffice';
  import { keyedRng } from './src/lib/keyedRng';
  import { createFoRegularCalendar, foRegularRoundWindow } from './src/lib/foRegularCalendar';
  import { shortDate } from './src/lib/calDate';
  export { MLB_ROUNDS };
  export { MLB_TEAM_MAP } from './src/data/conquestDataMlb';
  export { mlbTradeWindow, openMlbDesk } from './src/lib/mlbGmDesk';
  export const labelFor = (calendar, round) => shortDate(foRegularRoundWindow(calendar, round).end) + ' · Round ' + round;
  export function tapeFor(league, team, pattern) {
    for (let trial = 0; trial < 48; trial++) {
      const snapshot = structuredClone(league), tape = [], next = keyedRng('MLB native date rolls ' + trial);
      const rng = () => { const draw = next(); tape.push(draw); return draw; };
      if (pattern.every(injury => {
        const result = simMlbRound(snapshot, team, rng, { recordGameOutcomes: true, recordInjuries: true });
        mlbAiMoves(snapshot, team, rng);
        snapshot.round += 1;
        return Boolean(result.injuryReport) === injury;
      })) return tape;
    }
    throw new Error('Could not find a deterministic injury witness.');
  }
  export function octoberFixture(opening) {
    delete opening.gm;
    const { league, myTeam } = opening;
    league.season = 2027;
    league.round = MLB_ROUNDS;
    league.regularCalendar = createFoRegularCalendar('mlb', league.season);
    league.roundRuns = { v: 1, season: league.season, team: myTeam, rounds: [] };
    for (const club of Object.values(league.teams)) {
      club.wins = club.abbr === myTeam ? 97 : club.abbr === 'NYY' ? 106 : 78;
      club.losses = 156 - club.wins;
    }
    const simulated = setMlbOctoberRotation(structuredClone(league), myTeam, 'elimination');
    const tape = [], regular = keyedRng('MLB October marked final regular round');
    const rng = () => { const draw = regular(); tape.push(draw); return draw; };
    simMlbRound(simulated, myTeam, rng, { recordGameOutcomes: true, recordInjuries: true });
    mlbAiMoves(simulated, myTeam, rng);
    for (let trial = 1; trial <= 128; trial++) {
      const worldId = trial.toString(16).padStart(32, '0');
      const expected = runMlbPlayoffs(structuredClone(simulated),
        keyedRng(JSON.stringify(['mlb-front-office', 'postseason', 1, worldId, league.season])), undefined, myTeam);
      const clubSeries = expected.series.filter(row => row.october);
      if (clubSeries.length === 4 && clubSeries.some(row => row.october.games.some(game => game.shortRest))) {
        return { raw: JSON.stringify({ ...opening, worldId }), tape, expected };
      }
    }
    throw new Error('Could not find a four-series October witness.');
  }
`, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', write: false, tsconfig: 'tsconfig.app.json' });
const { labelFor, tapeFor, octoberFixture, mlbTradeWindow, openMlbDesk, MLB_ROUNDS, MLB_TEAM_MAP } = await import(
  'data:text/javascript;base64,' + Buffer.from(harness.outputFiles[0].contents).toString('base64'));

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
async function visit(width, exercise, raw) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'dukb-guest-handle', value: 'StatsScout-42' },
      ...(raw ? [{ name: key, value: raw }] : []),
    ] }] } });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.addInitScript(({ key, regularRng }) => {
      if (regularRng) {
        const randomBytes = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = values => {
          if (!(values instanceof Uint32Array) || values.length !== 4) return randomBytes(values);
          values.set([0, 0, 0, 9]);
          return values;
        };
      }
      const set = Storage.prototype.setItem;
      window.dateAdvanceProbe = { hold: false, writes: [], draws: 0, ambient: Math.random };
      Storage.prototype.setItem = function (name, value) {
        if (this === localStorage && name === key) {
          window.dateAdvanceProbe.writes.push(value);
          if (window.dateAdvanceProbe.hold) return;
        }
        return set.call(this, name, value);
      };
    }, { key, regularRng });
    const page = await context.newPage();
    await page.goto(new URL('/mlb-front-office', base).href);
    assert.equal(await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src'), '/assets/' + bundle);
    return await exercise(page);
  } finally {
    await context.close();
  }
}

const setTape = (page, tape, fallback = .73) => page.evaluate(({ tape, fallback }) => {
  const probe = window.dateAdvanceProbe;
  probe.draws = 0;
  probe.randomCalls = [];
  Math.random = () => {
    const stack = new Error().stack?.split('\n') ?? [];
    const caller = stack[2] ?? '';
    // Supabase's lazy client names a browser storage probe with two ambient draws.
    if (/\/assets\/client-[\w-]+\.js/.test(caller)) return probe.ambient();
    if (!tape.length && probe.randomCalls.length < 4) probe.randomCalls.push(stack.slice(2, 6).join('\n'));
    return tape[probe.draws++] ?? fallback;
  };
}, { tape, fallback });
const expectNoAmbientDraws = async (page) => {
  assert.deepEqual(await page.evaluate(() => window.dateAdvanceProbe.randomCalls), []);
};
const waitRound = (page, round) => page.waitForFunction(({ key, round }) => JSON.parse(localStorage.getItem(key))?.league.round === round, { key, round });

async function verifyRegularRng(width, opening) {
  const start = JSON.parse(opening);
  assert.equal(start.league.regularRngVersion, 1, 'MLB_REGULAR_RNG_REQUIRED on a newly saved dated franchise.');
  assert.equal(start.worldId, '00000000000000000000000000000009');
  const ordinary = async (page, from) => {
    for (let round = from; round <= 3; round++) {
      await page.getByRole('button', { name: `Play Round ${round}`, exact: true }).click();
      await waitRound(page, round + 1);
    }
  };
  const { checkpoint, accepted } = await visit(width, async page => {
    await play(page);
    await setTape(page, [], .15);
    await page.getByRole('button', { name: 'Play Round 1', exact: true }).click();
    await waitRound(page, 2);
    const checkpoint = await read(page);
    await ordinary(page, 2);
    assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), 0);
    return { checkpoint, accepted: await read(page) };
  }, opening);
  const scored = JSON.parse(accepted);
  assert.equal(scored.league.roundRuns.rounds.flatMap(row => row.games).length, 18);
  assert.deepEqual(scored.roundHistory.rounds[0], JSON.parse(checkpoint).roundHistory.rounds[0]);
  assert.match(scored.roundHistory.rounds[0].reports[0], /Protected rotation/);

  await visit(width, async page => {
    await play(page);
    await setTape(page, [], .77);
    await ordinary(page, 2);
    assert.equal(digest(await read(page)), digest(accepted));
    assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), 0);
  }, checkpoint);

  await visit(width, async page => {
    await play(page);
    await selectDate(page, 3);
    await setTape(page, [], .94);
    await page.evaluate(() => { window.dateAdvanceProbe.hold = true; window.dateAdvanceProbe.writes = []; });
    await dateButton(page).click();
    await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
    assert.equal(digest(await read(page)), digest(opening));
    assert.deepEqual((await page.evaluate(() => window.dateAdvanceProbe.writes)).map(digest), [digest(accepted)]);
    await page.evaluate(() => { window.dateAdvanceProbe.hold = false; });
    await page.getByRole('button', { name: 'Retry save', exact: true }).click();
    await waitRound(page, 4);
    assert.equal(digest(await read(page)), digest(accepted));
    assert.deepEqual((await page.evaluate(() => window.dateAdvanceProbe.writes)).map(digest), [digest(accepted), digest(accepted)]);
    assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), 0);
  }, opening);
  console.log(`${width}px: 18 regular scores and a protected rotation matched across saved checkpoints, ambient streams and an exact dated retry ${digest(accepted)}.`);
}

async function verifyOctoberRng(width, created) {
  const fresh = JSON.parse(created);
  assert.equal(fresh.league.postseasonRngVersion, 1, 'MLB_OCTOBER_RNG_REQUIRED on a newly saved franchise.');
  const { raw, tape, expected } = octoberFixture(fresh);
  const final = page => page.getByRole('button', { name: 'Final stretch + October', exact: true });
  const scorebooks = page => page.getByRole('region', { name: 'October game scores' });
  const settled = await visit(width, async page => {
    await play(page);
    await page.getByRole('combobox', { name: 'October rotation' }).selectOption('elimination');
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.league.octoberRotation?.mode === 'elimination', key);
    const opening = await read(page);
    await setTape(page, tape, .03);
    await final(page).click();
    await scorebooks(page).waitFor();
    const accepted = await read(page);
    assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), tape.length);
    const { postseason } = JSON.parse(accepted);
    assert.deepEqual({ series: postseason.series, champion: postseason.champion }, expected);
    return { opening, accepted };
  }, raw);

  await visit(width, async page => {
    await play(page);
    await setTape(page, tape, .97);
    await page.evaluate(() => { window.dateAdvanceProbe.hold = true; window.dateAdvanceProbe.writes = []; });
    await final(page).click();
    await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
    assert.equal(await scorebooks(page).count(), 0);
    assert.equal(digest(await read(page)), digest(settled.opening));
    assert.deepEqual((await page.evaluate(() => window.dateAdvanceProbe.writes)).map(digest), [digest(settled.accepted)]);
    await page.evaluate(() => { window.dateAdvanceProbe.hold = false; });
    await page.getByRole('button', { name: 'Retry save', exact: true }).click();
    await scorebooks(page).waitFor();
    assert.equal(digest(await read(page)), digest(settled.accepted));
    assert.deepEqual((await page.evaluate(() => window.dateAdvanceProbe.writes)).map(digest), [digest(settled.accepted), digest(settled.accepted)]);
    assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), tape.length);
    await page.reload();
    const scores = scorebooks(page);
    await scores.waitFor();
    const summaries = scores.locator('summary');
    assert.equal(await summaries.count(), 11);
    const name = team => {
      const club = MLB_TEAM_MAP.get(team);
      return `${club.city} ${club.name}`;
    };
    for (const [index, row] of expected.series.entries()) {
      await summaries.nth(index).click();
      assert.deepEqual(await scores.locator('details').nth(index).getByRole('listitem').allTextContents(),
        row.runScores.games.map(([game, home, away, hs, as]) => `Game ${game + 1}${name(home)} ${hs} · ${name(away)} ${as}`));
    }
    const pitchers = page.getByRole('region', { name: 'October starters' }).locator('summary');
    assert.equal(await pitchers.count(), 4);
    for (let series = 0; series < 4; series++) await pitchers.nth(series).click();
    assert(await page.getByRole('region', { name: 'October starters' }).getByText(/Short rest/).first().isVisible());
    assert.equal(digest(await read(page)), digest(settled.accepted));
  }, settled.opening);
  console.log(`${width}px: 11 October scorebooks and four managed pitching series matched separate documents and exact retry ${digest(settled.accepted)}.`);
}

async function verifyWinterRng(width, created) {
  const fresh = JSON.parse(created);
  assert.equal(fresh.league.winterRngVersion, 1, 'MLB_WINTER_RNG_REQUIRED on a newly saved franchise.');
  const { raw, tape } = octoberFixture(fresh);
  const beforeOctober = JSON.parse(raw);
  const yankees = beforeOctober.league.teams.NYY;
  const starters = yankees.players.filter(player => player.pos === 'SP').slice(0, 2);
  yankees.players = yankees.players.filter(player => player.pos !== 'SP' || starters.includes(player));
  const recap = await visit(width, async page => {
    await play(page);
    await setTape(page, tape, .62);
    await page.getByRole('button', { name: 'Final stretch + October', exact: true }).click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.postseason?.series.length === 11, key);
    const accepted = await read(page);
    assert.equal(JSON.parse(accepted).phase, 'recap');
    return accepted;
  }, JSON.stringify(beforeOctober));

  const draft = page => page.getByRole('button', { name: 'Go to the draft', exact: true });
  const pick = (page, prospect) => page.getByRole('button').filter({ has: page.getByText(prospect.name, { exact: true }) });
  const ids = league => [...Object.values(league.teams).flatMap(club => club.players), ...league.freeAgents].map(player => player.id);
  const witness = await visit(width, async page => {
    // Wait for the lazy board and its legacy entity ID epoch before counting command draws.
    await draft(page).waitFor();
    await setTape(page, [], .17);
    await draft(page).click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'draft', key);
    const opened = await read(page);
    const { draftClass, worldId } = JSON.parse(opened);
    const scope = `mlb-winter-v1-${worldId}-2028`;
    assert.equal(draftClass.length, 24);
    assert(draftClass.every(prospect => prospect.id.startsWith(`${scope}-class-opening-`)));
    const first = draftClass[0];
    await pick(page, first).click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.picksLeft === 1, key);
    const checkpoint = await read(page);
    const beforeIds = new Set(ids(JSON.parse(opened).league));
    assert.equal(ids(JSON.parse(checkpoint).league).filter(id => !beforeIds.has(id)).length, 6);
    if (draftHistory) {
      const accepted = JSON.parse(checkpoint).league;
      const firstEdition = accepted.draftArchive?.[0];
      assert(firstEdition, 'MLB_DRAFT_HISTORY_REQUIRED after an accepted first draft pick.');
      assert.equal(firstEdition.draftYear, 2028);
      assert.equal(firstEdition.signings.length, 6);
      const newPlayers = Object.values(accepted.teams).flatMap(club => club.players
        .filter(player => !beforeIds.has(player.id)).map(player => [club.abbr, player.id, player.name, player.pos]));
      assert.deepEqual(firstEdition.signings.map(pick => [pick.team, pick.playerId, pick.name, pick.position]).sort(), newPlayers.sort());
    }
    const second = JSON.parse(checkpoint).draftClass[0];
    await pick(page, second).click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.league.season === 2028, key);
    const winter = await read(page);
    const rolled = JSON.parse(winter).league;
    const settled = ids(rolled);
    assert.equal(new Set(settled).size, settled.length);
    assert(settled.some(id => id.startsWith(`${scope}-reserve-`)));
    for (const prospect of [first, second]) assert.equal(settled.filter(id => id === `mlb-rookie-${prospect.id}`).length, 1);
    const october = JSON.parse(recap).postseason;
    assert.deepEqual(rolled.roundArchive[0].postseason, { champion: october.champion, series: october.series });
    await expectNoAmbientDraws(page);
    return { opened, first, checkpoint, second, winter };
  }, recap);

  async function retry(page, action, previous, prepared) {
    await page.evaluate(() => { window.dateAdvanceProbe.hold = true; window.dateAdvanceProbe.writes = []; });
    await action();
    await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
    assert.equal(digest(await read(page)), digest(previous));
    assert.deepEqual((await page.evaluate(() => window.dateAdvanceProbe.writes)).map(digest), [digest(prepared)]);
    await page.evaluate(() => { window.dateAdvanceProbe.hold = false; });
    await page.getByRole('button', { name: 'Retry save', exact: true }).click();
    await page.waitForFunction(({ key, prepared }) => localStorage.getItem(key) === prepared, { key, prepared });
    assert.deepEqual((await page.evaluate(() => window.dateAdvanceProbe.writes)).map(digest), [digest(prepared), digest(prepared)]);
  }

  await visit(width, async page => {
    await draft(page).waitFor();
    await setTape(page, [], .82);
    await retry(page, () => draft(page).click(), recap, witness.opened);
    await retry(page, () => pick(page, witness.first).click(), witness.opened, witness.checkpoint);
    await expectNoAmbientDraws(page);
  }, recap);
  await visit(width, async page => {
    await pick(page, witness.second).waitFor();
    await setTape(page, [], .94);
    await retry(page, () => pick(page, witness.second).click(), witness.checkpoint, witness.winter);
    await expectNoAmbientDraws(page);
    await page.reload();
    await page.getByText('Play', { exact: true }).waitFor();
    assert.equal(digest(await read(page)), digest(witness.winter));
    if (draftHistory) {
      const [edition] = JSON.parse(witness.winter).league.draftArchive;
      assert.equal(edition.signings.length, 12);
      assert.deepEqual(edition.signings.slice(0, 6), JSON.parse(witness.checkpoint).league.draftArchive[0].signings);
      await page.getByRole('button', { name: /Standings/ }).click();
      const history = page.getByRole('region', { name: 'Draft history', exact: true });
      await history.getByText('Partial record. 12 recorded signings.', { exact: true }).waitFor();
      const labels = await history.getByRole('listitem').allTextContents();
      assert.equal(labels.length, 12);
      assert(labels[0].includes(witness.first.name) && labels[0].includes('Boston Red Sox · Round 1 right'));
      assert(labels[6].includes(witness.second.name) && labels[6].includes('Boston Red Sox · Round 2 right'));
      assert(labels.every(label => !/#\d/.test(label)));
      console.log(`${width}px: MLB partial draft history retained all 12 accepted signings in Standings.`);
    }
  }, witness.checkpoint);
  console.log(`${width}px: MLB winter class, accepted draft checkpoint, stable reserve IDs and archived October matched exact retries ${digest(witness.winter)}.`);
}

try {
  for (const width of [390, 1280]) {
    const created = await visit(width, async page => {
      await page.getByRole('button', { name: /Boston Red Sox/ }).click();
      await waitRound(page, 1);
      if (octoberRng || winterRng) return read(page);
      await play(page);
      await page.getByRole('combobox', { name: 'Pitching plan for Round 1' }).selectOption('protect');
      await page.waitForFunction(key => !!JSON.parse(localStorage.getItem(key))?.league.rotationPlan, key);
      return read(page);
    });
    if (winterRng) {
      await verifyWinterRng(width, created);
      continue;
    }
    if (octoberRng) {
      await verifyOctoberRng(width, created);
      continue;
    }
    if (regularRng) {
      await verifyRegularRng(width, created);
      continue;
    }
    const start = JSON.parse(created);
    // This mode verifies the earlier ambient date advance from an existing P-shaped save.
    delete start.league.regularRngVersion;
    delete start.league.postseasonRngVersion;
    delete start.league.winterRngVersion;
    const opening = JSON.stringify(start);
    const tape = tapeFor(start.league, start.myTeam, [false, false, false]);
    const ordinary = await visit(width, async page => {
      await play(page);
      await setTape(page, tape);
      for (const round of predecessor ? [1] : [1, 2, 3]) {
        await page.getByRole('button', { name: `Play Round ${round}`, exact: true }).click();
        await waitRound(page, round + 1);
      }
      if (!predecessor) assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), tape.length);
      return read(page);
    }, opening);
    assert.equal(JSON.parse(ordinary).league.roundRuns.rounds.flatMap(row => row.games).length, predecessor ? 6 : 18);

    await visit(width, async page => {
      await play(page);
      await page.getByRole('button', { name: 'Play Round 1', exact: true }).waitFor();
      assert.equal(await picker(page).count(), 1, 'MLB_DATE_ADVANCE_REQUIRED on a franchise with a saved calendar.');
      assert.equal(await picker(page).getByRole('option', { name: labelFor(start.league.regularCalendar, 3) }).count(), 1);
      await selectDate(page, 3);
      await setTape(page, tape);
      await page.evaluate(() => { window.dateAdvanceProbe.hold = true; window.dateAdvanceProbe.writes = []; });
      await dateButton(page).click();
      await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
      assert.equal(await read(page), opening);
      assert.deepEqual((await page.evaluate(() => window.dateAdvanceProbe.writes)).map(digest), [digest(ordinary)]);
      assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), tape.length);
      await page.evaluate(() => { window.dateAdvanceProbe.hold = false; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).click();
      await waitRound(page, 4);
      assert.equal(digest(await read(page)), digest(ordinary));
      assert.deepEqual((await page.evaluate(() => window.dateAdvanceProbe.writes)).map(digest), [digest(ordinary), digest(ordinary)]);
      assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), tape.length);
      await page.reload();
      await play(page);
      await page.getByRole('button', { name: 'Play Round 4', exact: true }).waitFor();
      assert.equal(digest(await read(page)), digest(ordinary));
    }, opening);

    await visit(width, async page => {
      await play(page);
      await selectDate(page, 4);
      await setTape(page, tapeFor(start.league, start.myTeam, [false, true]));
      await dateButton(page).click();
      await waitRound(page, 3);
      await page.getByText('Stopped after Round 2 for an injury.', { exact: true }).waitFor();
      assert(JSON.parse(await read(page)).lastRound.injuryReport.entries.length > 0);
    }, opening);

    const deadline = mlbTradeWindow(start.league).deadlineAfter;
    const closing = { ...start, league: { ...start.league, round: deadline - 1 } };
    closing.gm = openMlbDesk(closing.league, closing.myTeam);
    await visit(width, async page => {
      await play(page);
      assert.deepEqual(await picker(page).getByRole('option').evaluateAll(items => items.map(option => option.value)), ['', String(deadline)]);
    }, JSON.stringify(closing));
    await visit(width, async page => {
      await play(page);
      await page.getByRole('button', { name: 'Final stretch + October', exact: true }).waitFor();
      assert.equal(await picker(page).count(), 0);
    }, JSON.stringify({ ...start, league: { ...start.league, round: MLB_ROUNDS } }));
    delete start.league.regularCalendar;
    await visit(width, async page => {
      await play(page);
      const firstRound = page.getByRole('button', { name: 'Play Round 1', exact: true });
      await firstRound.waitFor();
      assert.equal(await picker(page).count(), 0);
      await firstRound.click();
      await waitRound(page, 2);
      assert.equal(JSON.parse(await read(page)).league.regularCalendar, undefined);
    }, JSON.stringify(start));
    console.log(`${width}px: 18 regular scores, ${tape.length} identical draws, exact date retry and injury, deadline, October and legacy boundaries ${digest(ordinary)}.`);
  }
} finally {
  await browser.close();
}
