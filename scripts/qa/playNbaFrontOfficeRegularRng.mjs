import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const bundle = process.env.NBA_ROUND_RNG_BUNDLE ?? process.env.NBA_DATE_ADVANCE_BUNDLE;
assert(/^index-[\w-]+\.js$/.test(bundle), 'Pin the exact built asset.');
const postseason = process.argv.includes('--postseason');
const offseason = process.argv.includes('--offseason');
const archiveMode = process.argv.includes('--draft-archive');
const draftMode = offseason || archiveMode || process.argv.includes('--draft');
const control = process.env.NBA_ROUND_RNG_CONTROL ?? '';
const supportedControl = offseason ? 'ignore-offseason-version'
  : draftMode ? 'ignore-draft-version' : postseason ? 'ignore-postseason-version' : 'ignore-version';
assert(['', supportedControl].includes(control));
const key = 'nba-front-office-save-v1';
const world = '00000000000000000000000000000001';
const read = page => page.evaluate(key => localStorage.getItem(key), key);
const digest = raw => createHash('sha256').update(raw).digest('hex');
const openPlay = page => page.getByText('Play', { exact: true }).click();
const roundButton = (page, round) => page.getByRole('button', { name: `Play Round ${round}`, exact: true });
const teamIds = league => Object.values(league.teams).flatMap(club => club.players.map(player => player.id));
const injuryIds = rounds => rounds.flatMap(round => round.injuryReport?.entries.map(([id]) => id) ?? []);

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
async function play(width, run, raw) {
  const context = await browser.newContext({
    viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'dukb-guest-handle', value: 'StatsScout-42' },
      ...(raw ? [{ name: key, value: raw }] : []),
    ] }] },
  });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.addInitScript(key => {
      const random = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = values => {
        if (values instanceof Uint32Array && values.length === 4) {
          values.set([0, 0, 0, 1]);
          return values;
        }
        return random(values);
      };
      const set = Storage.prototype.setItem;
      window.nbaRoundRngProbe = { hold: false, attempts: [] };
      Storage.prototype.setItem = function (name, value) {
        if (name === key) {
          window.nbaRoundRngProbe.attempts.push(value);
          if (window.nbaRoundRngProbe.hold) return;
        }
        return set.call(this, name, value);
      };
    }, key);
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto(new URL('/nba-front-office', base).href);
    assert.equal(await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src'), '/assets/' + bundle);
    return await run(page);
  } finally {
    await context.close();
  }
}

async function regular(page, round) {
  await roundButton(page, round).click();
  await page.waitForFunction(({ key, round }) => JSON.parse(localStorage.getItem(key))?.league.round === round + 1, { key, round });
}

async function draft(page) {
  await page.reload();
  await page.getByRole('button', { name: 'Go to the draft', exact: true }).click();
  await page.locator('[data-lottery-continue]').click();
  await page.locator('[data-gm-draft-staff]').click();
  const ready = await page.waitForFunction(key => {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.league.season === 2027) return 'rolled';
    if (saved?.league.draftRngVersion === 1 && saved?.phase === 'draft'
      && saved.picksLeft === 0 && saved.draftAiBatchesLeft === 0) return 'finished';
  }, key);
  if (await ready.jsonValue() === 'finished') await page.getByRole('button', { name: 'Start offseason', exact: true }).click();
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.league.season === 2027, key);
  return read(page);
}

async function retryDraft(page, action, previous, expected, label, duringRefusal) {
  await page.evaluate(() => {
    window.nbaRoundRngProbe.attempts = [];
    window.nbaRoundRngProbe.hold = true;
  });
  await action();
  await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
  assert.equal(digest(await read(page)), digest(previous), 'The refused command must stay uncommitted.');
  const [attempt] = await page.evaluate(() => window.nbaRoundRngProbe.attempts);
  assert.equal(digest(attempt), digest(expected), label);
  if (duringRefusal) await duringRefusal();
  await page.evaluate(() => { window.nbaRoundRngProbe.hold = false; });
  await page.getByRole('button', { name: 'Retry save', exact: true }).click();
  await page.waitForFunction(({ key, expected }) => localStorage.getItem(key) === expected, { key, expected });
  assert.deepEqual((await page.evaluate(() => window.nbaRoundRngProbe.attempts)).map(digest), [digest(expected), digest(expected)]);
}

