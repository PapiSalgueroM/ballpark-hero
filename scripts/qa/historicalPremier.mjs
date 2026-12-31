// Run from the project root. The ledger is an independent input to this test.
// The engine reads the compiled fields and its own prior-result data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const { value: { engine: E, saves } } = await bundleTransferBrief();
const { outputFiles } = await build({ stdin: {
  resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerHistoricalLaLiga';
    export * from './src/lib/soccerCareerHistoricalLigue1';
    export * from './src/lib/soccerCareerHistoricalPremier';
    export { playCareerQualifier, clubCupEntry, currentCupClub } from './src/lib/soccerCareerCupEntry';
    export { leaguePathView } from './src/lib/soccerEuropeanQualifying';
    export * from './src/lib/soccerCareerHistoricalBundesliga';
    export { readGermanSupercup, careerOpeningAnnualStats, countGermanSupercups } from './src/lib/soccerCareerExtraCups';
    export { readPokalBracket } from './src/lib/soccerCareerPokal';
    export { savedSeasonCompetitions, readPokalPlayer } from './src/lib/soccerSeasonCompetitions';
    export { savedCupSteps } from './src/lib/soccerCareerCupPlayback';
    export { recordedGermanPlayoff } from './src/lib/soccerBundesligaPlayoff';
    export { leagueMeetings, meetingRecord } from './src/lib/soccerCareerLeagueMeetings';
    export { playedLeagueView } from './src/lib/soccerCareerPlayedLeague';
  `,
}, platform: 'node', format: 'esm', write: false, bundle: true, logLevel: 'error' });
const history = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const clubs = E.FALLBACK_CLUBS;
const germany = process.argv.includes('--bundesliga');
const spain = process.argv.includes('--la-liga');
assert.ok(!spain || !germany);
const france = process.argv.includes('--ligue-1');
assert.ok(!france || (!spain && !germany));
const frenchNames = { 'saint-etienne': 'Saint-Étienne', 'ajaccio-ac': 'AC Ajaccio', 'arles-avignon': 'Arles-Avignon',
  'gazelec-ajaccio': 'GFC Ajaccio', nimes: 'Nîmes' };
const frenchRounds = (year, name) => year === 2019 ? ['PSG', 'Strasbourg'].includes(name) ? 27 : 28 : year >= 2023 ? 34 : 38;
const league = france ? 'Ligue 1' : spain ? 'La Liga' : germany ? 'Bundesliga' : 'Premier League';
const employer = france ? 'PSG' : spain ? 'Real Madrid' : germany ? 'Bayern Munich' : 'Arsenal';
const sizeOfField = germany ? 18 : 20;
const rounds = germany ? 34 : 38;
const fixtures = germany ? 306 : 380;
const members = france ? history.historicalLigue1Members : spain ? history.historicalLaLigaMembers : germany ? history.historicalBundesligaMembers : history.historicalPremierMembers;
const strengthFor = france ? history.historicalLigue1Strength : spain ? history.historicalLaLigaStrength : germany ? history.historicalBundesligaStrength : history.historicalPremierStrength;
const slug = france ? 'ligue-1' : spain ? 'la-liga' : germany ? 'bundesliga' : 'premier-league';
const source = JSON.parse(readFileSync('scripts/data/leagueSeasons/' + slug + '.json', 'utf8'));
const field = year => {
  const row = source.seasons.find(s => s.startYear === year);
  assert.ok(row.verified && row.sources.length >= 2);
  assert.equal(row.clubs.length, france && year >= 2023 ? 18 : sizeOfField);
  // The three providers disagree on Levante's rank. The six head-to-head
  // checks in spanishSeasons.mjs settle the missing place independently.
  const ranked = spain && year === 2010 ? row.clubs.map(c => {
    if (c.key !== 'levante') return c;
    assert.equal(c.pos, undefined);
    return { ...c, pos: 14 };
  }).sort((a, b) => a.pos - b.pos) : row.clubs;
  return ranked.map(({ canon, printed, pos, key }, index) => {
    assert.equal(pos, index + 1);
    if (france) return canon || frenchNames[key] || key[0].toUpperCase() + key.slice(1);
    return canon || printed.at(-1);
  });
};
const previous = Math.random, clock = Date.now;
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
function opening(year, compactEra = false) {
  const start = year - 2;
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const era = start < 2005 ? '2000-04' : start < 2010 ? '2005-09' : start < 2015 ? '2010-14' : start < 2020 ? '2015-19' : '2020-24';
  const youth = E.initCareer('Jo Fields', france ? 'France' : spain ? 'Spain' : germany ? 'Germany' : 'England', 'ST', compactEra ? '2000s' : era,
    stats, 81, start, clubs, null, 88, null, null, employer);
  seed(12309);
  const offers = E.advanceYouthYear(youth, clubs);
  seed(12310);
  const signed = E.acceptOffer(offers, offers.pendingOffers.find(o => o.club.name === employer));
  assert.equal(signed.seasons.at(-1).year + 1, year);
  assert.equal(E.careerPlayedDivision(signed, clubs), null);
  return { ...signed, historicalLeagueFields: 1, historicalPremier: 1, ...((germany || spain) && { historicalBundesliga: 1 }), ...(spain && { historicalLaLiga: 1 }), ...(france && { historicalLigue1: 1 }), europeanAccess: 2 };
}
function review(c) {
  switch (c.phase) {
    case 'newspaper': return E.dismissNewspaper(c);
    case 'season_summary': return E.dismissSummary(c, clubs);
    case 'ballon_dor': return E.dismissBallonDor(c, clubs);
    case 'international_debut': return E.dismissDebut(c, clubs);
    case 'world_cup': return E.dismissWorldCup(c, clubs);
    case 'rivalry_event': return E.dismissRivalryEvent(c, clubs);
    case 'transfer_window': return c.transferSituation?.type === 'contract_expiry' ? E.signExtension(c) : E.stayAtClub(c);
    case 'social_media_action': return E.dismissSocialMediaPhase(c, clubs);
    case 'random_events': return E.applyEventChoice(c, 0, clubs);
    case 'moral_dilemma': return c.pendingMoralDilemma
      ? E.applyMoralDilemmaChoice(c, c.pendingMoralDilemma.choices.length - 1) : E.dismissMoralDilemma(c, clubs);
    default: assert.fail('Unexpected ' + c.phase);
  }
}

function play(c) {
  const limit = c.pendingPlayedLeague?.pokal ? 76 + 6 * 3 : 76;
  for (let step = 0; step < limit; step++) {
    const match = c.pendingPlayedLeague?.pokal && E.pokalMatchView(c);
    if (match) {
      const i = c.pendingPlayedLeague.pokal.calls.length;
      const input = match.step === 'ready' ? 'play' : match.step === 'result' ? 'confirm' : match.chance.options[i % 2];
      const action = { kind: 'pokal', fixture: match.fixture, step: input };
      const after = E.advanceCareerPlayedLeague(c, clubs, action);
      assert.notEqual(after, c);
      c = reload(after);
      assert.deepEqual(E.pokalMatchView(c), E.pokalMatchView(after));
      assert.equal(E.advanceCareerPlayedLeague(c, clubs, action), c);
      continue;
    }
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

function check(year, seasonSeed = 1388345438) {
  const teams = field(year).sort();
  assert.deepEqual(members(year, employer), teams);
  const strength = strengthFor(year);
  const prevSize = france && year > 2023 ? 18 : sizeOfField;
  field(year - 1).forEach((team, i) => assert.equal(strength(team), 4.5 - 3.5 * i / (prevSize - 1)));
  const signed = opening(year);
  seed(seasonSeed);
  const start = reload(E.advanceProSeason(signed, clubs, true, false, false, true));
  if (germany) {
    assert.equal(E.readPendingPlayedLeague({ ...start, historicalBundesliga: undefined }), null);
    assert.equal(E.readPendingPlayedLeague(start).germanPlayoff, undefined);
    assert.ok(start.pendingPlayedLeague.season.leagueApps <= 34);
  }
  if (spain) {
    assert.equal(E.readPendingPlayedLeague({ ...start, historicalLaLiga: undefined }), null);
    assert.equal(E.readPendingPlayedLeague(start).qualifiedPlaces, year >= 2024 ? 5 : 4);
    assert.ok(start.pendingPlayedLeague.season.leagueApps <= 38);
  }
  const roster = start.pendingPlayedLeague.ledger.members;
  assert.deepEqual(roster.map(m => m.club), teams);
  for (const m of roster) assert.equal(m.strength, Math.round(46 + 5 * strength(m.club)));
  const [closed, result] = play(start);
  const all = result.rounds.flatMap(r => r.matches);
  const actual = germany && history.recordedGermanPlayoff(year);
  if (germany && year >= 2008) {
    assert.equal(actual.first, field(year)[15]);
    assert.equal(result.germanPlayoff.first, result.table[15].club);
    assert.equal(result.germanPlayoff.second, actual.second);
    assert.equal(result.germanPlayoff.year, year);
    assert.ok(!teams.includes(actual.second));
  } else assert.equal(result.germanPlayoff, undefined);
  const fixtureCount = france ? year === 2019 ? 279 : year >= 2023 ? 306 : 380 : fixtures;
  assert.equal(all.length, fixtureCount);
  assert.equal(new Set(all.map(m => m.home + '|' + m.away)).size, fixtureCount);
  assert.ok(all.every(m => m.home !== m.away && Number.isInteger(m.homeGoals) && Number.isInteger(m.awayGoals)));
  for (const team of result.table) {
    const scores = all.flatMap(m => m.home === team.club ? [[m.homeGoals, m.awayGoals]]
      : m.away === team.club ? [[m.awayGoals, m.homeGoals]] : []);
    const gamesPlayed = france ? frenchRounds(year, team.club) : rounds;
    assert.equal(scores.length, gamesPlayed);
    const wins = scores.filter(([gf, ga]) => gf > ga).length;
    const draws = scores.filter(([gf, ga]) => gf === ga).length;
    assert.equal(team.points, wins * 3 + draws);
    assert.equal(team.wins, wins);
    assert.equal(team.losses, gamesPlayed - wins - draws);
    assert.equal(team.goalsFor, scores.reduce((sum, pair) => sum + pair[0], 0));
    assert.equal(team.goalsAgainst, scores.reduce((sum, pair) => sum + pair[1], 0));
  }
  const games = all.filter(m => m.appearance);
  assert.equal(games.length, result.stats.apps);
  const events = games.flatMap(m => m.goals);
  assert.equal(events.filter(g => g.credit === 'player').length, result.stats.goals);
  assert.equal(events.filter(g => g.credit === 'assist').length, result.stats.assists);
  seed(44);
  const settled = reload(E.advanceCareerPlayedLeague(closed, clubs, { kind: 'finish' }));
  const row = settled.seasons.at(-1);
  const order = result.table.map(t => t.club);
  assert.equal(settled.phone.world.leagues[league], order[0]);
  assert.equal(row.leagueApps, games.length);
  assert.equal(row.leagueFinish, result.ownPlace);
  assert.equal(row.leagueTitle, order[0] === employer);
  assert.equal(row.leagueWorld, undefined);
  assert.deepEqual(E.readCareerPlayedLeague(row), closed.pendingPlayedLeague.ledger);
  let career = settled;
  for (let i = 0; i < 25 && career.phase !== 'playing'; i++) {
    seed(233 + i);
    career = reload(review(career));
  }
  assert.equal(career.phase, 'playing');
  assert.equal(career.currentClub, employer);
  assert.deepEqual(E.readCareerPlayedLeague(career.seasons.at(-1)), row.playedLeague);
  seed(1388345438);
  const next = reload(E.advanceProSeason(career, clubs, true, false, false, true));
  const ledger = next.pendingPlayedLeague.ledger;
  assert.equal(ledger.year, year + 1);
  if (actual) {
    const participants = ledger.members.map(m => m.club);
    assert.ok(participants.includes(actual.winner));
    assert.ok(!participants.includes(actual.loser));
    const previous = history.playedLeagueView(E.readCareerPlayedLeague(career.seasons.at(-1)));
    assert.deepEqual(previous.germanPlayoff, result.germanPlayoff);
  }
  assert.deepEqual(ledger.members.map(m => m.club).sort(), year < 2025 ? field(year + 1).sort()
    : [...career.leagueWorld.leagues[league]].sort());
  if (year < 2025) {
    for (const { club, strength } of ledger.members) {
      const rank = order.indexOf(club);
      assert.equal(strength, Math.round(46 + 5 * (rank < 0 ? 1 : 4.5 - 3.5 * rank / (teams.length - 1))));
    }
  }
  console.log(year, order[0], result.ownPlace, games.length, 'next', ledger.year);
  return career;
}
async function playQualifier(career) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const browser = await chromium.launch({ timeout: 150000 });
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = 'soccerCareerSave';
  const raw = saves.serializeSoccerCareerSave(career, 1);
  assert.equal(career.seasons.at(-1).leagueFinish, spain ? 4 : 3);
  const opponent = spain ? 'Panathinaikos' : 'Timișoara';
  try {
    for (const width of [320, 1366]) {
      const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce',
        hasTouch: width < 500, serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' }, { name: key, value: raw },
        ] }] } });
      await context.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const section = page.getByRole('region', { name: 'Champions League qualifying' });
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (width < 500) await node.tap(); else await node.press('Enter');
      };
      const resume = async (pending = null) => {
        await page.goto(origin + '/soccer-career', { waitUntil: 'domcontentloaded' });
        const slot = page.getByRole('link', { name: 'Resume slot 1' });
        const target = pending ?? section;
        await slot.or(target).first().waitFor();
        if (!await target.isVisible()) await press(slot);
        await target.waitFor();
      };
      const read = async () => saves.parseSoccerCareerSave(await page.evaluate(k => localStorage.getItem(k), key));
      try {
        // A saved decision can have a pending result. Its modal correctly
        // hides the controls underneath until the player reads it.
        let expected = career;
        const wheel = career.chanceWheel;
        const dialog = wheel && !wheel.seen ? page.getByRole('dialog', { name: wheel.title }) : null;
        await resume(dialog);
        if (dialog) {
          const prior = await page.evaluate(k => localStorage.getItem(k), key);
          await press(dialog.getByRole('button', { name: 'Show result', exact: true }));
          assert.equal(await dialog.locator('[data-wheel-result]').innerText(), wheel.result ? wheel.hit : wheel.miss);
          await press(dialog.getByRole('button', { name: 'Continue', exact: true }));
          await dialog.waitFor({ state: 'hidden' });
          await page.waitForFunction(([k, old]) => localStorage.getItem(k) !== old, [key, prior]);
          expected = { ...career, chanceWheel: { ...wheel, seen: true } };
          assert.deepEqual((await read()).chanceWheel, expected.chanceWheel);
        }
        await section.waitFor();
        assert.ok(await section.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await section.getByText('Away at ' + opponent).waitFor();
        for (const [index, label] of ['Stay compact', 'Push forward'].entries()) {
          const button = section.getByRole('button', { name: 'Play leg ' + (index + 1) });
          assert.ok(await button.isDisabled());
          await press(section.getByRole('button', { name: label }));
          const previous = await page.evaluate(k => localStorage.getItem(k), key);
          await press(button);
          await page.waitForFunction(([k, old]) => localStorage.getItem(k) !== old, [key, previous]);
          expected = history.playCareerQualifier(expected, index, index ? 'attack' : 'contain');
          assert.equal(expected.qualifyingPath.calls.length, index + 1);
          await resume();
          assert.ok(await section.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          const saved = await read();
          assert.deepEqual(saved.qualifyingPath, expected.qualifyingPath);
          assert.deepEqual(saved.seasons.at(-1).playedLeague, career.seasons.at(-1).playedLeague);
          if (!index) await section.getByText('Home to ' + opponent).waitFor();
        }
        const final = history.leaguePathView(expected.qualifyingPath);
        assert.equal(await section.getByRole('button', { name: /Play leg/ }).count(), 0);
        await section.getByText(final.through ? 'You made the group stage!' : 'Your run ends in qualifying.').waitFor();
        assert.deepEqual(errors, []);
        const seededState = reload(expected);
        seed(49601);
        const played = reload(E.advanceProSeason(seededState, clubs, true));
        const season = played.seasons.at(-1);
        assert.equal(season.year, 2009);
        assert.equal(season.clubCupRun.qualified, final.through);
        assert.deepEqual(season.clubCupRun.qualifying, expected.qualifyingPath);
        assert.equal(played.qualifyingPath, undefined);
        assert.ok(!played.events.some(event => event.includes('both qualifying ties')));
        assert.ok(played.events.includes(final.through ? 'You won your qualifying tie and reached the Champions League groups.'
          : 'Your Champions League run ended in qualifying.'));
        console.log(spain ? 'Spanish qualifier' : 'German qualifier', width, final.rounds[0][0].aggregate, final.winners, '2009 season settled');
      } catch (err) {
        console.error(errors, (await page.locator('body').innerText()).slice(0, 900));
        throw err;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

function spanningCareer(first, compactEra = false, recordPokal = false, playCup = false) {
  let c = opening(first, compactEra);
  if (recordPokal) c = { ...c, historicalPokalPlayer: 1 };
  if (playCup) c = { ...c, historicalPokalPlay: 1 };
  const savedPlayers = new Map();
  let peak = 0;
  const archive = [], savedCups = new Map();
  const initialReads = reads;
  const injuries = [], continued = [];
  const previousField = [];
  for (let year = first; year <= 2026; year++) {
    assert.equal(c.seasons.at(-1).year, year - 1);
    for (const ledger of archive) {
      const row = c.seasons.find(s => s.year === ledger.year);
      assert.deepEqual(E.readCareerPlayedLeague(row), ledger);
    }
    const entry = germany || spain ? history.clubCupEntry(c, year, history.currentCupClub(c)) : null;
    const division = E.careerPlayedDivision(c, clubs);
    assert.equal(division, league, year + ' ' + c.currentClub);
    seed(1388345438 + year);
    let opened = reload(E.advanceProSeason(c, clubs, true, false, false, true));
    if (opened.phase === 'retirement_suggestion') {
      assert.equal(opened.playedLeagueAfterRetirement, true);
      continued.push(year);
      if (playCup) {
        assert.equal(opened.historicalPokalPlay, 1);
        assert.deepEqual([first, year, opened.age, opened.peakOverall, opened.overall], [2007, 2024, 35, 90, 79]);
      } else if (recordPokal && first === 2007) {
        assert.deepEqual([opened.age, opened.peakOverall, opened.overall], [34, 90, 80]);
      }
      const age = opened.age;
      console.log('Retirement check', opened.era, year, age, opened.peakOverall, opened.overall);
      assert.ok(age >= 30 && (opened.peakOverall - opened.overall >= 10 || opened.overall <= 75));
      opened = reload(E.declineRetirementSuggestion(opened, clubs));
      assert.equal(opened.age, age);
      assert.equal(opened.playedLeagueAfterRetirement, undefined);
      console.log('Kept playing', first, year, age);
    }
    if (opened.phase === 'rehab_choice') {
      injuries.push(year);
      const row = opened.seasons.at(-1);
      assert.equal(row.year, year);
      assert.equal(row.injurySevere, true);
      assert.equal(row.leagueTitle, false);
      assert.equal(row.playedLeague, undefined);
      assert.equal(row.leagueFinish, undefined);
      assert.equal(opened.pendingPlayedLeague, undefined);
      assert.equal(E.careerPlayedDivision(opened, clubs), null);
      c = reload(E.applyRehabChoice(opened, 1, clubs));
      assert.equal(c.seasons.length, opened.seasons.length);
      assert.equal(c.phase, 'playing');
      assert.equal(E.applyRehabChoice(c, 1, clubs), c);
      previousField.length = 0;
      console.log('Rehab', first, year, row.injury, row.injuryWeeks);
      continue;
    }
    const start = E.readPendingPlayedLeague(opened);
    assert.ok(start, year + ' ' + opened.phase);
    const teams = start.table.map(t => t.club).sort();
    if (year < 2026) {
      assert.deepEqual(teams, field(year).sort());
      if (previousField.length) {
        const changes = teams.filter(club => !previousField.includes(club));
        if (france) {
          assert.equal(changes.length, [2018, 2019, 2020, 2021, 2023].includes(year) ? 2 : 3);
          const left = previousField.filter(club => !teams.includes(club));
          assert.equal(left.length, year === 2023 ? 4 : changes.length);
        } else assert.equal(changes.length, germany && year >= 2009 && ![2009, 2012, 2019].includes(year) ? 2 : 3);
      }
    } else assert.deepEqual(teams, c.leagueWorld.leagues[league].slice().sort());
    previousField.splice(0, previousField.length, ...teams);
    const [closed, result] = play(opened);
    seed(44 + year);
    c = reload(E.advanceCareerPlayedLeague(closed, clubs, { kind: 'finish' }));
    const row = c.seasons.at(-1);
    assert.deepEqual(E.readCareerPlayedLeague(row), closed.pendingPlayedLeague.ledger);
    assert.equal(c.phone.world.leagues[league], result.table[0].club);
    if (playCup) {
      assert.equal(c.historicalPokalPlay, 1);
      if (year < 2026) {
        assert.equal(row.cupRun.pokal.v, 2);
        assert.deepEqual(row.cupRun.pokal.calls, closed.pendingPlayedLeague.pokal.calls);
        assert.equal(row.cupRun.pokal.calls.length, row.cupRun.stages.length);
        assert.equal(row.domesticCup, row.cupRun.pokal.champion === row.club);
      }
      const vote = c.pendingBallonDor?.vote;
      if (vote) {
        assert.equal(vote.goals, row.goals);
        assert.equal(vote.assists, row.assists);
        assert.equal(vote.trophies.includes('Cup'), row.domesticCup);
      }
      if (first === 2012 && year === 2015) {
        assert.deepEqual([vote.goals, vote.assists, vote.trophies], [16, 5, []]);
        assert.equal(row.leagueFinish, 11);
        assert.equal(row.domesticCup, false);
      }
    } else if (recordPokal && first === 2012 && year === 2015) {
      // The new career has taken a different path since 2012. Its ballot
      // still has to include exactly one goal from the opening Supercup.
      const match = history.readGermanSupercup(row);
      const annual = history.careerOpeningAnnualStats(row);
      assert.equal(match.player.goals, 1);
      assert.equal(match.player.title, false);
      assert.equal(c.pendingBallonDor.vote.goals, annual.goals + match.player.goals);
      assert.equal(c.pendingBallonDor.vote.assists, annual.assists + match.player.assists);
      assert.equal(c.pendingBallonDor.vote.goals, row.goals);
      assert.equal(c.pendingBallonDor.vote.assists, row.assists);
      assert.deepEqual(c.pendingBallonDor.vote.trophies, ['Cup']);
    } else if (germany && first === 2012 && year === 2015) {
      const match = history.readGermanSupercup(row);
      assert.equal(match.player.goals, 1);
      assert.equal(match.player.title, false);
      assert.equal(history.careerOpeningAnnualStats(row).goals, 33);
      const ballot = c.pendingBallonDor;
      assert.equal(ballot.vote.goals, 34);
      assert.equal(ballot.vote.assists, 12);
      assert.deepEqual(ballot.vote.trophies, ['League', 'Cup']);
      assert.equal(ballot.vote.competitive, false);
      assert.deepEqual(ballot.nominees.slice(0, 3).map(n => n.points), [54.5, 54, 53.5]);
      assert.equal(ballot.nominees[0].protection, 'dominant');
      assert.ok(ballot.nominees[0].isPlayer);
    }
    if (entry?.path?.german || entry?.path?.spanish) {
      const decided = history.leaguePathView(entry.path, true);
      assert.deepEqual(row.clubCupRun.qualifying, entry.path);
      assert.equal(row.clubCupRun.qualified, decided.through);
      assert.equal(c.qualifyingPath, undefined);
      console.log('Automatic qualifier', first, year, entry.rank, decided.rounds[0][0].teams, decided.winners);
    }
    if (germany && year < 2026) {
      const bracket = history.readPokalBracket(row);
      assert.equal(bracket?.length, 6);
      assert.equal(bracket[5][0].winner, c.phone.world.cups.Bundesliga);
      savedCups.set(year, row.cupRun);
      if (recordPokal) {
        const player = history.readPokalPlayer(row);
        assert.ok(player, year + ' individual cup record');
        savedPlayers.set(year, JSON.stringify(player));
      } else assert.equal(row.pokalPlayer, undefined);
    } else assert.equal(row.cupRun?.pokal, undefined);
    archive.push(row.playedLeague);
    for (let i = 0; i < 25 && c.phase !== 'playing'; i++) {
      seed(233 + i);
      c = reload(review(c));
    }
    assert.equal(c.phase, 'playing');
    const size = saves.serializeSoccerCareerSave(c, 1).length;
    peak = Math.max(peak, size);
    console.log('Continuous', first, year, c.currentClub, row.leagueFinish, size);
  }
  for (const ledger of archive) {
    assert.deepEqual(E.readCareerPlayedLeague(c.seasons.find(s => s.year === ledger.year)), ledger);
  }
  const raw = saves.serializeSoccerCareerSave(c, 1);
  if (germany) {
    let openings = 0, titles = 0;
    for (const row of c.seasons) {
      if (!row.germanSupercup) continue;
      const match = history.readGermanSupercup(row);
      assert.ok(match, row.year + ' German Supercup record');
      assert.equal(match.eventYear, row.year);
      const qualifier = c.seasons.find(s => s.year === row.year - 1);
      assert.equal(qualifier.cupRun.pokal.champion, match.qualification.cupWinner);
      assert.equal(qualifier.playedLeague.edition, match.qualification.historical.edition);
      const opening = history.savedSeasonCompetitions(c, row).find(comp => comp.id === 'german-supercup');
      assert.equal(opening.matches.length, 1);
      const annual = history.careerOpeningAnnualStats(row);
      for (const key of ['apps', 'goals', 'assists', 'cleanSheets']) {
        assert.equal(row[key], annual[key] + match.player[key] + (row.clubWorldCup?.[key] ?? 0));
      }
      if (row.clubWorldCup) console.log('Both tournaments', first, annual.apps, match.player.apps, row.clubWorldCup.apps, row.apps,
        annual.rating, row.clubWorldCup.annualRating, row.rating);
      if (match.player.title) titles++;
      openings++;
    }
    assert.ok(openings > 0);
    assert.equal(history.countGermanSupercups(c.seasons), titles);
    console.log('Supercup archive', first, openings, titles);
    assert.equal(savedCups.size, archive.length - 1);
    let matches = 0;
    for (const [year, original] of savedCups) {
      const row = c.seasons.find(s => s.year === year);
      assert.deepEqual(row.cupRun, original);
      assert.equal(history.readPokalBracket(row)?.flat().length, 63);
      const cup = history.savedSeasonCompetitions(c, row).find(comp => comp.id === 'domestic');
      assert.equal(cup.matches.length, original.stages.length);
      if (recordPokal) {
        assert.equal(JSON.stringify(history.readPokalPlayer(row)), savedPlayers.get(year));
        assert.equal(cup.pokalTotals.apps, cup.matches.filter(g => g.pokalAppearance.onAt > 0).length);
      }
      for (const [i, game] of cup.matches.entries()) {
        const steps = history.savedCupSteps(c, row, cup, i);
        assert.equal(steps[0]?.label, 'Kickoff');
        assert.deepEqual(steps.filter(m => !m.shootout).at(-1).score, [game.goalsFor, game.goalsAgainst]);
        matches++;
      }
    }
    assert.equal(saves.serializeSoccerCareerSave(c, 1), raw);
    if (playCup) assert.deepEqual([savedCups.size, matches, openings, titles],
      first === 2007 ? [19, 69, 5, 1] : first === 2012 ? [13, 46, 1, 0] : [8, 28, 2, 0]);
    console.log('DFB-Pokal archive', first, savedCups.size, matches);
  }
  // Read an early replay with the whole later career still attached.
  for (const index of [0, archive.length - 2, archive.length - 1]) {
    const game = history.playedLeagueView(archive[index]);
    const rows = history.leagueMeetings(game, c.seasons);
    if (france) assert.equal(rows.length, archive.slice(0, index + 1).reduce((n, r) => n + frenchRounds(r.year, employer), 0));
    else assert.equal(rows.length, rounds * (index + 1));
    if (playCup && first === 2007) {
      assert.ok(rows.every(r => r.year <= game.year));
      assert.equal(rows.filter(r => r.year === 2017).length, game.year >= 2017 ? 34 : 0);
    } else assert.ok(rows.every(r => r.year <= game.year && r.year !== 2017));
    const ordered = rows.map(r => r.year * 100 + r.matchday);
    assert.deepEqual(ordered.slice().sort((a, b) => b - a), ordered);
    assert.equal(new Set(ordered).size, rows.length);
    const rivalry = history.meetingRecord(rows, france ? 'Marseille' : spain ? 'Barcelona' : germany ? 'Dortmund' : 'Manchester United');
    const expected = archive.slice(0, index + 1).flatMap(ledger => {
      const view = history.playedLeagueView(ledger);
      return view.rounds.flatMap(round => round.matches.filter(m =>
        [m.home, m.away].includes(view.club) && [m.home, m.away].some(name => france ? name === 'Marseille' : spain ? name === 'Barcelona' : germany ? name === 'Dortmund' : name === 'Manchester United' || name === 'Man United')));
    });
    assert.equal(rivalry.rows.length, expected.length);
    assert.equal(rivalry.appearances, expected.filter(m => m.appearance).length);
    assert.equal(rivalry.goals, expected.flatMap(m => m.goals).filter(event => event.credit === 'player').length);
    assert.equal(rivalry.assists, expected.flatMap(m => m.goals).filter(event => event.credit === 'assist').length);
    console.log('Saved meetings through', game.year, rows.length, rivalry.rows.length, france ? 'against Marseille' : spain ? 'against Barcelona' : germany ? 'against Dortmund' : 'against United');
  }
  assert.equal(saves.serializeSoccerCareerSave(c, 1), raw);
  if (playCup && first === 2007) {
    assert.deepEqual(injuries, []);
    assert.equal(c.seasons.find(r => r.year === 2017).leagueFinish, 2);
  } else assert.deepEqual(injuries, [2017]);
  // Keep the original test's coarse era label alongside the actual creator value.
  // The era is part of the career seed, so they reach the prompt at different ages.
  // With reconciled cup credits, the 2007 starter reaches 80 OVR in
  // 2023, ten below his peak of 90. The legacy path keeps its 2025 check.
  if (playCup) assert.deepEqual(continued, first === 2007 ? [2024] : []);
  else if (recordPokal) assert.deepEqual(continued, first === 2007 ? [2023] : []);
  else if (germany) assert.deepEqual(continued, first === 2007 ? [2025] : []);
  else if (spain) assert.deepEqual(continued, first === 2007 ? [2024] : []);
  else if (compactEra) assert.deepEqual(continued, [2024]);
  else assert.deepEqual(continued, first === 2007 ? [2023] : []);
  if (playCup && first === 2007) assert.equal(archive.length, 20);
  else assert.equal(archive.length, 2026 - first);
  console.log('Continuous archive', archive.length, peak, reads - initialReads);
}

try {
  Date.now = () => 1800000000000;
  if (france && process.argv.includes('--browser')) {
    const signed = opening(2019);
    seed(1388345438);
    const [closed, result] = play(reload(E.advanceProSeason(signed, clubs, true, false, false, true)));
    const week = result.rounds.find(r => r.matches.some(m => m.date === '2020-01-15')).round;
    Math.random = previous;
    Date.now = clock;
    const { frenchSeasonBrowser } = await import('./frenchSeasonBrowser.mjs');
    await frenchSeasonBrowser('soccerCareerSave', saves.serializeSoccerCareerSave(closed, 1), week);
  } else if (process.argv.includes('--pokal-playable')) {
    assert.ok(germany);
    console.log('Additional careers with playable DFB-Pokal ties');
    for (const first of [2007, 2012, 2017]) spanningCareer(first, false, true, true);
  } else if (process.argv.includes('--pokal-player')) {
    assert.ok(germany);
    console.log('Additional careers with individual DFB-Pokal records');
    for (const first of [2007, 2012, 2017]) spanningCareer(first, false, true);
  } else if (process.argv.includes('--qualifier')) {
    assert.ok(germany || spain);
    const career = spain ? check(2008, 1388345444) : check(2008);
    const entry = history.clubCupEntry(career, 2009, history.currentCupClub(career));
    console.log(employer, entry.reason, entry.rank);
    if (spain) assert.equal(entry.path?.spanish, 4);
    else assert.equal(entry.path?.german, 1);
    if (process.argv.includes('--browser')) await playQualifier(career);
  } else {
    for (let y = 2005; y <= 2025; y++) check(y);
    console.log(france ? '21 fields, 414 ranks, 7657 fixtures, 21 summers' : germany ? '21 fields, 378 ranks, 6426 fixtures, 21 summers' : '21 fields, 420 ranks, 7980 fixtures, 21 summers', { reads, maximum });
    if (france) spanningCareer(2017);
    else {
      for (const first of [2007, 2012, 2017]) spanningCareer(first);
      if (!germany && !spain) spanningCareer(2007, true);
    }
  }
} finally {
  Date.now = clock;
  Math.random = previous;
}
