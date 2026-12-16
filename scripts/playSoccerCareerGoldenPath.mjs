/* Run after npm run build. All browser requests are loopback or local flag fixtures.
 * The seed drives the normal creator, contract and season controls; saves are read only.
 * SOCCER_GOLDEN_CONTROL=wrong-report challenges the full-time score comparison.
 * SOCCER_GOLDEN_CONTROL=wrong-world challenges identity retention across a transfer.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import lz from 'lz-string';
import { answerConsent } from './lib/answerConsent.mjs';
import { fixtureFlagImages } from './lib/fixtureFlagImages.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.SOCCER_GOLDEN_PORT || 45037);
const base = new URL(process.env.BASE || 'http://127.0.0.1:' + port);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a loopback build');
const control = process.env.SOCCER_GOLDEN_CONTROL;
assert.ok(control === undefined || control === 'wrong-report' || control === 'wrong-world', 'Unknown Soccer Career control');
const name = 'Foundation Journey';
const seed = { roll: 10, begin: 12334, youth: 12309, sign: 12310, season: 1388345438, request: 7 };
const saveKey = 'soccerCareerSave';
const leagueOffers = ['Premier League', 'Championship'];
const senior = state => state?.seasons.filter(row => row.type === 'playing') ?? [];

function decode(raw) {
  let state = JSON.parse(raw || 'null');
  if (state?.seasons?.format === 'lz-string-utf16-career') state = JSON.parse(lz.decompressFromUTF16(state.seasons.data));
  for (const key of ['seasons', 'story']) {
    if (state?.[key]?.format === 'lz-string-utf16') state[key] = JSON.parse(lz.decompressFromUTF16(state[key].data));
  }
  return state;
}

function reconcileFixtures(fixtures, finish, row) {
  const games = 2 * (row.leagueWorld.members.length - 1);
  assert.equal(fixtures.length, games, 'The final fixture list covers every league round');
  assert.deepEqual(fixtures.map(game => game.round), Array.from({ length: games }, (_, index) => index + 1));
  const opponents = row.leagueWorld.members.filter(club => club !== row.club).sort();
  for (const place of ['H', 'A']) {
    assert.deepEqual(fixtures.filter(game => game.place === place).map(game => game.opponent).sort(), opponents);
  }
  const tally = { won: 0, drawn: 0, lost: 0, gf: 0, ga: 0 };
  for (const { score: [us, them] } of fixtures) {
    tally.gf += us;
    tally.ga += them;
    tally[us > them ? 'won' : us === them ? 'drawn' : 'lost']++;
  }
  assert.deepEqual(finish, {
    place: row.leagueFinish, club: row.club, ...tally, points: 3 * tally.won + tally.drawn,
  }, 'The published final table reconciles to all the replayed scores');
}

let server;
let browser;
const trail = [];
try {
  if (!process.env.BASE) {
    server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
      cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
    });
    await new Promise((resolve, reject) => {
      server.stdout.once('data', resolve);
      server.once('error', reject);
      server.once('exit', code => reject(new Error('Loopback server exited with ' + code)));
    });
  }
  const { chromium } = await import('./lib/playwrightLoader.mjs');
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  await fixtureFlagImages(context);
  await context.addInitScript(() => {
    window.seedGoldenSoccer = initial => {
      let state = initial >>> 0;
      Math.random = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let bits = Math.imul(state ^ (state >>> 15), 1 | state);
        bits = (bits ^ (bits + Math.imul(bits ^ (bits >>> 7), 61 | bits))) >>> 0;
        return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296;
      };
    };
    window.seedGoldenSoccer(10);
  });
  const page = await context.newPage();
  page.setDefaultTimeout(16000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const raw = () => page.evaluate(key => localStorage.getItem(key), saveKey);
  const state = async () => decode(await raw());
  const button = (label, within = page) => within.getByRole('button', { name: label }).filter({ visible: true }).first();
  const click = async (target, phaseSeed) => {
    await target.waitFor({ state: 'visible' });
    if (phaseSeed !== undefined) await page.evaluate(value => window.seedGoldenSoccer(value), phaseSeed);
    trail.push((await target.innerText()).replace(/\s+/g, ' ').slice(0, 110));
    await target.click();
  };
  const waitFor = async (predicate, label) => {
    const deadline = Date.now() + 18000;
    do {
      const saved = await state();
      if (saved && predicate(saved)) return saved;
      await page.waitForTimeout(75);
    } while (Date.now() < deadline);
    const last = await state();
    throw new Error(label + ' did not settle. Last phase ' + last?.phase + '. Actions: ' + trail.join(' / '));
  };
  const choose = async (field, label) => {
    await click(page.getByRole('combobox').filter({ hasText: field }).first());
    await click(page.getByRole('option').filter({ has: page.getByText(label, { exact: true }) }).first());
  };
  async function checkAthleteProfile(saved) {
    const row = page.locator('[data-career-player-row]');
    await row.getByText(saved.playerName, { exact: true }).waitFor();
    await row.getByText(`${saved.position} · Age ${saved.age} ·`).waitFor();
    const overall = await row.getByText('OVR', { exact: true }).evaluate(label => label.previousElementSibling?.textContent?.trim());
    assert.equal(overall, String(saved.overall), 'The profile shows the saved overall rating');
  }
  async function exactReload(worldId) {
    const before = await raw();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Open your phone' }).first().waitFor();
    assert.equal(await raw(), before, 'Reload must preserve every saved byte');
    assert.equal((await state()).playedMatchArchive?.worldId, worldId, 'Reload keeps the original academy world ID');
  }
  async function sign(offer, phaseSeed) {
    await click(button('Review contract with ' + offer.club.name));
    const review = page.locator('[data-soccer-offer-review]');
    assert.equal(await review.locator('[data-offer-club]').innerText(), offer.club.name);
    const wage = Number(await review.locator('[data-offer-signed-wage]').getAttribute('data-offer-signed-wage'));
    const years = Number(await review.locator('[data-offer-contract-years]').getAttribute('data-offer-contract-years'));
    assert.ok(wage > 0);
    assert.equal(years, offer.contractYears);
    await click(button(/^Sign contract$/, review), phaseSeed);
    const signed = await waitFor(row => row.phase === 'playing' && row.currentClub === offer.club.name, 'Signed contract');
    assert.equal(signed.weeklyWage, wage);
    assert.equal(signed.contractYearsLeft, years);
    assert.ok(signed.events.some(event => event.includes('Signed with ' + offer.club.name)));
    return signed;
  }
  async function advanceToTransfer(first) {
    let current = first;
    for (let step = 0; step < 24 && current.phase !== 'transfer_window'; step++) {
      let choice;
      switch (current.phase) {
        case 'newspaper':
          choice = button(/Continue to Season Summary/);
          break;
        case 'random_events':
        case 'moral_dilemma': {
          const pending = current.phase === 'random_events' ? current.pendingEvents[0] : current.pendingMoralDilemma;
          const label = pending?.choices[0].label;
          choice = label ? page.locator('button:visible').filter({ has: page.getByText(label, { exact: true }) }).first()
            : button(/^Continue/);
          break;
        }
        case 'social_media_action':
          choice = current.pendingCoverAthleteEvent && current.socialMediaActionUsedThisSeason
            ? button(/Decline: Stay Selective/)
            : current.socialMediaActionUsedThisSeason ? button(/^Continue/) : button(/Post training video/i);
          break;
        case 'rehab_choice':
          choice = button(/Follow the club's plan/);
          break;
        case 'season_summary': case 'ballon_dor': case 'world_cup': case 'international_debut':
        case 'rivalry_event': case 'red_card_appeal_result':
          choice = button(/^Continue/);
          break;
        default:
          throw new Error('Unexpected saved phase before the transfer window: ' + current.phase);
      }
      await choice.waitFor({ state: 'visible' });
      const { phase } = current;
      const previous = JSON.stringify(await state());
      const mayStay = ['random_events', 'moral_dilemma', 'social_media_action'].includes(phase);
      await click(choice, 972 + step);
      current = await waitFor(saved => saved.phase !== phase || (mayStay && JSON.stringify(saved) !== previous), 'Action in ' + phase);
    }
    assert.equal(current.phase, 'transfer_window');
    return current;
  }
  async function archivedSeason(row, index) {
    await click(page.locator('[data-open-season-replays]'));
    const item = page.locator('[data-replay-row="' + index + '"]');
    assert.ok((await item.innerText()).includes(row.club));
    assert.match(await item.innerText(), new RegExp(row.apps + ' apps.*' + row.goals + ' goals', 's'));
    await click(item);
    const centre = page.locator('[data-season-centre]:has([data-centre-header]):visible');
    const help = centre.getByRole('dialog', { name: 'How the Season Centre works' });
    await help.waitFor({ state: 'visible' });
    assert.match(await help.innerText(), /matchday|match report/i, 'First-run replay help explains the fixture view');
    await click(button('Got it', help));
    await help.waitFor({ state: 'hidden' });
    await click(button(/Straight to the final table/, centre));
    const review = centre.locator('[data-review]');
    assert.equal(await review.locator('[data-review-champion]').innerText(), row.leagueWorld.champion + ' won it');
    for (const [label, expected] of Object.entries({ Apps: row.apps, Goals: row.goals, Assists: row.assists })) {
      const value = await review.locator('[data-review-tile="' + label + '"] > div').first().innerText();
      assert.equal(Number(value), expected, 'The archived review matches saved ' + label.toLowerCase());
    }
    const table = centre.locator('[data-centre-table]:visible');
    const finish = await table.locator('[data-club]').evaluateAll((rows, club) => {
      const own = rows.find(row => row.getAttribute('data-club') === club);
      if (!own) return null;
      const [place, name, won, drawn, lost, score, , points] = [...own.children].map(node => node.textContent.trim());
      const [gf, ga] = score.split('-').map(Number);
      return { place: +place, club: name, won: +won, drawn: +drawn, lost: +lost, gf, ga, points: +points };
    }, row.club);
    assert.ok(finish, 'The archived final table lists the player’s club');
    await click(centre.locator('[data-centre-fixtures]:visible'));
    const fixtureList = centre.locator('[data-fixtures]:visible');
    await fixtureList.waitFor({ state: 'visible' });
    const fixtures = await fixtureList.locator('[data-fixture-row]').evaluateAll(rows => rows.map(row => {
      const spans = [...row.querySelectorAll('button > span')];
      const score = spans.at(-1)?.textContent.match(/(\d+)-(\d+)$/);
      return { round: +row.getAttribute('data-fixture-row'), place: spans[1]?.textContent.trim(),
        opponent: row.querySelector('[data-fixture-name]').textContent.trim(), score: score && score.slice(1).map(Number) };
    }));
    reconcileFixtures(fixtures, finish, row);
    for (const place of ['H', 'A']) {
      const fixture = fixtures.find(game => game.place === place);
      await click(fixtureList.locator('[data-fixture-row="' + fixture.round + '"] button'));
      const report = page.locator('[data-fixture-report="' + fixture.round + '"]');
      const score = await report.locator('[data-fixture-report-score]').innerText();
      const altered = control === 'wrong-report' && place === 'H' ? score.replace(/^\d+/, goals => String(Number(goals) + 1)) : score;
      if (control === 'wrong-report' && place === 'H') assert.notEqual(altered, score, 'Negative control changed a score');
      assert.equal(altered, (place === 'H' ? fixture.score : [...fixture.score].reverse()).join('-'),
        'Archived report score disagrees with the fixture list');
      await page.keyboard.press('Escape');
      await report.waitFor({ state: 'hidden' });
    }
    await click(centre.locator('[data-centre-exit]'));
    await centre.waitFor({ state: 'hidden' });
    return { rounds: fixtures.length, finish, opener: fixtures[0], closer: fixtures.at(-1) };
  }

  assert.equal((await context.storageState()).origins.length, 0);
  await page.goto(base.origin + '/soccer-career', { waitUntil: 'domcontentloaded' });
  await answerConsent(page);
  const player = page.getByPlaceholder(/player name/i);
  await player.waitFor();
  assert.equal(await raw(), null, 'The golden path starts signed out with no career');
  await player.fill(name);
  await choose('Choose nationality', 'England');
  await choose('Choose position', 'Striker (ST)');
  await choose('Choose era', '2025 start');
  await click(button(/Generate Starting Potential/), seed.roll);
  await click(button(/Begin Career/), seed.begin);
  const academy = await waitFor(saved => saved.phase === 'youth', 'Fresh academy');
  assert.equal(academy.playerName, name);
  assert.equal(academy.nationality, 'England');
  assert.equal(academy.position, 'ST');
  assert.equal(academy.age, 16);
  assert.equal(academy.seasons[0].year, 2025);
  assert.equal(academy.currentClub, academy.academyClubName + ' Youth');
  assert.equal(academy.playedLeaguePreparation, 'premier-league-player-preparation-v3',
    'The accepted modern academy must save the full-season preparation edition.');
  await checkAthleteProfile(academy);
  const worldId = academy.playedMatchArchive?.worldId;
  assert.match(worldId ?? '', /^[0-9a-f]{32}$/, 'Begin Career saves a new academy world ID');
  assert.deepEqual(academy.playedMatchArchive.events, [], 'The new academy has no completed played fixtures');
  const checkWorld = (saved, stage) => assert.equal(saved.playedMatchArchive?.worldId, worldId, stage + ' keeps the original academy world ID');

  const bar = page.locator('[data-career-action-bar]');
  await click(button(/^Next Year/, bar), seed.youth);
  const offered = await waitFor(saved => saved.phase === 'contract_offer', 'First senior window');
  checkWorld(offered, 'Academy advancement');
  const openingOffer = offered.pendingOffers.find(offer => offer.isHomegrown && leagueOffers.includes(offer.club.league))
    ?? offered.pendingOffers.find(offer => leagueOffers.includes(offer.club.league));
  assert.ok(openingOffer, 'The seeded academy has a first-team English league offer');
  const firstClub = await sign(openingOffer, seed.sign);
  assert.equal(senior(firstClub).length, 0);
  checkWorld(firstClub, 'First senior contract');

  await click(button(/^Next Season/, bar), seed.season);
  const finished = await waitFor(saved => senior(saved).length === 1, 'First senior season');
  checkWorld(finished, 'First senior season');
  const opening = senior(finished)[0];
  assert.equal(opening.club, firstClub.currentClub);
  assert.equal(opening.year, offered.seasons.at(-1).year + 1);
  assert.ok(opening.apps > 0);
  assert.ok(opening.leagueWorld?.members.includes(opening.club), 'The opening senior season saved its own league field');
  assert.equal(finished.leagueWorld.year, opening.year + 1);
  const window = await advanceToTransfer(finished);
  const first = senior(window)[0];
  assert.deepEqual([first.club, first.year, first.apps, first.goals, first.leagueFinish],
    [opening.club, opening.year, opening.apps, opening.goals, opening.leagueFinish]);
  const replay = await archivedSeason(first, window.seasons.findIndex(row => row.year === first.year && row.type === 'playing'));

  const available = situation => [situation?.offer, situation?.offerA, situation?.offerB, ...(situation?.offers || [])]
    .find(offer => offer && !offer.isLoan && offer.club.name !== first.club);
  let offer = available(window.transferSituation);
  if (!offer && window.transferSituation?.type === 'no_interest') {
    await click(page.locator('[data-request-transfer]:visible').first(), seed.request);
    const response = await waitFor(saved => saved.transferSituation?.type === 'request_result', 'Transfer response');
    offer = available(response.transferSituation);
  }
  assert.ok(offer, 'A permanent offer from a different club must be visible');
  await exactReload(worldId);
  assert.deepEqual(available((await state()).transferSituation), offer, 'Reload preserves the actual offer');
  const moved = await sign(offer, seed.sign + 1);
  assert.notEqual(moved.currentClub, first.club);
  assert.ok(!moved.loan);
  assert.deepEqual(senior(moved), [first], 'Signing a transfer cannot rewrite the old season');
  let observedTransfer = moved;
  if (control === 'wrong-world') {
    const observedId = moved.playedMatchArchive?.worldId;
    assert.match(observedId ?? '', /^[0-9a-f]{32}$/, 'Negative control has a valid transfer world ID to replace');
    const wrongId = (observedId[0] === '0' ? '1' : '0') + observedId.slice(1);
    observedTransfer = { ...moved, playedMatchArchive: { ...moved.playedMatchArchive, worldId: wrongId } };
    assert.notEqual(wrongId, observedId, 'Negative control changed the transfer world ID');
  }
  checkWorld(observedTransfer, 'Permanent transfer');

  await click(button(/^Next Season/, bar), seed.season);
  const yearTwo = await waitFor(saved => senior(saved).length === 2, 'Second senior season');
  checkWorld(yearTwo, 'Second senior season');
  const second = senior(yearTwo)[1];
  assert.deepEqual(senior(yearTwo)[0], first);
  assert.equal(second.club, offer.club.name);
  assert.equal(second.year, first.year + 1);
  assert.ok(second.apps > 0);
  assert.equal(yearTwo.leagueWorld.year, second.year + 1);
  for (const [label, key] of Object.entries({ Apps: 'apps', Goals: 'goals', Assists: 'assists' })) {
    const stored = yearTwo.seasons.reduce((sum, row) => sum + row[key], 0);
    const value = await page.locator('[data-career-stat="' + label + '"] > div').first().innerText();
    assert.equal(Number(value.replaceAll(',', '')), stored, 'Career total matches its saved ' + label.toLowerCase());
  }
  await exactReload(worldId);
  await checkAthleteProfile(yearTwo);
  assert.deepEqual(senior(await state()), [first, second]);
  assert.deepEqual(errors, []);
  if (control) throw new Error('Negative control never fired');
  console.log(JSON.stringify({ seed, academy: academy.academyClubName, first: { year: first.year, club: first.club, apps: first.apps },
    replay, transfer: { club: moved.currentClub, wage: moved.weeklyWage, years: moved.contractYearsLeft },
    second: { year: second.year, club: second.club, apps: second.apps }, worldYear: yearTwo.leagueWorld.year,
    worldIdRetained: true, athleteProfileVerified: true, saveBytesIdentical: true }));
  console.log('PASS Soccer Career golden path through academy, fixtures, permanent transfer, and the next season.');
} catch (error) {
  console.error('Soccer Career actions: ' + trail.join(' / '));
  throw error;
} finally {
  await browser?.close();
  server?.kill();
}