async function verifyOffseason(width, completed, kind) {
  const terminal = JSON.parse(completed);
  assert.equal(terminal.league.offseasonRngVersion, 1, 'NBA_OFFSEASON_MARKER is required on the accepted draft.');
  if (control === 'ignore-offseason-version') delete terminal.league.offseasonRngVersion;
  const input = control ? JSON.stringify(terminal) : completed;
  const summer = page => page.getByRole('button', { name: 'Start offseason', exact: true });
  const chooseAmbient = (page, seed) => page.evaluate(seed => {
    let value = seed;
    Math.random = () => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }, seed);

  const accepted = await play(width, async page => {
    await chooseAmbient(page, 19);
    await summer(page).click();
    await openPlay(page);
    await roundButton(page, 1).waitFor();
    return read(page);
  }, input);

  await play(width, async page => {
    await chooseAmbient(page, 71);
    await retryDraft(page, () => summer(page).click(), input, accepted,
      'NBA_OFFSEASON_PARITY must retain the same complete summer save across documents.',
      async () => {
        assert.equal(await page.getByText('Play', { exact: true }).count(), 0);
        assert.equal(await roundButton(page, 1).count(), 0);
      });
    await page.reload();
    await openPlay(page);
    await roundButton(page, 1).waitFor();
    assert.equal(digest(await read(page)), digest(accepted));
  }, input);

  const next = JSON.parse(accepted);
  const ids = teamIds(next.league);
  const reserves = ids.filter(id => id.startsWith(`nba-offseason-v1-${world}-2027-reserve-`));
  assert(reserves.length > 0 && new Set(reserves).size === reserves.length);
  assert.equal(next.league.round, 1);
  assert.equal(next.league.regularCalendar.opening, '2027-10-20');
  assert.equal(next.league.roundArchive[0].rounds.length, 20);
  assert.equal(next.league.roundArchive[0].postseason.series.length, 21);
  console.log(`${width}px: ${kind} draft kept a stable summer with ${reserves.length} reserve IDs, the previous season and exact retry ${digest(accepted)}.`);
}

