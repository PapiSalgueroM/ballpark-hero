import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const bundle = process.env.NHL_DATE_ADVANCE_BUNDLE;
const predecessor = process.argv.includes('--predecessor');
const fixtureOnly = process.argv.includes('--fixture-only');
const useSeeded = process.argv.includes('--seeded-rounds');
const usePlayoffs = process.argv.includes('--seeded-playoffs');
const useDraftHistory = process.argv.includes('--draft-history');
const useWinter = useDraftHistory || process.argv.includes('--seeded-winter');
assert([useSeeded, usePlayoffs, useWinter].filter(Boolean).length <= 1, 'Choose one random stream witness.');
assert(fixtureOnly || /^index-[\w-]+\.js$/.test(bundle), 'Pin the exact built asset.');
const key = 'nhl-front-office-save-v1';
const read = page => page.evaluate(key => localStorage.getItem(key), key);
const digest = raw => createHash('sha256').update(raw).digest('hex');
const play = page => page.getByText('Play', { exact: true }).click();
const picker = page => page.getByRole('combobox', { name: 'Advance through date' });
const selectDate = (page, round) => picker(page).selectOption(String(round));
const dateButton = page => page.getByRole('button', { name: 'Play through date', exact: true });

const harness = buildSync({ stdin: { resolveDir: process.cwd(), contents: `
  import { nhlAiMoves, simNhlRound, NHL_FO_ROUNDS } from './src/lib/nhlFrontOffice';
  import { nhlDeskAfterRound, nhlDeskRoundOptions, nhlStaffOf } from './src/lib/nhlGmDesk';
  import { keyedRng } from './src/lib/keyedRng';
  import { foRegularRoundWindow } from './src/lib/foRegularCalendar';
  import { shortDate } from './src/lib/calDate';
  ${fixtureOnly ? `
    import { NHL_OPENING_RATINGS } from './src/data/nhlOpeningRatings';
    import { initNhlLeague, setNhlGoalieTrial } from './src/lib/nhlFrontOffice';
    import { openNhlDesk } from './src/lib/nhlGmDesk';
    import { createFoRegularCalendar } from './src/lib/foRegularCalendar';
    export function fixture() {
      const team = 'MTL';
      const league = initNhlLeague(keyedRng('NHL date witness opening'), NHL_OPENING_RATINGS);
      league.inSeasonRatings = true;
      league.regularCalendar = createFoRegularCalendar('nhl', league.season);
      const prospect = league.teams[team].players.find(player => player.name === 'Jacob Fowler');
      const booked = setNhlGoalieTrial(league, team, prospect.id);
      if (booked.goalieTrial?.goalieId !== prospect.id) throw new Error('Expected a valid two-round goalie trial.');
      return { league: booked, team, desk: openNhlDesk(booked, team) };
    }
  ` : ''}
  export { NHL_FO_ROUNDS } from './src/lib/nhlFrontOffice';
  export { nhlTradeWindow } from './src/lib/nhlGmDesk';
  export function labelFor(calendar, round) {
    const date = foRegularRoundWindow(calendar, round).end;
    return shortDate(date) + ' ' + date.y + ' · Round ' + round;
  }
  export function tapeFor(league, team, desk, pattern) {
    for (let trial = 0; trial < 64; trial++) {
      const snapshot = structuredClone(league), tape = [], next = keyedRng('NHL native date draws ' + trial);
      const rng = () => { const draw = next(); tape.push(draw); return draw; };
      let gm = desk;
      if (pattern.every(injury => {
        const result = simNhlRound(snapshot, team, rng, {
          ...(gm ? nhlDeskRoundOptions(gm, snapshot, team) : undefined), recordGameOutcomes: true, recordInjuries: true,
        });
        nhlAiMoves(snapshot, team, rng);
        if (gm) gm = nhlDeskAfterRound(gm, snapshot, team).desk;
        snapshot.round += 1;
        return Boolean(result.injuryReport) === injury;
      })) return tape;
    }
    throw new Error('The native witness needs the requested injury boundaries.');
  }
  export function worldFor(league, team, desk) {
    for (let trial = 0; trial < 64; trial++) {
      const world = trial.toString(16).padStart(32, 'e');
      const snapshot = structuredClone(league);
      let gm = desk;
      const clear = Array.from({ length: 3 }, () => {
        const rng = keyedRng(JSON.stringify(['nhl-front-office', 'regular-round', 1, world, snapshot.season, snapshot.round]));
        const report = simNhlRound(snapshot, team, rng, {
          ...nhlDeskRoundOptions(gm, snapshot, team), recordGameOutcomes: true, recordInjuries: true,
        });
        nhlAiMoves(snapshot, team, rng);
        gm = nhlDeskAfterRound(gm, snapshot, team).desk;
        snapshot.round += 1;
        return !report.injuryReport && !nhlStaffOf(gm, snapshot, team).block.poach;
      });
      if (clear.every(Boolean) && snapshot.goalieTrial?.result?.kind === 'developed') return world;
    }
    throw new Error('The native witness needs three settled, uninterrupted goalie rounds.');
  }
  ${usePlayoffs ? `
    import { runNhlFoPlayoffs, setNhlGoalieTrial as bookTrial } from './src/lib/nhlFrontOffice';
    import { nhlDeskEdges } from './src/lib/nhlGmDesk';
    function regularRound(source, team, desk, rng) {
      const league = structuredClone(source);
      const report = simNhlRound(league, team, rng, {
        ...nhlDeskRoundOptions(desk, league, team), recordGameOutcomes: true, recordInjuries: true,
      });
      nhlAiMoves(league, team, rng);
      return { league, report, desk: nhlDeskAfterRound(desk, league, team).desk };
    }
    export function playoffOpening(start) {
      const goalie = start.league.goalieTrial?.goalieId;
      const league = { ...start.league, goalieTrial: undefined, round: NHL_FO_ROUNDS - 1 };
      const booked = bookTrial(league, start.myTeam, goalie);
      if (booked.goalieTrial?.goalieId !== goalie) throw new Error('The goalie trial must be bookable for the last two rounds.');
      const worlds = [start.worldId, ...Array.from({ length: 64 }, (_, i) => i.toString(16).padStart(32, 'f'))];
      for (const worldId of worlds) {
        const rng = keyedRng(JSON.stringify(['nhl-front-office', 'regular-round', 1, worldId, booked.season, booked.round]));
        const earlier = regularRound(booked, start.myTeam, start.gm, rng);
        if (earlier.league.goalieTrial?.starts === 2) return { ...start, worldId, league: booked };
      }
      throw new Error('The fixture needs a first round with two actual trial starts.');
    }
    export function finalExpectation(start) {
      for (let i = 0; i < 64; i++) {
        const tape = [], next = keyedRng('NHL final-round witness ' + i);
        const result = regularRound(start.league, start.myTeam, start.gm, () => {
          const draw = next();
          tape.push(draw);
          return draw;
        });
        if (result.league.goalieTrial?.result?.kind !== 'developed') continue;
        const rng = keyedRng(JSON.stringify(['nhl-front-office', 'postseason', 1, start.worldId, result.league.season]));
        const playoffs = runNhlFoPlayoffs(result.league, rng, nhlDeskEdges(result.desk, result.league, start.myTeam));
        return { tape, result, playoffs };
      }
      throw new Error('The native witness needs an actual completed goalie trial.');
    }
  ` : ''}
  ${usePlayoffs || useDraftHistory ? "export { NHL_TEAM_MAP } from './src/data/conquestDataNhl';" : ''}
  ${useDraftHistory ? `
    import { nhlAiDraftPicks, nhlFoStandings, nhlProspectToPlayer } from './src/lib/nhlFrontOffice';
    import { nhlSignDraftee } from './src/lib/nhlGmDesk';
    export function expectedDraftBatch(saved, choice) {
      const league = structuredClone(saved.league);
      const mine = league.teams[saved.myTeam];
      const scope = 'nhl-winter-v1-' + saved.worldId + '-' + (league.season + 1);
      const sign = prospect => nhlProspectToPlayer(prospect, keyedRng(JSON.stringify([scope, 'sign', prospect.id])),
        league.ratingModelVersion, 'nhl-rookie-' + prospect.id);
      const expected = (team, prospect, player, rightRound) => ({
        team, prospectId: prospect.id, playerId: player.id, name: player.name, position: player.pos, rightRound,
      });
      const own = sign(choice);
      if (saved.gm) nhlSignDraftee(own);
      const mineRound = mine.picks.shift();
      mine.players.push(own);
      const rights = new Map(Object.entries(league.teams).map(([team, club]) => [team, club.picks.slice()]));
      const order = nhlFoStandings(league).map(team => team.abbr).reverse().filter(team => team !== saved.myTeam);
      const refuseAmbient = () => { throw new Error('Draft replay consumed an ambient draw.'); };
      const rivals = nhlAiDraftPicks(league, saved.draftClass.filter(row => row.id !== choice.id), order, refuseAmbient, sign);
      return [expected(saved.myTeam, choice, own, mineRound), ...rivals.picks.map(({ team, prospect, player }) => {
        const held = rights.get(team);
        if (JSON.stringify(league.teams[team].picks) !== JSON.stringify(held.slice(1))) throw new Error('Rival did not use its recorded right.');
        return expected(team, prospect, player, held[0]);
      })];
    }
  ` : ''}
  ${useWinter ? `
    import { runNhlFoPlayoffs as prepareBracket } from './src/lib/nhlFrontOffice';
    import { openNhlDesk as winterDesk } from './src/lib/nhlGmDesk';
    import { archiveNhlFoRounds } from './src/lib/nhlFoRoundArchive';
    import { createFoRegularCalendar as winterCalendar } from './src/lib/foRegularCalendar';
    export function winterOpening(start) {
      const earlier = structuredClone(start.league);
      earlier.round = NHL_FO_ROUNDS;
      const playoff = prepareBracket(earlier, keyedRng('NHL winter previous bracket'));
      earlier.champions.push({ season: earlier.season, team: playoff.champion });
      const archive = archiveNhlFoRounds(earlier, start.myTeam, null, null, playoff);
      const league = structuredClone(start.league);
      league.season += 1;
      league.round = NHL_FO_ROUNDS;
      league.regularCalendar = winterCalendar('nhl', league.season);
      league.champions = earlier.champions;
      league.roundArchive = archive;
      league.roundGoals = { v: 1, season: league.season, team: start.myTeam, rounds: [] };
      league.teams.NYR.players = league.teams.NYR.players.slice(0, 3);
      return { ...start, league, gm: winterDesk(league, start.myTeam), trust: 100, seasonsPlayed: 1 };
    }
  ` : ''}
`, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', write: false, tsconfig: 'tsconfig.app.json' });
const { labelFor, tapeFor, worldFor, nhlTradeWindow, NHL_FO_ROUNDS, fixture, playoffOpening, finalExpectation, NHL_TEAM_MAP, winterOpening, expectedDraftBatch } = await import(
  'data:text/javascript;base64,' + Buffer.from(harness.outputFiles[0].contents).toString('base64'));
if (fixtureOnly) {
  const { league, team, desk } = fixture();
  assert.match(labelFor(league.regularCalendar, 3), /Oct.*2026 · Round 3/);
  assert(tapeFor(league, team, desk, [false, false, false]).length > 1_000);
  assert(tapeFor(league, team, desk, [false, true]).length > 500);
  if (useSeeded) assert(/^[a-f0-9]{32}$/.test(worldFor(league, team, desk)));
  console.log('NHL native date fixture verified the modeled date, goalie booking and both play streams.');
  process.exit(0);
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  '--disk-cache-size=1048576', '--media-cache-size=1048576'] });
async function visit(width, exercise, raw) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'dukb-guest-handle', value: 'StatsScout-42' },
      ...(raw ? [{ name: key, value: raw }] : []),
    ] }] } });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.addInitScript(key => {
      const set = Storage.prototype.setItem;
      window.dateAdvanceProbe = { hold: false, writes: [], draws: 0, ambient: Math.random };
      Storage.prototype.setItem = function (name, value) {
        if (this === localStorage && name === key) {
          window.dateAdvanceProbe.writes.push(value);
          if (window.dateAdvanceProbe.hold) return;
        }
        return set.call(this, name, value);
      };
    }, key);
    const page = await context.newPage();
    await page.goto(new URL('/nhl-front-office', base).href);
    assert.equal(await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src'), '/assets/' + bundle);
    return await exercise(page);
  } finally {
    await context.close();
  }
}

