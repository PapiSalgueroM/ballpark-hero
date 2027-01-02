import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { creditCheck } from './clubManagerGermanCredits.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { bookFits, bookRows } from './src/lib/clubManagerLeagueBook';
    export { recordedLeaguePlayers } from './src/lib/clubManagerLeagueBoards';
    export * from './src/lib/clubManager';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    export { buyerWillBid } from './src/lib/clubManagerBuyerFinder';
    export { acceptsDestination } from './src/lib/clubManagerMarketFit';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack, setDifficulty, levelFrom } from './src/lib/clubManagerStart';
    export { marketForMe } from './src/lib/clubManagerDifficulty';
    export { germanExchange } from './src/lib/clubManagerGermanMovement';
    export { germanChallengers } from './src/lib/clubManagerGermanMembership';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

function reload(state) {
  const raw = JSON.stringify(cm.trimCareer(state));
  const next = cm.loadCareer(raw);
  assert.ok(next, 'Unreadable season ' + state.season + ', week ' + state.week);
  assert.deepEqual(next.table, JSON.parse(raw).table);
  assert.deepEqual(next.leagueOverrides, JSON.parse(raw).leagueOverrides);
  assert.deepEqual(next.pairResults, JSON.parse(raw).pairResults);
  assert.deepEqual(next.bundesligaPlayoff, JSON.parse(raw).bundesligaPlayoff);
  return next;
}

const rules = {
  europeanAccess: 2, europeanKnockoutRules: 1, europeanVisitorScorers: 1,
  marketFit: true, inSeasonRatings: true, worldRatingTiming: true,
};
function kickoff(s) {
  return cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
}
function nextSummer(s) {
  return kickoff(cm.startNextSeason(s));
}

async function start(year, club, seed, noSack) {
  const era = 'era' + year;
  await cm.ensureEraRosters(era);
  Math.random = cm.keyedRng(seed);
  const opening = cm.startCareer(club, era, undefined, undefined, undefined, undefined, {
    historicalGermanTier: 1, historicalGermanPyramid: 1, historicalMatchdayCover: 1,
    historicUclField: true, europeanSeasonRules: true, ...rules,
  });
  assert.equal(opening.historicalGermanPyramid, 1);
  assert.equal(opening.leagueOverrides, undefined);
  return noSack ? cm.turnOnNoSack(kickoff(opening)) : kickoff(opening);
}

function play(state, stop = () => false) {
  for (let n = 0; n < 180 && state.week < state.calendar.length && !state.sacked && !stop(state); n++) {
    state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
  }
  return state;
}

function checkField(state, year, changes) {
  const { top, second } = changes;
  const leagues = cm.worldLeagueDefs(state);
  const all = leagues.flatMap(l => l.clubs);
  assert.equal(new Set(all).size, 116);
  assert.equal(all.length, 116);
  const list = names => names.slice().sort();
  const clubs = id => leagues.find(l => l.id === id).clubs;
  const a = clubs('bundesliga' + year), b = clubs('zweite' + year);
  assert.deepEqual(list(a), list(top));
  assert.deepEqual(list(b), list(second));
  const startClubs = cm.ERA_LEAGUES['era' + year].find(l => l.id === 'bundesliga' + year).clubs;
  assert.deepEqual(list([...a, ...b]), list([...startClubs, ...cm.germanChallengers(year)]));
  assert.equal(state.calendar.filter(e => e.type === 'league').length, state.leagueClubs.length === 18 ? 34 : 38);
  assert.equal(cm.applyTargets(state).length, 115);
  const mine = cm.mySquadNames(state);
  for (const club of [...a, ...b]) if (state.clubName !== club) {
    const xi = cm.leagueBookEleven(state, club);
    assert.equal(xi?.length, 11, club);
    assert.equal(new Set(xi.map(p => p.n)).size, 11);
    assert.ok(xi.some(p => p.p === 'GK') && xi.every(p => !mine.has(p.n)));
  }
}