async function verifyDraft(width, recap) {
  const waitClass = page => page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'draft', key);
  const openDraft = page => page.getByRole('button', { name: 'Go to the draft', exact: true }).click();
  const onClock = page => page.locator('[data-lottery-continue]').click();
  const pick = (page, id) => page.locator(`[data-gm-draft-choice="${id}"]`).click();
  const staff = page => page.locator('[data-gm-draft-staff]').click();
  const waitForPick = (page, id) => page.waitForFunction(({ key, id }) => (
    JSON.parse(localStorage.getItem(key))?.league.teams.BOS.players.some(player => player.id === 'nba-rookie-' + id)
  ), { key, id });
  const waitDone = page => page.getByRole('button', { name: 'Start offseason', exact: true }).waitFor();
  const ambient = (page, value) => page.evaluate(value => {
    window.nbaRoundRngProbe.originalRandom = Math.random;
    Math.random = () => value;
  }, value);
  const rollover = async page => {
    await page.evaluate(() => { Math.random = window.nbaRoundRngProbe.originalRandom ?? Math.random; });
    await page.getByRole('button', { name: 'Start offseason', exact: true }).click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.league.season === 2027, key);
    return read(page);
  };

  const a = await play(width, async page => {
    await ambient(page, .17);
    await openDraft(page);
    await waitClass(page);
    const opened = await read(page);
    if (control === 'ignore-draft-version') return { opened };
    const prospects = JSON.parse(opened).draftClass;
    assert(prospects.length > 60 && prospects.every(p => p.id.startsWith(`nba-draft-v1-${world}-2027-earned-`)));
    await onClock(page);
    const chosen = await page.locator('[data-gm-draft-choice]').first().getAttribute('data-gm-draft-choice');
    const clock = await read(page);
    await pick(page, chosen);
    await waitForPick(page, chosen);
    const picked = await read(page);
    await staff(page);
    await waitDone(page);
    const terminal = await read(page);
    return { opened, chosen, clock, picked, terminal, rolled: await rollover(page) };
  }, recap);

  await play(width, async page => {
    await ambient(page, .83);
    await retryDraft(page, () => openDraft(page), recap, a.opened, 'NBA_DRAFT_CLASS_PARITY requires the same saved class across documents.');
  }, recap);
  await play(width, async page => {
    await ambient(page, .67);
    await retryDraft(page, () => pick(page, a.chosen), a.clock, a.picked, 'The same saved pick must sign the same rookie and rivals.');
  }, a.clock);
  await play(width, async page => {
    await ambient(page, .94);
    await retryDraft(page, () => staff(page), a.picked, a.terminal, 'The same staff command must finish the same sixty slots.');
    const finished = JSON.parse(a.terminal);
    assert.equal(finished.league.season, 2026);
    assert.equal(finished.league.cap, JSON.parse(recap).league.cap);
    assert.equal(finished.gm.blocks.draft.made, 60);
    const rookies = teamIds(finished.league).filter(id => id.startsWith(`nba-rookie-nba-draft-v1-${world}-2027-`));
    assert.equal(new Set(rookies).size, 60);

    let archive;
    if (archiveMode) {
      const editions = finished.league.earnedDraftArchive;
      assert.equal(editions?.length, 1, 'NBA_EARNED_DRAFT_ARCHIVE requires the accepted season receipt.');
      [archive] = editions;
      const prospects = new Map(JSON.parse(a.opened).draftClass.map(prospect => [prospect.id, prospect]));
      const slots = finished.gm.blocks.draft.slots;
      assert.deepEqual([archive.v, archive.draftYear, archive.firstSlot, archive.throughSlot, archive.totalSlots], [1, 2027, 1, 60, 60]);
      assert.deepEqual(archive.selections.map(pick => [pick.overall, pick.round, pick.slot, pick.team]),
        slots.map(slot => [slot.overall, slot.round, slot.slot, slot.holder]));
      assert.deepEqual(archive.selections.map(pick => pick.playerId).sort(), [...rookies].sort());
      for (const pick of archive.selections) {
        assert.deepEqual([pick.name, pick.position], [prospects.get(pick.prospectId)?.name, prospects.get(pick.prospectId)?.pos]);
        assert.equal(pick.playerId, `nba-rookie-${pick.prospectId}`);
        assert.equal(finished.league.teams[pick.team].players.find(player => player.id === pick.playerId)?.name, pick.name);
      }
    }
    await page.reload();
    await waitDone(page);
    assert.equal(digest(await read(page)), digest(a.terminal));
    const rolledBytes = await rollover(page);
    const rolled = JSON.parse(rolledBytes);
    assert.deepEqual(rolled.league.roundArchive[0], JSON.parse(a.rolled).league.roundArchive[0]);
    assert.equal(rolled.league.roundArchive[0].postseason.series.length, 21);
    assert(teamIds(rolled.league).includes('nba-rookie-' + a.chosen));
    if (archive) {
      assert.deepEqual(rolled.league.earnedDraftArchive, [archive]);
      await page.reload();
      await page.getByRole('button', { name: /Standings/ }).click();
      const history = page.getByRole('region', { name: 'Earned draft history' });
      assert.equal(await history.getByRole('combobox', { name: 'Draft year' }).inputValue(), '2027');
      const listed = history.getByRole('list', { name: '2027 earned draft selections' });
      assert.deepEqual(await listed.getByRole('listitem').evaluateAll(rows => rows.map(row => row.value)),
        Array.from({ length: 60 }, (_, index) => index + 1));
      assert.match(await listed.getByRole('listitem').first().innerText(), /^#1\b/);
      assert((await listed.getByRole('listitem').last().innerText()).includes(`#60 ${archive.selections.at(-1).name}`));
      assert.equal(digest(await read(page)), digest(rolledBytes));
      console.log(`${width}px: Standings reopened 60 exact earned signings in slot order after rollover ${digest(JSON.stringify(archive))}.`);
    }
    console.log(`${width}px: earned class, manual pick and staff completion retried exactly, with 60 stable rookies, cap and season archive ${digest(a.terminal)}.`);
  }, a.picked);
  if (offseason) await verifyOffseason(width, a.terminal, 'earned');

  const noDesk = JSON.parse(recap);
  delete noDesk.gm;
  const fallback = JSON.stringify(noDesk);
  const ordinary = await play(width, async page => {
    await ambient(page, .23);
    await openDraft(page);
    await waitClass(page);
    const opened = await read(page);
    const first = JSON.parse(opened).draftClass[0];
    await page.getByRole('button', { name: new RegExp(first.name) }).click();
    await waitForPick(page, first.id);
    return { opened, first, picked: await read(page) };
  }, fallback);
  const ordinaryTerminal = await play(width, async page => {
    await ambient(page, .78);
    await retryDraft(page, () => openDraft(page), fallback, ordinary.opened, 'The ordinary draft must prepare the same class.');
    await retryDraft(page, () => page.getByRole('button', { name: new RegExp(ordinary.first.name) }).click(),
      ordinary.opened, ordinary.picked, 'The ordinary pick and its rival batch must match.');
    assert.equal(teamIds(JSON.parse(ordinary.picked).league).filter(id => id.startsWith(`nba-rookie-nba-draft-v1-${world}-2027-`)).length, 6);
    if (archiveMode) assert.equal(JSON.parse(ordinary.picked).league.earnedDraftArchive, undefined);
    console.log(`${width}px: ordinary class, own pick and five rival signings matched across separate documents ${digest(ordinary.picked)}.`);
    if (offseason) {
      const next = JSON.parse(await read(page)).draftClass[0];
      await page.getByRole('button', { name: new RegExp(next.name) }).click();
      await waitDone(page);
      return read(page);
    }
  }, fallback);
  if (offseason) await verifyOffseason(width, ordinaryTerminal, 'ordinary');
}