const setTape = (page, tape, fallback = .73) => page.evaluate(({ tape, fallback }) => {
  window.dateAdvanceProbe.draws = 0;
  const ambient = window.dateAdvanceProbe.ambient;
  Math.random = () => {
    const caller = new Error().stack?.split('\n')[2] ?? '';
    // The lazy client uses ambient draws to name its local storage probe.
    if (/\/assets\/client-[\w-]+\.js/.test(caller)) return ambient();
    return tape[window.dateAdvanceProbe.draws++] ?? fallback;
  };
}, { tape, fallback });
const waitRound = (page, round) => page.waitForFunction(({ key, round }) => JSON.parse(localStorage.getItem(key))?.league.round === round, { key, round });
const roundButton = (page, round) => page.getByRole('button', { name: `Play Round ${round}`, exact: true });

async function checkSeededDate(width, minted) {
  const start = JSON.parse(minted);
  assert.equal(start.league.regularRngVersion, 1, 'NHL_REGULAR_RNG_MARKER_REQUIRED on the actual dated opening.');
  assert(/^[a-f0-9]{32}$/.test(start.worldId));
  start.worldId = worldFor(start.league, start.myTeam, start.gm);
  const opening = JSON.stringify(start);
  let checkpoint;
  const ordinary = await visit(width, async page => {
    await play(page);
    await setTape(page, [], .27);
    for (const round of [1, 2, 3]) {
      await roundButton(page, round).click();
      await waitRound(page, round + 1);
      if (round === 1) checkpoint = await read(page);
    }
    assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), 0);
    return read(page);
  }, opening);
  const played = JSON.parse(ordinary);
  assert.equal(played.league.roundGoals.rounds.flatMap(row => row.games).length, 12);
  assert.equal(played.league.goalieTrial.result.kind, 'developed');

  await visit(width, async page => {
    await play(page);
    await selectDate(page, 3);
    await setTape(page, [], .79);
    await page.evaluate(() => { window.dateAdvanceProbe.hold = true; window.dateAdvanceProbe.writes = []; });
    await dateButton(page).click();
    await page.getByRole('button', { name: 'Retry save', exact: true }).waitFor();
    assert.equal(await read(page), opening);
    assert.deepEqual(await page.evaluate(() => window.dateAdvanceProbe.writes), [ordinary]);
    assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), 0);
    await page.evaluate(() => { window.dateAdvanceProbe.hold = false; });
    await setTape(page, [], .91);
    await page.getByRole('button', { name: 'Retry save', exact: true }).click();
    await waitRound(page, 4);
    assert.equal(await read(page), ordinary);
    assert.deepEqual(await page.evaluate(() => window.dateAdvanceProbe.writes), [ordinary, ordinary]);
    assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), 0);
  }, opening);

  await visit(width, async page => {
    await play(page);
    await selectDate(page, 3);
    await setTape(page, [], .09);
    await dateButton(page).click();
    await waitRound(page, 4);
    assert.equal(await read(page), ordinary);
    assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), 0);
    await page.reload();
    await play(page);
    await roundButton(page, 4).waitFor();
    assert.equal(await read(page), ordinary);
  }, checkpoint);
  console.log(`${width}px NHL: 12 exact goal scores and four goalie-trial starts with zero ambient simulation draws across ordinary play, dated batch, exact retry and checkpoint reopen.`);
}