async function seasons(year, n) {
  let state = await start(year, 'Bayern Munich', 'normal-career|' + year, true);
  for (let step = 0; step < n; step++) {
    const date = year + step;
    const done = reload(play(state));
    assert.equal(done.week, done.calendar.length);
    const race = cm.historicGermanRace(done);
    assert.ok(race, date + ' tables');
    assert.equal(race.year, date);
    assert.equal(race.awayGoals, date >= 2008 && date < 2021);
    assert.equal(!!done.bundesligaPlayoff, date >= 2008);
    assert.equal(race.up.length, date < 2008 ? 3 : 2);
    assert.equal(race.down.length, race.up.length);
    const tie = done.bundesligaPlayoff?.tie;
    const changes = cm.germanExchange(race,tie);
    assert.ok(changes);
    state = reload(nextSummer(reload(cm.finishSeason(done).state)));
    checkField(state, year, changes);
    console.log(JSON.stringify({date,up:changes.up,awayGoals:race.awayGoals,winner:tie?.winner,club:state.clubName,league:cm.careerLeagueOf(state).id}));
  }
}

async function unmarked(year) {
  const era = 'era' + year;
  await cm.ensureEraRosters(era);
  Math.random = cm.keyedRng('normal-career|' + year);
  const opening = cm.startCareer('Bayern Munich', era, undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, historicUclField: true, europeanSeasonRules: true, ...rules,
  });
  const first = reload(play(cm.turnOnNoSack(kickoff(opening))));
  assert.equal(first.historicalGermanPyramid, undefined);
  assert.equal(cm.historicGermanRace(first), null);
  const s = reload(nextSummer(reload(cm.finishSeason(first).state)));
  assert.equal(s.leagueOverrides, undefined);
  assert.equal(s.historicalGermanTier, undefined);
  assert.equal(s.historicalGermanPyramid, undefined);
  assert.equal(cm.worldLeagueDefs(s).flatMap(l => l.clubs).length, 98);
  const second = cm.germanChallengers(year);
  assert.ok(!cm.buildMarket(s).some(p => second.includes(p.club)));
  assert.ok(!cm.applyTargets(s).some(o => second.includes(o.club)));
  console.log('Unmarked control', year, s.worldSeed, '98 original clubs, no added sellers or jobs');
  return s.worldSeed;
}

function confirmSigning(s, signed, pick) {
  assert.ok(signed);
  const quote = cm.buyoutPackage(pick, s.season);
  assert.equal(signed.budget, Math.round((s.budget - quote.total) * 10) / 10);
  const hits = signed.squad.filter(p => p.name === pick.name);
  assert.equal(hits.length, 1);
  const [bought] = hits;
  assert.equal(bought.worldRosterKey, pick.worldRosterKey);
  assert.equal(bought.age, pick.age);
  assert.ok(bought.contractYears > 0 && bought.wage > 0);
  assert.equal(bought.wage, cm.wageFor(bought));
  assert.equal(cm.wageBill(signed), cm.wageBill(s) + bought.wage);
  const row = cm.worldRosterView(signed).records.find(r => r.key === pick.worldRosterKey);
  assert.equal(row.owner, s.clubName);
  assert.equal(row.status, 'owned');
  assert.equal(row.player.wage, bought.wage);
  assert.equal(row.player.contractYears, bought.contractYears);
  assert.equal(row.origin.club, pick.club);
  assert.equal(cm.worldRosterFor(signed, s.clubName).filter(p => p.worldRosterKey === row.key).length, 1);
  assert.ok(!cm.worldRosterFor(signed, pick.club).some(p => p.n === pick.name));
  assert.ok(!cm.oppRosterFor(signed, pick.club).some(p => p.n === pick.name));
  assert.ok(!cm.marketForScreen(signed).some(p => p.name === pick.name));
  assert.equal(cm.payClause(signed, pick), null);
  assert.equal(cm.loanIn(signed, pick), null);
  const receipt = signed.transferLog.at(-1);
  assert.equal(receipt.name, pick.name);
  assert.equal(receipt.fee, quote.fee);
  assert.equal(receipt.from, pick.club);
  assert.equal(receipt.to, s.clubName);
  return { player: pick.name, from: pick.club, to: s.clubName, paid: quote.total, wage: bought.wage, term: bought.contractYears };
}