try {
  for (const width of [390, 1280]) {
    const opening = await play(width, async page => {
      await page.getByRole('button', { name: /Boston Celtics/ }).click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.league.round === 1, key);
      const fresh = JSON.parse(await read(page));
      assert.equal(fresh.worldId, world);
      assert.equal(fresh.league.regularRngVersion, 1, 'NBA_REGULAR_RNG_MARKER is required on the accepted new world.');
      if (postseason) assert.equal(fresh.league.postseasonRngVersion, 1, 'NBA_POSTSEASON_RNG_MARKER is required on the accepted new world.');
      if (draftMode) assert.equal(fresh.league.draftRngVersion, 1, 'NBA_DRAFT_RNG_MARKER is required on the accepted new world.');
      if (offseason) assert.equal(fresh.league.offseasonRngVersion, 1, 'NBA_OFFSEASON_MARKER is required on the accepted new world.');
      assert.equal(fresh.league.regularCalendar.opening, '2026-10-20');
      assert(!teamIds(fresh.league).some(id => id.startsWith('nba-tipoff-')));
      if (control === 'ignore-version') delete fresh.league.regularRngVersion;
      if (control === 'ignore-postseason-version') delete fresh.league.postseasonRngVersion;
      if (control === 'ignore-draft-version') delete fresh.league.draftRngVersion;
      return JSON.stringify(fresh);
    });

    const { ordinary, preFinal, recapRaw, rollover, earlierIds, reserveCount } = await play(width, async page => {
      await openPlay(page);
      await page.evaluate(() => {
        window.nbaRoundRngProbe.originalRandom = Math.random;
        Math.random = () => .84;
      });
      for (const round of [1, 2, 3]) await regular(page, round);
      const ordinary = await read(page);
      const ids = teamIds(JSON.parse(ordinary).league);
      const reserveCount = ids.filter(id => id.startsWith(`nba-tipoff-${world}-2026-`)).length;
      assert.equal(new Set(ids).size, ids.length);
      if (control === 'ignore-version') return { ordinary, reserveCount };
      await page.evaluate(() => { Math.random = window.nbaRoundRngProbe.originalRandom; });
      for (let round = 4; round < 20; round++) await regular(page, round);
      const preFinal = await read(page);
      if (postseason) await page.evaluate(() => { Math.random = () => .001; });
      await page.getByRole('button', { name: 'Final stretch + playoffs', exact: true }).click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'recap', key);
      const recapRaw = await read(page);
      const recap = JSON.parse(recapRaw);
      assert.equal(recap.postseason.series.length, 21);
      const earlierIds = injuryIds(recap.roundHistory.rounds);
      assert(earlierIds.length > 0, 'Check nonempty archived player identities.');
      if (draftMode) return { recapRaw };
      if (control === 'ignore-postseason-version') return { ordinary, preFinal, recapRaw, earlierIds, reserveCount };
      const rollover = await draft(page);
      const next = JSON.parse(rollover);
      assert.equal(next.worldId, world);
      assert.equal(next.league.round, 1);
      assert.deepEqual(injuryIds(next.league.roundArchive[0].rounds), earlierIds);
      return { ordinary, preFinal, recapRaw, rollover, earlierIds, reserveCount };
    }, opening);

    if (draftMode) {
      await verifyDraft(width, recapRaw);
      continue;
    }

    if (postseason) {
      await play(width, async page => {
        await openPlay(page);
        await page.evaluate(() => { Math.random = () => .999; window.nbaRoundRngProbe.hold = true; });
        await page.getByRole('button', { name: 'Final stretch + playoffs', exact: true }).click();
        await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
        assert.equal(digest(await read(page)), digest(preFinal));
        assert.equal(await page.getByText(/win the 2026 title/).count(), 0);
        const [prepared] = await page.evaluate(() => window.nbaRoundRngProbe.attempts);
        assert.equal(digest(prepared), digest(recapRaw), 'NBA_POSTSEASON_RNG_PARITY requires an exact committed recap across documents.');
        await page.evaluate(() => { window.nbaRoundRngProbe.hold = false; Math.random = () => .33; });
        await page.getByRole('button', { name: 'Retry save', exact: true }).click();
        await page.getByText(/win the 2026 title/).waitFor();
        const attempts = await page.evaluate(() => window.nbaRoundRngProbe.attempts);
        assert.deepEqual(attempts.map(digest), [digest(recapRaw), digest(recapRaw)]);
        assert.equal(digest(await read(page)), digest(recapRaw));
        const recap = JSON.parse(recapRaw);
        assert.equal(recap.league.champions.at(-1).team, recap.postseason.champion);
        assert.equal(recap.roundHistory.rounds.length, 20);
        assert.equal(recap.league.cap, JSON.parse(preFinal).league.cap);
        const accepted = JSON.parse(await draft(page));
        assert.deepEqual(accepted.league.roundArchive[0], JSON.parse(rollover).league.roundArchive[0]);
        assert.equal(accepted.league.roundArchive[0].postseason.series.length, 21);
        console.log(`${width}px: exact ${recap.postseason.champion} recap and tax, 20 regular receipts, 21 playoff series, and matching archive ${digest(recapRaw)}.`);
      }, preFinal);
    }

    await play(width, async page => {
      await openPlay(page);
      await page.getByRole('combobox', { name: 'Advance through date' }).selectOption('3');
      await page.evaluate(() => { Math.random = () => .11; window.nbaRoundRngProbe.hold = true; });
      await page.getByRole('button', { name: 'Play through date', exact: true }).click();
      await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
      assert.equal(digest(await read(page)), digest(opening));
      const [first] = await page.evaluate(() => window.nbaRoundRngProbe.attempts);
      assert.equal(digest(first), digest(ordinary), 'NBA_REGULAR_RNG_PARITY from the same pre-tipoff save must survive ambient draws.');
      assert(reserveCount > 20);
      await page.evaluate(() => { window.nbaRoundRngProbe.hold = false; Math.random = () => .96; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).click();
      await roundButton(page, 4).waitFor();
      const attempts = await page.evaluate(() => window.nbaRoundRngProbe.attempts);
      assert.deepEqual(attempts.map(digest), [digest(ordinary), digest(ordinary)]);
      assert.equal(digest(await read(page)), digest(ordinary));
      console.log(`${width}px: pre-tipoff ordinary and dated paths kept ${reserveCount} stable minimum-player IDs and exact retry ${digest(ordinary)}.`);
    }, opening);

    const later = async random => play(width, async page => {
      await openPlay(page);
      await page.evaluate(value => { Math.random = () => value; }, random);
      await regular(page, 1);
      const raw = await read(page);
      const accepted = JSON.parse(raw);
      assert.equal(accepted.league.regularRngVersion, 1);
      assert.equal(accepted.league.regularCalendar.opening, '2027-10-20');
      assert.deepEqual(injuryIds(accepted.league.roundArchive[0].rounds), earlierIds);
      return raw;
    }, rollover);
    const next = await later(.29);
    assert.equal(digest(await later(.91)), digest(next));
    console.log(`${width}px: accepted 2027 Round 1 from two new documents and kept ${earlierIds.length} archived injury IDs with exact save ${digest(next)}.`);
  }
} finally {
  await browser.close();
}