async function checkSeededPlayoffs(width, minted) {
  const opened = JSON.parse(minted);
  assert.equal(opened.league.regularRngVersion, 1, 'The ordinary regular RNG marker must still be present.');
  assert.equal(opened.league.postseasonRngVersion, 1, 'NHL_POSTSEASON_RNG_MARKER_REQUIRED on the actual dated opening.');
  const checkpoint = await visit(width, async page => {
    await play(page);
    await roundButton(page, NHL_FO_ROUNDS - 1).click();
    await waitRound(page, NHL_FO_ROUNDS);
    const raw = await read(page);
    assert.equal(JSON.parse(raw).league.goalieTrial.starts, 2);
    return raw;
  }, JSON.stringify(playoffOpening(opened)));
  const { tape, result, playoffs } = finalExpectation(JSON.parse(checkpoint));
  const finalButton = page => page.getByRole('button', { name: 'Final stretch + playoffs', exact: true });
  const waitFinal = page => page.waitForFunction(key => Boolean(JSON.parse(localStorage.getItem(key))?.postseason?.champion), key);
  const probeDraws = page => page.evaluate(() => window.dateAdvanceProbe.draws);

  const ordinary = await visit(width, async page => {
    await play(page);
    await setTape(page, tape, .17);
    await finalButton(page).click();
    await waitFinal(page);
    assert.equal(await probeDraws(page), tape.length);
    return read(page);
  }, checkpoint);
  const stored = JSON.parse(ordinary);
  assert.equal(stored.postseason.champion, playoffs.champion);
  assert.deepEqual(stored.postseason.series, playoffs.series);
  assert.deepEqual(stored.league.roundGoals, result.league.roundGoals);
  assert.deepEqual(stored.league.goalieTrial, result.league.goalieTrial);
  assert.equal(stored.league.goalieTrial.starts, 4);
  assert.equal(stored.postseason.series.length, 15);
  const cup = playoffs.series.at(-1);

  await visit(width, async page => {
    await play(page);
    await setTape(page, tape, .83);
    await page.evaluate(() => { window.dateAdvanceProbe.hold = true; window.dateAdvanceProbe.writes = []; });
    await finalButton(page).click();
    await page.getByRole('button', { name: 'Retry save', exact: true }).waitFor();
    assert.equal(await probeDraws(page), tape.length);
    assert.equal(await read(page), checkpoint);
    assert.deepEqual(await page.evaluate(() => window.dateAdvanceProbe.writes), [ordinary]);
    const panel = page.getByRole('region', { name: 'Modeled playoff game scores' });
    assert.equal(await panel.count(), 0);
    await page.evaluate(() => { window.dateAdvanceProbe.hold = false; });
    await setTape(page, [], .41);
    await page.getByRole('button', { name: 'Retry save', exact: true }).click();
    await waitFinal(page);
    assert.equal(await probeDraws(page), 0);
    assert.equal(await read(page), ordinary);
    assert.deepEqual(await page.evaluate(() => window.dateAdvanceProbe.writes), [ordinary, ordinary]);
    await page.reload();
    await panel.getByText('Modeled playoff game scores', { exact: true }).click();
    const name = id => { const club = NHL_TEAM_MAP.get(id); return club.city + ' ' + club.name; };
    const title = panel.getByText(cup.name + ' · ' + name(cup.home) + ' vs ' + name(cup.away), { exact: true });
    await title.click();
    const games = title.locator('..').getByRole('list', { name: 'Game scores' });
    assert.deepEqual(await games.getByRole('listitem').evaluateAll(items =>
      items.map(item => Array.from(item.children, child => child.textContent))),
    cup.goalScores.games.map(([index, , home, away]) =>
      ['Game ' + (index + 1), name(cup.home) + ' ' + home + ' · ' + name(cup.away) + ' ' + away]));
    assert.equal(await games.locator('time').count(), 0);
    assert.equal(await read(page), ordinary);
  }, checkpoint);
  const total = playoffs.series.reduce((count, series) => count + series.goalScores.games.length, 0);
  console.log(`${width}px NHL: ${tape.length} exact ambient final-round draws, four goalie starts, ${total} keyed playoff scores in 15 series, and byte-identical retry and reload.`);
}