function transferOut(s, year) {
  const second = s.leagueOverrides['zweite' + year];
  const pool = cm.buyerPool(s).filter(c => second.includes(c.name));
  assert.equal(pool.length, 8);
  const subset = cm.germanChallengers(year).filter(n => second.includes(n));
  const prev = Math.random;
  const registry = cm.engineRegistrations();
  try {
    cm.registerLeagueOverrides(null);
    Math.random = cm.keyedRng('seller|' + year);
    assert.deepEqual(cm.buyerPool(s).filter(c => second.includes(c.name)), pool);
    for (const p of s.squad) {
      if (p.generated || p.onLoan) continue;
      const listed = cm.setTransferStatus(s, p.id, 'listed');
      const quote = cm.findSaleBuyers(listed, p.id, 'quick');
      for (const buyer of quote?.buyers ?? []) {
        if (!subset.includes(buyer.club)) continue;
        const club = pool.find(c => c.name === buyer.club);
        const limit = club.budget;
        if (s.marketFit) {
          assert.ok(cm.acceptsDestination(p, cm.eraClubDefFor(s.clubName, s.eraId, s).tier, club, false));
        }
        assert.ok(quote.fee <= limit);
        const send = c => cm.approachSaleBuyer(c, p.id, buyer.club, 'quick', quote.fee);
        const sent = send(listed);
        if (!sent || !cm.buyerWillBid(sent.saleApproach, buyer.chance, s.worldSeed)) continue;
        const spent = { ...listed, transferLog: [...(listed.transferLog ?? []),
          { name: 'Committed fee', from: s.clubName, to: buyer.club, fee: limit, season: s.season, week: s.week }] };
        assert.equal(send(spent), null);
        const answer = play(reload(sent), x => x.saleApproach?.result !== 'pending');
        const bid = answer.incomingBids?.find(b => b.playerId === p.id);
        if (!bid || bid.club !== buyer.club) continue;
        assert.equal(bid.offer, quote.fee);
        const sold = cm.acceptBid(reload(answer), p.id);
        if (!sold) continue;
        const back = reload(sold);
        assert.ok(!back.squad.some(t => t.name === p.name));
        assert.equal(cm.oppRosterFor(back, buyer.club).filter(t => t.n === p.name).length, 1);
        assert.equal(cm.acceptBid(back, p.id), null);
        assert.ok(cm.marketForScreen(back).find(t => t.name === p.name && t.club === buyer.club)?.joinedThisSeason);
        console.log('Outward transfer', s.marketFit ? 'standard' : 'budget only', year, p.name, buyer.club, quote.fee, 'budget', limit);
        return true;
      }
    }
    console.log('No accepted sale', s.marketFit ? 'standard' : 'budget only', year);
    return false;
  } finally {
    cm.restoreEngineRegistrations(registry);
    Math.random = prev;
  }
}

