/**
 * Plays Soccer Career’s 2026/27 Championship from the offer through all 46
 * rounds, the held play-offs, reloads, and the saved season's replay.
 * Serve the complete build with hostLikeServer, or pass a loopback BASE.
 * CHAMPIONSHIP_CONTROL=legacy runs the same career without its opt-in marker.
 * SOCCER_RECOVERY_NOTICE_CONTROL=fixed restores the blocking placement for the legacy arm.
 * CHAMPIONSHIP_CONTROL=missing-event deletes the first committed event and must fail its check.
 * CHAMPIONSHIP_CONTROL=missing-playoff-event does the same for the first settled play-off.
 * CHAMPIONSHIP_CONTROL=zero-minutes replaces the first positive rendered total with zero and must fail its check.
 * CHAMPIONSHIP_CONTROL=zero-starts replaces the archived start count with zero and must fail its check.
 * CHAMPIONSHIP_CONTROL=zero-playoff-minutes replaces only the archived play-off minutes.
 * No requests leave the local test server.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import lz from 'lz-string';
import pw from './lib/playwrightLoader.mjs';
import { answerConsent } from './lib/answerConsent.mjs';
import { fixtureFlagImages } from './lib/fixtureFlagImages.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.PORT || 4589);
const base = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
const control = process.env.CHAMPIONSHIP_CONTROL || '';
assert(['', 'legacy', 'missing-event', 'missing-playoff-event', 'zero-minutes', 'zero-starts', 'zero-playoff-minutes'].includes(control), 'Unknown CHAMPIONSHIP_CONTROL');
const noticeControl = process.env.SOCCER_RECOVERY_NOTICE_CONTROL;
assert(noticeControl === undefined || (noticeControl === 'fixed' && control === 'legacy'), 'The fixed notice control requires the legacy arm.');
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'use a loopback build or Vite server');
const viewport = { width: Number(process.env.WIDTH || 390), height: Number(process.env.HEIGHT || 844) };
const optIn = 'played-championship-2026-27-v1';
const rules = 'championship-promotion-2026-27-v1';
const club = 'Wolves';
const year = 2026;
const rounds = 46;
const saveKey = 'soccerCareerSave';
const league = '[data-soccer-played-league]';
const playoffs = '[data-played-championship-playoff]';
const finish = '[data-played-league-finish]';
const read = name => JSON.parse(readFileSync(path.join(root, name), 'utf8'));
const capture = read('scripts/data/careerLeagueWorldSaves1100.json').saves.find(save => save.id === 'cha');
const firstYouth = capture?.state.seasons.find(season => season.year === year - 1 && season.type === 'youth');
assert(firstYouth && capture.state.phase === 'playing', 'the captured career no longer supplies the starting state');
const career = {
  ...capture.state, currentClub: club, currentClubCountry: 'England', currentClubTier: 3,
  currentClubColor: '#FDB913', currentLeague: 'Championship', seasons: [firstYouth], awards: [], events: [],
  phone: undefined, leagueWorld: undefined, lastUCLResult: undefined, pendingSummary: null,
  championshipPromotionRules: rules, playedChampionship: control === 'legacy' ? undefined : optIn,
};

const fixtureReceipt = read('scripts/data/clubManagerChampionshipFixtures2026.receipt.json');
const source = fixtureReceipt.sources[fixtureReceipt.orderSource];
const named = name => source.nameNormalization[name] ?? name;
const scheduled = round => source.rows.filter(row => row.round === round).map(row => [named(row.home), named(row.away)]);
assert.equal(source.rows.length, 552);
assert.deepEqual(scheduled(1).find(pair => pair.includes(club)), [club, 'Blackburn Rovers']);
assert.deepEqual(scheduled(46).find(pair => pair.includes(club)), ['Derby County', club]);

let checks = 0;
let droppedEventId;
let droppedEventRound;
let noticeIntercepted = false;
let zeroedMinutes;
let zeroedStarts;
let zeroedPlayoffMinutes;
const missingEvent = round => `missing persisted match event for matchday ${round}`;
const unreachableNextSeason = 'Next Season must remain reachable while the older save is offered';
const incorrectMinutes = 'League minutes must equal the sum of settled appearances';
const incorrectStarts = 'League starts must equal the saved starting appearances';
const incorrectPlayoffMinutes = 'Play-off minutes must equal the saved playing windows';
function check(label, checkResult) {
  assert.ok(checkResult, label);
  checks++;
  console.log(`ok ${label}`);
}

function unpack(raw) {
  assert.ok(raw, 'Career save is missing from localStorage');
  const value = JSON.parse(raw);
  if (value.seasons?.format === 'lz-string-utf16-career') return JSON.parse(lz.decompressFromUTF16(value.seasons.data));
  if (value.seasons?.format === 'lz-string-utf16') value.seasons = JSON.parse(lz.decompressFromUTF16(value.seasons.data));
  return value;
}
const bytes = page => page.evaluate(key => localStorage.getItem(key), saveKey);
async function commit(page, button) {
  const previous = await bytes(page);
  await button.click();
  await page.waitForFunction(([key, prior]) => localStorage.getItem(key) !== prior, [saveKey, previous]);
  return unpack(await bytes(page));
}
const ofRound = round => `[aria-label="Matchday ${round} fixtures"] [data-played-league-fixture]`;
const minutesIn = ledger => ledger.rounds.reduce((total, { appearance }) => (
  total + (appearance ? appearance.offAt - appearance.onAt : 0)
), 0);
const startsIn = ledger => ledger.rounds.filter(({ appearance }) => appearance?.onAt === 1).length;

async function checkMinutes(panel, expected, page) {
  const label = panel.getByRole('region', { name: 'Matchday', exact: true }).getByText('Minutes played', { exact: true });
  const value = label.locator('..').locator('dd');
  await value.filter({ hasText: new RegExp(`^${expected}$`) }).waitFor();
  if (control === 'zero-minutes' && expected > 0 && !zeroedMinutes) {
    assert.equal(await value.innerText(), String(expected), 'the control needs the correct positive value before changing it');
    const original = await bytes(page);
    await value.evaluate(cell => { cell.textContent = '0'; });
    assert.equal(await bytes(page), original, 'the control must keep the settled save bytes');
    assert.equal(await value.innerText(), '0', 'the control must actually display zero minutes');
    zeroedMinutes = expected;
  }
  assert.equal(await value.innerText(), String(expected), incorrectMinutes);
}

async function checkStarts(panel, expected, page) {
  const value = panel.getByRole('region', { name: 'Matchday', exact: true }).getByText('Starts', { exact: true }).locator('..').locator('dd');
  await value.filter({ hasText: new RegExp(`^${expected}$`) }).waitFor();
  if (control === 'zero-starts' && await panel.getAttribute('data-soccer-played-league') === 'archive') {
    assert(expected > 0 && await value.innerText() === String(expected), 'The archived starts control needs its original positive value');
    const original = await bytes(page);
    await value.evaluate(cell => { cell.textContent = '0'; });
    assert.equal(await value.innerText(), '0', 'The starts control actually changed the visible total');
    assert.equal(await bytes(page), original, 'The starts control preserved the archive bytes');
    zeroedStarts = expected;
  }
  assert.equal(await value.innerText(), String(expected), incorrectStarts);
}

async function playedSeasonReaders() {
  const { outputFiles } = await build({
    stdin: { contents: "export { readPendingPlayedLeague, readCareerPlayedLeagueView } from './src/lib/soccerCareerEngine';",
      resolveDir: root }, tsconfig: path.join(root, 'tsconfig.app.json'),
    platform: 'node', bundle: true, write: false, format: 'esm',
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
}

function ownPlayoffParticipation(view, decisions) {
  const fixtures = view?.championshipPlayoff?.fixtures;
  assert(Array.isArray(fixtures), 'The played stage must reopen from the career receipt');
  const owned = fixtures.filter(match => match.player);
  assert.equal(owned.length, decisions, 'Every accepted play-off choice must settle one club fixture');
  if (!owned.length) return null;
  return {
    starts: owned.filter(match => match.appearance?.onAt === 1).length,
    minutes: owned.reduce((total, { appearance, player }) => {
      const played = appearance ? appearance.offAt - appearance.onAt : 0;
      assert.equal(played, player.minutes, 'The individual play-off line must match its playing window');
      return total + played;
    }, 0),
  };
}

async function checkPlayoffParticipation(panel, expected, page, archived = false) {
  const totals = panel.locator('[data-played-championship-participation]');
  if (!expected) {
    assert.equal(await totals.count(), 0, 'A held preview must not show settled participation');
    return;
  }
  const starts = totals.getByText('Play-off starts', { exact: true }).locator('..').locator('dd');
  const minutes = totals.getByText('Play-off minutes played', { exact: true }).locator('..').locator('dd');
  await minutes.filter({ hasText: new RegExp(`^${expected.minutes}$`) }).waitFor();
  if (archived && control === 'zero-playoff-minutes') {
    assert(expected.minutes > 0 && await minutes.innerText() === String(expected.minutes), 'The control needs the original positive play-off minutes');
    const original = await bytes(page);
    await minutes.evaluate(cell => { cell.textContent = '0'; });
    assert.equal(await minutes.innerText(), '0', 'The control must change the visible play-off minutes');
    assert.equal(await bytes(page), original, 'The control must preserve the settled save');
    zeroedPlayoffMinutes = expected.minutes;
  }
  assert.equal(await starts.innerText(), String(expected.starts), 'Play-off starts must equal the saved starting appearances');
  assert.equal(await minutes.innerText(), String(expected.minutes), incorrectPlayoffMinutes);
}

async function displayedRound(panel, round, played) {
  await panel.getByRole('button', { name: 'Fixtures', exact: true }).click();
  const picker = panel.locator('[data-played-league-round]');
  assert.equal(await picker.locator('option').count(), rounds);
  await picker.selectOption(String(round));
  const cells = await panel.locator(ofRound(round)).evaluateAll(rows =>
    rows.map(row => Array.from(row.querySelectorAll(':scope > :first-child > span'), span => span.textContent.trim())));
  assert.deepEqual(cells.map(([home, , away]) => [home, away].join('|')).sort(), scheduled(round).map(pair => pair.join('|')).sort());
  assert.ok(cells.every(([, score]) => played ? /^\d+-\d+$/.test(score) : score === 'v'), `wrong score state at matchday ${round}`);
  return cells;
}

function outcome(match) {
  const [home, away] = totalScore(match);
  const [homePens, awayPens] = match.penalties ?? [0, 0];
  assert.ok(home !== away || homePens !== awayPens, 'the play-off final must have a winner');
  return home > away || (home === away && homePens > awayPens) ? match.home : match.away;
}
const totalScore = match => match.regulation.map((goals, side) => goals + (match.extraTime?.[side] ?? 0));
const fixtureKey = ({ stage, leg, home, score, away }) => JSON.stringify([stage, leg ?? null, home, score, away]);

function checkMatchEvents(state, expected, worldId) {
  const archive = state.playedMatchArchive;
  assert.equal(archive?.worldId, worldId, 'played match worlds changed between saves');
  for (const { fixture, edition, command } of expected) {
    const scope = `${worldId}:championship:${year}:${edition}`;
    const id = `${scope}:match:${fixture.id}`;
    const event = archive.events.find(row => row.id === id);
    assert.ok(event, missingEvent(fixture.round));
    assert.deepEqual(event, {
      kind: 'MatchCompleted', version: 1, id, worldId,
      actor: { kind: 'athlete', id: `${worldId}:athlete` }, subject: { kind: 'match', id: fixture.id },
      timestamp: { season: year, round: fixture.round, date: fixture.date },
      source: { adapter: 'soccer-career-played-league', edition, rulesetVersion: 'championship-played-2026-v1',
        commandId: `${scope}:${command.id}`, action: command.action },
      references: { homeClub: fixture.home.toLowerCase(), awayClub: fixture.away.toLowerCase() },
      payload: { ...fixture, kind: 'MatchCompleted', version: 1, edition: { sport: 'soccer', competition: 'championship', startYear: year, worldId } },
    }, `matchday ${fixture.round} event differs from the simulated fixture`);
  }
  assert.equal(archive.events.length, expected.length, 'only one event per settled club fixture belongs in the archive');
}

async function run(page) {
  const target = new URL('/soccer-career', base).href;
  await page.goto(target, { waitUntil: 'domcontentloaded' });
  await answerConsent(page, { wait: 6000 });
  await page.getByRole('button', { name: 'Career saves', exact: true }).waitFor();
  await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
  const start = page.locator('[data-played-league-start]');
  if (control === 'legacy') {
    const next = page.getByRole('button', { name: 'Next Season', exact: true });
    await next.waitFor();
    check('older Wolves career keeps the ordinary season action', await start.count() === 0
      && !unpack(await bytes(page)).playedChampionship);
    const keptAside = page.getByRole('region', { name: 'Your kept aside save' });
    await keptAside.waitFor({ state: 'visible' });
    check('kept-aside offer mounts inline after the season controls without moving the page', await keptAside.evaluate(offer => (
      offer.parentElement?.hasAttribute('data-career-save-notice')
      && offer.parentElement.previousElementSibling?.hasAttribute('data-career-action-bar')
      && getComputedStyle(offer).position === 'static' && scrollY === 0
    )));
    const original = JSON.stringify(career);
    const backup = await page.evaluate(([key, raw]) => Object.keys(localStorage).find(candidate => (
      candidate.startsWith(`${key}.broken-`) && localStorage.getItem(candidate) === raw
    )), [saveKey, original]);
    assert.ok(backup, 'migration did not retain the exact older save');
    if (noticeControl === 'fixed') {
      await keptAside.evaluate(offer => Object.assign(offer.style, { position: 'fixed', bottom: '16px', left: '16px', right: '16px', zIndex: '45' }));
      assert.equal(await keptAside.evaluate(offer => getComputedStyle(offer).position), 'fixed');
    }
    const hit = await next.evaluate(button => {
      const box = button.getBoundingClientRect();
      const target = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return { reachable: button.contains(target), intercepted: Boolean(target?.closest('[data-dukb-set-aside]')) };
    });
    noticeIntercepted = hit.intercepted;
    assert.ok(hit.reachable, unreachableNextSeason);
    await keptAside.getByRole('button', { name: 'Put that save back', exact: true }).click({ trial: true });
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForFunction(() => scrollY === 0);
    const beforeSeason = unpack(await bytes(page));
    const afterSeason = await commit(page, next);
    check('the legacy fast season never assigns played match archive metadata',
      afterSeason.seasons.length === beforeSeason.seasons.length + 1
      && beforeSeason.playedMatchArchive === undefined && afterSeason.playedMatchArchive === undefined);
    check('playing the season keeps the recovery offer and exact original save', await keptAside.isVisible()
      && await page.evaluate(key => localStorage.getItem(key), backup) === original);
    return;
  }
  await start.waitFor();
  check('eligible Wolves career offers Play the Championship season', await page.getByRole('heading', { name: 'Play the Championship season', exact: true }).isVisible());
  let state = await commit(page, start);
  let held = state.pendingPlayedLeague;
  const active = page.locator(`${league}:visible`);
  await active.getByText('Championship · 2026/27', { exact: true }).waitFor();
  check('opening saves the 24-club division with 46 matchdays', held?.ledger?.league === 'Championship'
    && held.ledger.year === year && held.ledger.club === club && held.ledger.members.length === 24
    && held.ledger.rounds.length === 0 && await active.getByText('0 of 46 matchdays played', { exact: true }).isVisible());
  check('opening a scheduled league has no settled event archive', state.playedMatchArchive === undefined);
  const firstScheduled = await displayedRound(active, 1, false);
  const lastScheduled = await displayedRound(active, 46, false);
  check('both endpoint rounds match the 12 scheduled fixtures and venues in the source receipt',
    firstScheduled.length === 12 && lastScheduled.length === 12);
  await active.getByRole('button', { name: 'Matchday', exact: true }).click();
  await checkMinutes(active, 0, page);

  const expected = [];
  let worldId;
  for (let round = 1; round <= rounds; round++) {
    const advance = active.locator('[data-played-league-advance]');
    const date = await active.locator('p', { hasText: 'Simulated date' }).locator('time').getAttribute('datetime');
    assert.match(date ?? '', /^\d{4}-\d{2}-\d{2}$/, `missing simulated date for matchday ${round}`);
    state = await commit(page, advance);
    held = state.pendingPlayedLeague;
    let action = 'round';
    let actionId = '';
    if (held.ledger.pending) {
      action = held.ledger.pending.kind === 'defense' ? 'defense' : 'goal';
      actionId = `:${held.ledger.pending.id}`;
      state = await commit(page, active.locator('[data-played-league-simulate]'));
      held = state.pendingPlayedLeague;
    }
    assert.equal(held.ledger.rounds.length, round, `matchday ${round} did not save exactly once`);
    assert.equal(held.ledger.rounds.at(-1).scores.length, 12, `wrong number of scores on matchday ${round}`);
    await checkMinutes(active, minutesIn(held.ledger), page);
    const pairs = scheduled(round);
    const own = pairs.findIndex(pair => pair.includes(club));
    assert.ok(own >= 0, `missing club fixture for matchday ${round}`);
    const [home, away] = pairs[own];
    const [homeScore, awayScore] = held.ledger.rounds.at(-1).scores[own];
    const result = active.locator('[data-played-league-result]');
    assert.equal(await result.getAttribute('aria-label'), `${home} ${homeScore}-${awayScore} ${away} at full time`);
    const edition = held.ledger.edition;
    expected.push({ fixture: { id: `${edition}-week-${round}-${own}`, stage: 'regular', round, date, home, away, homeScore, awayScore },
      edition, command: { id: `after-${round - 1}:${action}${actionId}`, action } });
    if (round === 1) {
      worldId = state.playedMatchArchive?.worldId;
      assert.ok(typeof worldId === 'string' && worldId.length > 0, 'the first settled fixture must have a saved world ID');
      checkMatchEvents(state, expected, worldId);
      if (control === 'missing-event') {
        const original = state.playedMatchArchive;
        const dropped = original.events[0];
        assert.equal(dropped.payload.id, expected[0].fixture.id, 'control must remove the real committed event');
        const damaged = { ...state, playedMatchArchive: { ...original, events: original.events.slice(1) } };
        await page.evaluate(([key, value]) => localStorage.setItem(key, value), [saveKey, JSON.stringify(damaged)]);
        state = unpack(await bytes(page));
        assert.equal(state.playedMatchArchive.events.length, original.events.length - 1, 'control did not change the saved archive');
        assert.deepEqual(state.pendingPlayedLeague.ledger.rounds, held.ledger.rounds, 'control must keep the completed score');
        droppedEventId = dropped.id;
        droppedEventRound = round;
      }
    }
    checkMatchEvents(state, expected, worldId);
    if (round === 1) {
      const score = await active.locator('[data-played-league-result]').getAttribute('aria-label');
      const firstBytes = await bytes(page);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await active.getByText('1 of 46 matchdays played', { exact: true }).waitFor();
      check('reload preserves the first result and the exact active save', await bytes(page) === firstBytes
        && await active.locator('[data-played-league-result]').getAttribute('aria-label') === score);
      await checkMinutes(active, minutesIn(held.ledger), page);
      const upcoming = scheduled(2).find(pair => pair.includes(club)).find(team => team !== club);
      const past = pairs.findIndex(pair => pair.includes(upcoming));
      const [firstHome, firstAway] = held.ledger.rounds[0].scores[past];
      const side = pairs[past][0] === upcoming ? firstHome - firstAway : firstAway - firstHome;
      const record = side > 0 ? '1 win, 0 draws, 0 losses' : side < 0 ? '0 wins, 0 draws, 1 loss' : '0 wins, 1 draw, 0 losses';
      check('next opponent record comes from its actual saved match', await active.locator('[data-simulation-opponent-record]').innerText()
        === `League record · ${record}`);
    }
  }
  check('all 46 events reconcile to the committed club fixture scores and simulated dates', expected.length === rounds);
  const leagueMinutes = minutesIn(held.ledger);
  const leagueStarts = startsIn(held.ledger);
  check('the played minutes counter reconciles to each of the 46 saves', leagueMinutes > 0);

  const tiebreak = active.locator('[data-played-league-tiebreak]');
  for (let count = 0; await tiebreak.isVisible(); count++) {
    assert.ok(count < 24, 'neutral table playoffs never settled');
    state = await commit(page, tiebreak);
  }
  const finalTable = active.locator('[data-played-league-table-club]');
  await active.getByRole('button', { name: 'Table', exact: true }).click();
  const rankings = await finalTable.evaluateAll(rows => rows.map(row => [row.dataset.playedLeagueTableClub, row.cells[2].textContent.trim()]));
  check('final table has 24 named clubs with 46 games each', rankings.length === 24
    && new Set(rankings.map(([name]) => name)).size === 24 && rankings.every(([, played]) => played === '46'));
  const shownFirst = await displayedRound(active, 1, true);
  const shownLast = await displayedRound(active, 46, true);
  await active.getByRole('button', { name: 'Matchday', exact: true }).click();

  const playoff = active.locator(playoffs);
  const balanced = playoff.locator('[data-played-championship-choice="balanced"]');
  const positive = playoff.locator('[data-played-championship-choice="positive"]');
  await playoff.waitFor();
  await balanced.waitFor();
  const readers = await playedSeasonReaders();
  await checkPlayoffParticipation(playoff, ownPlayoffParticipation(readers.readPendingPlayedLeague(state), 0), page);
  const opponent = playoff.locator('[data-played-book-panel="playoff-opponent"]');
  await opponent.locator(':scope > summary').click();
  await opponent.locator('[data-played-book-preview]').waitFor();
  check('held play-off shows an opponent preview with a starting XI',
    await opponent.locator('[data-played-book-role="starter"]').count() === 11);
  await opponent.locator(':scope > summary').click();
  await opponent.locator('[data-played-book-preview]').waitFor({ state: 'hidden' });
  const preReload = await bytes(page);
  const beforeText = await playoff.innerText();
  assert.equal(await active.locator(finish).count(), 0, 'finish is available before a held play-off is resolved');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await balanced.waitFor();
  check('reload retains the exact held play-off state', await bytes(page) === preReload && await playoff.innerText() === beforeText);
  let choices = 0;
  let playedPositive = false;
  while (await balanced.isVisible()) {
    assert.ok(choices < 4, 'the play-offs never settled');
    await opponent.locator(':scope > summary').click();
    const preview = opponent.locator('[data-played-book-preview]');
    await preview.waitFor();
    const id = await preview.getAttribute('data-played-book-preview');
    const date = await preview.locator('time').first().getAttribute('datetime');
    await opponent.locator(':scope > summary').click();
    const attack = !playedPositive && await positive.isVisible();
    state = await commit(page, attack ? positive : balanced);
    choices++;
    playedPositive ||= attack;
    const actions = state.pendingPlayedLeague?.championshipPlayoff;
    assert.equal(actions?.length, choices, 'each input must save exactly one play-off decision');
    assert.deepEqual(actions.at(-1), { id, choice: attack ? 'positive' : 'balanced' });
    await checkMinutes(active, leagueMinutes, page);
    await checkStarts(active, leagueStarts, page);
    const ownRow = playoff.locator('[data-played-championship-fixture]').filter({ hasText: club }).nth(choices - 1);
    await ownRow.waitFor();
    const [stage, score] = await ownRow.locator(':scope > p').allTextContents();
    const round = ({ Eliminator: 47, 'Semi-final, first leg': 48, 'Semi-final, second leg': 49, 'Final at Wembley': 50 })[stage];
    const scoreParts = score.match(/^(.+) (\d+)-(\d+) (.+)$/);
    assert.ok(round && scoreParts && id && date, 'the accepted play-off must have a round, fixture, date and goals');
    const [, home, homeGoals, awayGoals, away] = scoreParts;
    const action = 'championship-playoff';
    expected.push({ fixture: { id, stage: 'postseason', round, date, home, away, homeScore: +homeGoals, awayScore: +awayGoals },
      edition: state.pendingPlayedLeague.ledger.edition, command: { id: `after-${rounds}:${action}:${id}`, action } });
    if (control === 'missing-playoff-event' && choices === 1) {
      const original = state.playedMatchArchive;
      const dropped = original.events.at(-1);
      assert.equal(dropped.payload.id, id, 'control did not target the real play-off fixture');
      const damaged = { ...state, playedMatchArchive: { ...original, events: original.events.slice(0, -1) } };
      await page.evaluate(([key, value]) => localStorage.setItem(key, value), [saveKey, JSON.stringify(damaged)]);
      state = unpack(await bytes(page));
      assert.equal(state.playedMatchArchive.events.length, original.events.length - 1);
      assert.deepEqual(state.pendingPlayedLeague.championshipPlayoff, actions, 'control must keep the played decision');
      droppedEventId = dropped.id;
      droppedEventRound = round;
    }
    checkMatchEvents(state, expected, worldId);
    await checkPlayoffParticipation(playoff, ownPlayoffParticipation(readers.readPendingPlayedLeague(state), choices), page);
    if (choices === 1 && await balanced.isVisible()) {
      const afterChoice = await bytes(page);
      const progressed = await playoff.innerText();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await balanced.waitFor();
      check('reload retains the recorded choice and next play-off fixture',
        await bytes(page) === afterChoice && await playoff.innerText() === progressed);
    }
  }
  check('player completes a play-off fixture and the live bracket shows all seven results', playedPositive
    && await playoff.locator('[data-played-championship-fixture]').count() === 7);
  check('each accepted club play-off has one event with the report date and goals', expected.length === rounds + choices);
  const liveResults = await playoff.locator('[data-played-championship-fixture]').allTextContents();
  const liveBook = playoff.locator('[data-played-book-panel="playoff-report"]').first();
  await liveBook.locator(':scope > summary').click();
  const liveReport = liveBook.locator('[data-played-book-report]');
  await liveReport.waitFor();
  const bookText = await liveReport.innerText();
  check('play-off match report lists both team sheets and recorded goals',
    await liveReport.locator('[data-played-book-panel="team-sheet"]').count() === 2
    && await liveReport.getByRole('region', { name: 'Goals', exact: true }).isVisible());
  const savedPlayoff = state.pendingPlayedLeague?.championshipPlayoff;
  const finalLedger = state.pendingPlayedLeague?.ledger;
  const liveParticipation = ownPlayoffParticipation(readers.readPendingPlayedLeague(state), choices);
  check('46 played rounds contain all 552 saved fixture results', finalLedger?.rounds.length === rounds
    && finalLedger.rounds.reduce((total, matchday) => total + matchday.scores.length, 0) === 552);
  state = await commit(page, active.locator(finish));
  checkMatchEvents(state, expected, worldId);
  const row = state.seasons.at(-1);
  assert.equal(state.seasons.length, career.seasons.length + 1, 'finish appended more than one season');
  assert.equal(row.year, year);
  assert.equal(row.club, club);
  assert.equal(row.leagueFinish, rankings.findIndex(([name]) => name === club) + 1);
  assert.deepEqual(row.playedLeague, finalLedger);
  assert.deepEqual(row.playedChampionshipPlayoff, savedPlayoff);
  assert.equal(state.pendingPlayedLeague, undefined);
  const receipt = row.leagueWorld?.englishPromotion;
  assert.equal(receipt?.rules, rules, 'the finish discarded the six-team play-off receipt');
  assert.deepEqual(receipt.automatic, rankings.slice(0, 2).map(([name]) => name));
  assert.deepEqual(receipt.seeds, rankings.slice(2, 8).map(([name]) => name));
  assert.equal(receipt.fixtures.filter(match => match.stage === 'eliminator').length, 2);
  assert.equal(receipt.fixtures.filter(match => match.stage === 'semi').length, 4);
  assert.equal(receipt.fixtures.filter(match => match.stage === 'final').length, 1);
  const winner = outcome(receipt.fixtures.find(match => match.stage === 'final'));
  assert.deepEqual(row.leagueWorld.movements.map(move => move.club), [...receipt.automatic, winner]);
  check('settlement archives the same ledger and moves exactly the top two and the play-off winner', true);

  const archivedBytes = await bytes(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-open-season-replays]').click();
  await page.locator('[data-replay-row]').filter({ hasText: '2026/27' }).click();
  const archive = page.locator('[data-soccer-played-league="archive"]');
  await archive.waitFor();
  assert.deepEqual(await displayedRound(archive, 1, true), shownFirst, 'opening results changed in the archive');
  assert.deepEqual(await displayedRound(archive, 46, true), shownLast, 'closing results changed in the archive');
  assert.deepEqual(await archive.locator(`${playoffs} [data-played-championship-fixture]`).allTextContents(),
    liveResults, 'play-off scores and player contributions changed in the matchday archive');
  const archiveParticipation = ownPlayoffParticipation(readers.readCareerPlayedLeagueView(row), choices);
  assert.deepEqual(archiveParticipation, liveParticipation);
  await checkPlayoffParticipation(archive.locator(playoffs), archiveParticipation, page, true);
  check(`replay keeps ${archiveParticipation.starts} play-off starts and ${archiveParticipation.minutes} play-off minutes from the accepted fixtures`,
    await bytes(page) === archivedBytes);
  const archivedBook = archive.locator('[data-played-book-panel="playoff-report"]').first();
  await archivedBook.locator(':scope > summary').click();
  const archivedReport = archivedBook.locator('[data-played-book-report]');
  await archivedReport.waitFor();
  check('archive preserves the full match report and both teams', await archivedReport.innerText() === bookText);
  await archive.getByRole('button', { name: 'Matchday', exact: true }).click();
  await checkMinutes(archive, leagueMinutes, page);
  check(`replay shows the original ${leagueMinutes} league minutes after the play-offs`, await bytes(page) === archivedBytes);
  await checkStarts(archive, leagueStarts, page);
  check(`replay keeps the original ${leagueStarts} league starts after the play-offs`, await bytes(page) === archivedBytes);
  await archive.getByRole('button', { name: 'Table', exact: true }).click();
  const bracket = archive.locator('[data-championship-bracket]');
  await bracket.locator(':scope > summary').click();
  const matches = await bracket.locator('[data-championship-match]').evaluateAll(rows => rows.map(row => {
    const score = row.querySelector('[data-championship-score]');
    return {
      stage: row.dataset.championshipMatch, leg: row.dataset.championshipLeg ? Number(row.dataset.championshipLeg) : undefined,
      home: score.previousElementSibling.textContent.trim(), score: score.textContent.trim(),
      away: score.nextElementSibling.textContent.trim(),
    };
  }));
  assert.deepEqual(matches.map(fixtureKey).sort(),
    receipt.fixtures.map(match => fixtureKey({ ...match, score: totalScore(match).join('-') })).sort());
  check('archive and reload preserve the opening and closing scores, seven play-off results, and save bytes',
    await bracket.locator('[data-championship-winner]').innerText() === `${winner} promoted` && await bytes(page) === archivedBytes);
  checkMatchEvents(unpack(await bytes(page)), expected, worldId);
}

let server;
let browser;
try {
  if (!process.env.BASE) {
    server = spawn(process.execPath, [path.join(root, 'scripts/lib/hostLikeServer.mjs'), path.join(root, 'dist'), String(port)], { stdio: 'ignore' });
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  browser = await pw.chromium.launch({ args: ['--no-sandbox', '--no-proxy-server'] });
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  await fixtureFlagImages(context);
  await context.addInitScript(({ seed, saveKey, save }) => {
    if (!sessionStorage.getItem('played-championship-browser')) {
      sessionStorage.setItem('played-championship-browser', '1');
      localStorage.setItem(saveKey, save);
    }
    // Reproducible simulated scores and availability, without touching stored results.
    let random = seed;
    Math.random = () => ((random = (Math.imul(1664525, random) + 1013904223) >>> 0) / 0x100000000);
  }, { seed: 1763, saveKey, save: JSON.stringify(career) });
  const page = await context.newPage();
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await run(page);
  assert.deepEqual(errors, []);
  assert.ok(!control.startsWith('missing-'), 'CONTROL DID NOT FIRE: the missing event passed the browser assertions');
  assert.notEqual(control, 'zero-minutes', 'CONTROL DID NOT FIRE: zero minutes passed the browser assertions');
  assert.notEqual(control, 'zero-starts', 'CONTROL DID NOT FIRE: zero starts passed the browser assertions');
  assert.notEqual(control, 'zero-playoff-minutes', 'CONTROL DID NOT FIRE: zero play-off minutes passed the browser assertions');
  assert.notEqual(noticeControl, 'fixed', 'CONTROL DID NOT FIRE: the fixed notice passed the pointer assertion');
  console.log(`PASS playSoccerCareerChampionship ${viewport.width}x${viewport.height}: ${checks} checks${control ? ` (${control})` : ''}`);
} catch (error) {
  if (control.startsWith('missing-') && droppedEventId && error.code === 'ERR_ASSERTION' && error.message === missingEvent(droppedEventRound)) {
    console.error(`CONTROL FIRED: the save kept its score after deleting its real event ${droppedEventId}`);
  }
  if (noticeControl === 'fixed' && noticeIntercepted && error.code === 'ERR_ASSERTION' && error.message === unreachableNextSeason) {
    console.error('CONTROL FIRED: the fixed recovery notice intercepted Next Season');
  }
  const minutesControlFired = control === 'zero-minutes' && zeroedMinutes > 0 && error.code === 'ERR_ASSERTION'
    && error.message.startsWith(incorrectMinutes) && error.actual === '0' && error.expected === String(zeroedMinutes);
  if (minutesControlFired) console.error(`CONTROL FIRED: zero replaced ${zeroedMinutes} visible minutes while preserving the save`);
  const startsControlFired = control === 'zero-starts' && zeroedStarts > 0 && error.code === 'ERR_ASSERTION'
    && error.message.startsWith(incorrectStarts) && error.actual === '0' && error.expected === String(zeroedStarts);
  if (startsControlFired) console.error(`CONTROL FIRED: zero replaced ${zeroedStarts} visible archived starts while preserving the save`);
  const playoffMinutesControlFired = control === 'zero-playoff-minutes' && zeroedPlayoffMinutes > 0 && error.code === 'ERR_ASSERTION'
    && error.message.startsWith(incorrectPlayoffMinutes) && error.actual === '0' && error.expected === String(zeroedPlayoffMinutes);
  if (playoffMinutesControlFired) console.error(`CONTROL FIRED: zero replaced ${zeroedPlayoffMinutes} visible play-off minutes while preserving the save`);
  console.error(error);
  const badEventControl = control.startsWith('missing-') && (!droppedEventId || error.message !== missingEvent(droppedEventRound));
  const badNoticeControl = noticeControl === 'fixed' && (!noticeIntercepted || error.message !== unreachableNextSeason);
  const badMinutesControl = control === 'zero-minutes' && !minutesControlFired;
  const badStartsControl = control === 'zero-starts' && !startsControlFired;
  const badPlayoffMinutesControl = control === 'zero-playoff-minutes' && !playoffMinutesControlFired;
  process.exitCode = badEventControl || badNoticeControl || badMinutesControl || badStartsControl || badPlayoffMinutesControl ? 2 : 1;
} finally {
  await browser?.close();
  server?.kill();
}