async function checkSeededWinter(width, minted) {
  const start = JSON.parse(minted);
  assert.equal(start.league.regularRngVersion, 1);
  assert.equal(start.league.postseasonRngVersion, 1);
  assert.equal(start.league.winterRngVersion, 1, 'NHL_WINTER_RNG_MARKER_REQUIRED on the actual dated opening.');
  assert(/^[a-f0-9]{32}$/.test(start.worldId));
  const closed = winterOpening(start);
  const scope = 'nhl-winter-v1-' + start.worldId + '-' + (closed.league.season + 1);
  const recap = await visit(width, async page => {
    await play(page);
    await page.getByRole('button', { name: 'Final stretch + playoffs', exact: true }).click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'recap', key);
    return read(page);
  }, JSON.stringify(closed));
  const previous = JSON.parse(recap);
  assert.equal(previous.postseason.series.length, 15);
  assert.equal(previous.league.roundGoals.rounds[0].games.length, 4);
  const draft = page => page.getByRole('region', { name: 'Draft prospects' });
  const enterDraft = page => page.getByRole('button', { name: 'Go to the draft', exact: true });
  const pick = page => draft(page).getByRole('button', { name: /· age \d+/ }).first();
  const identify = async (page, raw) => {
    const labels = await pick(page).locator('span').allTextContents();
    const chosen = JSON.parse(raw).draftClass.filter(prospect => labels.includes(prospect.name));
    assert.equal(chosen.length, 1, 'The displayed selection identifies one saved prospect.');
    return chosen[0];
  };
  const waitDraft = (page, picks) => page.waitForFunction(({ key, picks }) => {
    const raw = JSON.parse(localStorage.getItem(key));
    return raw?.phase === 'draft' && raw.picksLeft === picks;
  }, { key, picks });
  const zeroDraws = async page => assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), 0);
  let opened;
  let checkpoint;
  let first;
  let second;
  const rolled = await visit(width, async page => {
    await enterDraft(page).waitFor();
    await setTape(page, [], .26);
    await enterDraft(page).click();
    await waitDraft(page, 2);
    opened = await read(page);
    assert(JSON.parse(opened).draftClass.every(player => player.id.startsWith(scope + '-class-opening-')));
    if (useDraftHistory) first = await identify(page, opened);
    await pick(page).click();
    await waitDraft(page, 1);
    checkpoint = await read(page);
    if (useDraftHistory) second = await identify(page, checkpoint);
    await pick(page).click();
    await page.waitForFunction(({ key, year }) => JSON.parse(localStorage.getItem(key))?.league.season === year,
      { key, year: closed.league.season + 1 });
    await zeroDraws(page);
    return read(page);
  }, recap);
  const winter = JSON.parse(rolled);
  assert.equal(winter.phase, 'hub');
  assert.equal(winter.league.round, 1);
  assert.deepEqual(winter.league.roundArchive[0], previous.league.roundArchive[0]);
  assert.deepEqual(winter.league.roundArchive[1].postseason, { champion: previous.postseason.champion, series: previous.postseason.series });
  assert.deepEqual(winter.league.roundArchive[1].roundGoals, previous.league.roundGoals);
  const ids = [...Object.values(winter.league.teams).flatMap(club => club.players), ...winter.league.freeAgents].map(player => player.id);
  const reserves = ids.filter(id => id.startsWith(scope + '-reserve-')).length;
  const ownRookies = winter.league.teams[start.myTeam].players.filter(player => player.id.startsWith('nhl-rookie-' + scope));
  assert(reserves > 0);
  assert.equal(ownRookies.length, 2);
  assert.equal(new Set(ids).size, ids.length);

  const openDraftHistory = async page => {
    await page.getByRole('button', { name: /Standings/ }).click();
    await page.getByText(/Top three per division are in/).waitFor();
    return page.getByRole('region', { name: 'Draft history', exact: true });
  };
  if (useDraftHistory && predecessor) {
    await visit(width, async page => {
      const history = await openDraftHistory(page);
      assert.equal(await read(page), rolled, 'Opening the earlier Standings keeps the accepted winter exact.');
      assert.ok(winter.league.draftArchive?.length && await history.count() === 1,
        'NHL_DRAFT_HISTORY_REQUIRED: two real managed signings reached Standings after rollover, but there was no saved history.');
    }, rolled);
  }
  const edition = winter.league.draftArchive?.[0];
  if (useDraftHistory) {
    const firstBatch = expectedDraftBatch(JSON.parse(opened), first);
    const secondBatch = expectedDraftBatch(JSON.parse(checkpoint), second);
    assert.equal(firstBatch[0].rightRound, 1);
    assert.equal(secondBatch[0].rightRound, 2);
    assert(firstBatch.length > 1 && secondBatch.length > 1, 'Both accepted batches include rival signings.');
    assert.deepEqual(JSON.parse(checkpoint).league.draftArchive,
      [{ v: 1, draftYear: winter.league.season, signings: firstBatch }]);
    assert.deepEqual(winter.league.draftArchive,
      [{ v: 1, draftYear: winter.league.season, signings: [...firstBatch, ...secondBatch] }]);
    for (const prospect of [first, second]) assert(ownRookies.some(player => player.id === 'nhl-rookie-' + prospect.id));
  }

  const retryExact = async (page, before, expected, button) => {
    await page.evaluate(() => { window.dateAdvanceProbe.hold = true; window.dateAdvanceProbe.writes = []; });
    await button.click();
    const retry = page.getByRole('button', { name: 'Retry save', exact: true });
    await retry.waitFor();
    assert.equal(await read(page), before);
    assert.deepEqual(await page.evaluate(() => window.dateAdvanceProbe.writes), [expected]);
    await page.evaluate(() => { window.dateAdvanceProbe.hold = false; });
    await retry.click();
    await page.waitForFunction(({ key, expected }) => localStorage.getItem(key) === expected, { key, expected });
    assert.deepEqual(await page.evaluate(() => window.dateAdvanceProbe.writes), [expected, expected]);
    await zeroDraws(page);
  };
  await visit(width, async page => {
    await enterDraft(page).waitFor();
    await setTape(page, [], .89);
    await retryExact(page, recap, opened, enterDraft(page));
    await retryExact(page, opened, checkpoint, pick(page));
  }, recap);
  await visit(width, async page => {
    await pick(page).waitFor();
    await setTape(page, [], .57);
    await retryExact(page, checkpoint, rolled, pick(page));
    await page.reload();
    await play(page);
    await roundButton(page, 1).waitFor();
    assert.equal(await read(page), rolled);
    if (useDraftHistory) {
      for (let visit = 0; visit < 2; visit++) {
        await page.reload();
        const history = await openDraftHistory(page);
        await history.getByText(`Partial record. ${edition.signings.length} recorded signings.`, { exact: true }).waitFor();
        const year = history.getByRole('combobox', { name: 'Draft year', exact: true });
        assert.equal(await year.inputValue(), String(edition.draftYear));
        const rows = history.getByRole('list', { name: edition.draftYear + ' draft signings' }).getByRole('listitem');
        assert.equal(await rows.count(), edition.signings.length);
        for (const [index, row] of edition.signings.entries()) {
          const club = NHL_TEAM_MAP.get(row.team);
          assert(club);
          assert.equal(await rows.nth(index).getByText(`${row.name} · ${row.position}`, { exact: true }).count(), 1);
          assert.equal(await rows.nth(index).getByText(`${club.city} ${club.name} · Round ${row.rightRound} right`, { exact: true }).count(), 1);
          assert(!/#\d/.test(await rows.nth(index).textContent()));
        }
        assert.equal(await read(page), rolled, 'Reading the history never writes a draft or season.');
        assert.deepEqual(await page.evaluate(() => window.dateAdvanceProbe.writes), []);
      }
      console.log(`${width}px NHL: ${edition.signings.length} exact partial draft signings and consumed rights reopened twice without writes.`);
    }
  }, checkpoint);
  console.log(`${width}px NHL: exact draft opening and two pick retries, ${reserves} stable reserves, two 15-series archives and exact winter reload with zero ambient simulation draws.`);
}