async function appointments(year, browser = false) {
  const controlSeed = browser ? undefined : await unmarked(year);
  const seed = 'normal-career|' + year;
  let s = await start(year, 'Bayern Munich', seed, true);
  if (!browser) assert.equal(s.worldSeed, controlSeed);
  const first = reload(play(s));
  const race = cm.historicGermanRace(first);
  const initial = cm.germanChallengers(year);
  assert.ok(!cm.buildMarket(first).some(p => initial.includes(p.club)));
  s = reload(nextSummer(reload(cm.finishSeason(first).state)));
  const offered = cm.marketForScreen(s);
  const additions = offered.filter(p => initial.includes(p.club));
  assert.equal(new Set(additions.map(p => p.club)).size, 18);
  assert.equal(new Set(offered.map(p => p.name)).size, offered.length);
  assert.ok(!offered.some(p => p.club === s.clubName));
  const pick = additions.find(p => {
    const total = cm.releaseClauseOf(p, s.season);
    return race.up.includes(p.club) && !p.generated && total && !cm.signingRefusal(s, p, total);
  });
  assert.ok(pick?.worldRosterKey);
  if (browser) {
    await inspectMarket(s, pick, race);
    if (process.argv.includes('--difficulty')) {
      // A manager can change the difficulty between matches. Reopen the
      // same promoted squad at both ends of the price scale.
      for (const [level, width] of [['legend', 320], ['veryeasy', 1366]]) {
        const changed = reload(cm.setDifficulty(s, level));
        const [shown] = cm.marketForMe(changed, [pick]);
        assert.equal(cm.levelFrom(changed), level);
        assert.notEqual(shown.price, pick.price);
        assert.equal(cm.doorRefusal(changed, shown, 'clause'), null);
        assert.equal(cm.payClause(changed, pick), null);
        await inspectMarket(changed, shown, race, [width]);
      }
    }
    return;
  }
  // Use a separate career for the optional sporting checks. An offer
  // the player refuses in a new game must stay refused.
  assert.ok(s.marketFit);
  transferOut(s, year);
  const stale = { ...pick, age: pick.age - 1 };
  assert.equal(cm.payClause(s, stale), null);
  assert.equal(cm.payClause(s, { ...pick, worldRosterKey: undefined }), null);
  assert.equal(cm.payClause(s, { ...pick, club: race.up.find(c => c !== pick.club) }), null);
  assert.equal(cm.payClause({ ...s, transferWindow: null }, pick), null);
  assert.equal(cm.payClause({ ...s, budget: 0 }, pick), null);
  const signed = reload(cm.payClause(s, pick));
  console.log('Deal', year, additions.length, JSON.stringify(confirmSigning(s, signed, pick)));

  const before = reload(play(signed, x => cm.myLeagueMatchesLeft(x) <= 22));
  const second = 'zweite' + year, top = 'bundesliga' + year;
  for (const name of [pick.club, race.down[0], s.leagueOverrides[second].find(c => initial.includes(c))]) {
    const chosen = cm.applyTargets(before).find(o => o.club === name);
    assert.equal(chosen.leagueId, name === pick.club ? top : second);
    // Keep the meeting date and acceptance roll fixed. All fixtures use the career stream.
    const rolls = [0.4, 0.001], prev = Math.random;
    let sent;
    try {
      Math.random = () => rolls.shift() ?? prev();
      sent = cm.applyForJob(reload(before), name);
    } finally {
      Math.random = prev;
    }
    assert.equal(sent?.jobHunt?.open?.status, 'pending');
    const answered = reload(play(reload(sent), x => x.jobHunt?.open?.status !== 'pending'));
    assert.equal(answered.jobHunt?.open?.status, 'accepted');
    // Emulate opening a different slot after the offer.
    cm.registerLeagueOverrides(null);
    const accepted = cm.joinClubNow(answered);
    assert.ok(accepted, year + ' could not join ' + name);
    const joined = reload(accepted);
    creditCheck(cm, answered, joined);
    assert.deepEqual(joined.pairResults, answered.pairResults);
    for (const id of [top, second]) {
      const table = state => cm.careerLeagueOf(state).id === id ? state.table : state.world[id].table;
      assert.deepEqual(table(joined), table(answered));
    }
    const savedBracket = state => state.cupBracket.map(t => ({ ...t, mine: false }));
    assert.deepEqual(savedBracket(joined), savedBracket(answered));
    assert.deepEqual(joined.domesticCupScorers, answered.domesticCupScorers);
    assert.equal(joined.clubName, name);
    assert.equal(cm.careerLeagueOf(joined).id, chosen.leagueId);
    assert.deepEqual(joined.leagueOverrides, before.leagueOverrides);
    assert.equal(joined.season, s.season);
    assert.equal(joined.worldSeed, s.worldSeed);
    assert.equal(joined.world[chosen.leagueId], undefined);
    assert.equal(joined.pairResults.premier, undefined);
    assert.ok(!joined.squad.some(p => p.name === pick.name));
    const owner = cm.worldRosterView(joined).records.find(r => r.key === pick.worldRosterKey);
    assert.equal(owner.owner, s.clubName);
    assert.equal(cm.oppRosterFor(joined, s.clubName).filter(p => p.worldRosterKey === pick.worldRosterKey).length, 1);
    for (const id of [top, second]) {
      const table = chosen.leagueId === id ? joined.table : joined.world[id].table;
      const games = table[0].w + table[0].d + table[0].l;
      assert.ok(games > 0 && games < 34);
      assert.ok(table.every(r => joined.leagueOverrides[id].includes(r.club) && r.w + r.d + r.l === games));
      assert.equal(Object.keys(joined.pairResults[id]).length, games * 9);
    }
    const end = reload(play(joined));
    const result = cm.historicGermanRace(end);
    assert.ok(result, name);
    const change = cm.germanExchange(result, end.bundesligaPlayoff?.tie);
    assert.ok(change);
    const next = reload(nextSummer(reload(cm.finishSeason(end).state)));
    checkField(next, year, change);
    assert.equal(next.season, 3);
    console.log('Appointment', year, name, chosen.leagueId, 'week', joined.week, 'both divisions complete');
  }
}

async function inspectMarket(state, pick, race, widths = [320, 1366]) {
  const level = cm.levelFrom(state);
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await chromium.launch({ timeout: 150000 });
  const key = cm.SAVE_KEY, raw = JSON.stringify(cm.trimCareer(state));
  const role = 'Midfielder · CM is an estimate';
  assert.equal(pick.name, 'Thomas Rasmussen');
  assert.equal(pick.club, 'Hansa Rostock');
  assert.ok(race.up.includes(pick.club));
  Math.random = original;
  try {
    for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: width === 320,
        serviceWorkers: 'block', reducedMotion: 'reduce', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'dukb-theme', value: width === 320 ? 'dark' : 'light' },
          { name: key, value: raw }, { name: 'cookie-consent', value: 'essential' },
        ] }] } });
      try {
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        const page = await context.newPage();
        page.setDefaultTimeout(60000);
        const errors = [];
        page.on('pageerror', error => errors.push(String(error)));
        const read = async () => cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
        const press = async node => {
          await node.waitFor();
          await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          if (width === 320) await node.tap(); else await node.press('Enter');
        };
        const resume = () => press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        const tab = name => press(page.getByRole('tab', { name, exact: true }));
        const employer = async (team, owns) => {
          await tab('Table');
          await press(page.locator('[data-world-tables] [data-club="' + team + '"]'));
          const back = page.getByRole('button', { name: 'Back', exact: true });
          await back.waitFor();
          await page.getByText(/^Bundesliga · /).first().waitFor();
          await page.getByText(/^Squad \(\d+ on the books\)/i).waitFor();
          assert.equal(await page.getByText(pick.name, { exact: true }).count(), owns ? 1 : 0);
          const body = await page.locator('body').innerText();
          assert.doesNotMatch(body, /Real players from August 2026/);
          if (team === pick.club) assert.ok(body.includes('We have part of the 2005 squad.'));
          await press(back);
        };
        try {
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await resume();
          await employer(pick.club, true);
          await tab('Market');
          const input = page.getByLabel('Search player or club', { exact: true });
          await input.fill(pick.name);
          const league = page.getByLabel('Selling league', { exact: true });
          const row = page.locator('[data-market-result]').filter({ hasText: pick.name });
          await row.waitFor();
          await league.selectOption({ label: '2. Bundesliga' });
          await row.waitFor({ state: 'detached' });
          await league.selectOption({ label: 'Bundesliga' });
          await row.waitFor();
          assert.ok((await row.innerText()).includes(role));
          assert.ok((await row.innerText()).includes(pick.club));
          assert.equal(await row.count(), 1);
          assert.ok(await row.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await row.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/market-search-' + (level === 'normal' ? '' : level + '-') + width + '.png' });
          await press(row.getByRole('button', { name: /^Clause / }));
          await row.waitFor({ state: 'detached' });
          await page.waitForFunction(({ key, name }) => JSON.parse(localStorage.getItem(key))?.squad?.some(p => p.name === name),
            { key, name: pick.name });
          const record = confirmSigning(state, await read(), pick);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await resume();
          await employer(pick.club, false);
          await employer(state.clubName, true);
          const saved = await read();
          assert.equal(cm.levelFrom(saved), level);
          assert.deepEqual(confirmSigning(state, saved, pick), record);
          assert.deepEqual(errors, []);
          console.log('Market signing', width, level, pick.price, JSON.stringify(record), 'both club pages checked after reload');
        } catch (e) {
          console.error(width, errors, (await page.locator('body').innerText()).slice(0, 1950));
          throw e;
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

const original = Math.random, clock = Date.now;
try {
  Date.now = () => 1800000000000;
  if (process.argv.includes('--browser')) {
    Math.random = original;
    await appointments(2005, true);
  } else {
    for (const year of [2005, 2010, 2015, 2020]) await appointments(year);
    for (const year of [2005, 2010, 2015, 2020]) {
      // Hold the choice of club and opening seed fixed. The budget control
      // uses the older signing rules and no additional recruitment checks.
      Math.random = cm.keyedRng('normal-career|' + year);
      const first = cm.startCareer('Bayern Munich', 'era' + year, undefined, undefined, undefined, undefined, {
        historicalGermanTier: 1, historicalGermanPyramid: 1, historicalMatchdayCover: 1,
        historicUclField: true, europeanSeasonRules: true,
      });
      const full = reload(play(cm.turnOnNoSack(first)));
      const s = reload(cm.startNextSeason(reload(cm.finishSeason(full).state)));
      assert.ok(!s.marketFit);
      assert.ok(transferOut(s, year));
    }
    await seasons(2005, 6);
    await seasons(2020, 4);
  }
} finally {
  Math.random = original;
  Date.now = clock;
}