try {
  for (const width of predecessor ? [390] : [390, 1280]) {
    const opening = await visit(width, async page => {
      await page.getByRole('button', { name: /Montreal Canadiens/ }).click();
      await waitRound(page, 1);
      if (useWinter) return read(page);
      await page.getByText('Roster', { exact: true }).click();
      await page.getByRole('button', { name: 'Choose simulation contributors', exact: true }).click();
      const prospect = page.getByRole('combobox', { name: 'Prospect goalie' });
      const fowler = await prospect.getByRole('option', { name: /Jacob Fowler/ }).getAttribute('value');
      assert(fowler);
      await prospect.selectOption(fowler);
      await page.getByRole('button', { name: 'Book goalie trial', exact: true }).click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.league.goalieTrial?.goalieName === 'Jacob Fowler', key);
      const saved = JSON.parse(await read(page));
      if (!useSeeded && !usePlayoffs) {
        delete saved.league.regularRngVersion;
        delete saved.league.postseasonRngVersion;
      }
      return JSON.stringify(saved);
    });
    if (useWinter) {
      await checkSeededWinter(width, opening);
      continue;
    }
    if (usePlayoffs) {
      await checkSeededPlayoffs(width, opening);
      continue;
    }
    if (useSeeded) {
      await checkSeededDate(width, opening);
      continue;
    }
    const start = JSON.parse(opening);
    const tape = tapeFor(start.league, start.myTeam, start.gm, [false, false, false]);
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
    const saved = JSON.parse(ordinary);
    assert.equal(saved.league.roundGoals.rounds.flatMap(row => row.games).length, predecessor ? 4 : 12);
    if (!predecessor) assert.equal(saved.league.goalieTrial.result.kind, 'developed');

    await visit(width, async page => {
      await play(page);
      await page.getByRole('button', { name: 'Play Round 1', exact: true }).waitFor();
      assert.equal(await picker(page).count(), 1, 'NHL_DATE_ADVANCE_REQUIRED on a franchise with saved modeled rounds.');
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
      await setTape(page, tapeFor(start.league, start.myTeam, start.gm, [false, true]));
      await dateButton(page).click();
      await waitRound(page, 3);
      await page.getByText('Stopped after Round 2 for an injury.', { exact: true }).waitFor();
      assert(JSON.parse(await read(page)).lastRound.injuryReport.entries.length > 0);
    }, opening);

    const deadline = nhlTradeWindow(start.league).deadlineAfter;
    await visit(width, async page => {
      await play(page);
      assert.deepEqual(await picker(page).getByRole('option').evaluateAll(items => items.map(option => option.value)), ['', String(deadline)]);
    }, JSON.stringify({ ...start, league: { ...start.league, round: deadline - 1 } }));
    await visit(width, async page => {
      await play(page);
      await page.getByRole('button', { name: 'Final stretch + playoffs', exact: true }).waitFor();
      assert.equal(await picker(page).count(), 0);
    }, JSON.stringify({ ...start, league: { ...start.league, round: NHL_FO_ROUNDS } }));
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
    console.log(`${width}px NHL: 12 accepted goal scores, ${tape.length} identical draws, exact retry, actual goalie trial, injury, deadline, playoffs and earlier undated controls.`);
  }
} finally {
  await browser.close();
}
