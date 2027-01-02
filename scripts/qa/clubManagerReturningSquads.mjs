// From a new empty folder in CM_JOB_FIXTURES, run clubManagerFoundingBudget.mjs
// --summer --board --rotation --jobs once. Run this script with the same folder
// for the second summer, then --apply for a return or --buy for a transfer.
// Set CM_RETURN_FIXTURES to a second empty directory during --apply.
// Reuse that path for --book, --renew or clubManagerFoundingScreen.mjs --return.
import { join } from 'node:path';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export {worldRosterView} from './src/lib/clubManagerWorldRoster';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    export { postsScore } from './src/lib/clubManagerStart';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();
let now = Date.UTC(2026, 7, 1);
Date.now = () => now++;

const totals = { jobs: 0, offered: 0, returns: 0, turnedDown: 0, original: 0, carried: 0, retired: 0, dismissed: 0, summers: 0, reloads: 0 };
const previous = cm.engineRegistrations();
const reopen = c => {
  totals.reloads++;
  const next = cm.loadCareer(JSON.stringify(cm.trimCareer(c)));
  assert.ok(next && next.sandbox === true && !cm.postsScore(next));
  assert.equal(next.budget, c.budget);
  assert.deepEqual(next.xiIds, c.xiIds);
  return next;
};
if (process.argv.includes('--book')) checkAgreements();
else if (process.argv.includes('--renew')) checkRenewals();
else checkDismissals();

// The six pre-appointment saves produced with CM_RETURN_FIXTURES let us
// compare the same offer taken immediately and deferred until the summer.
function checkAgreements() {
  const folder = process.env.CM_RETURN_FIXTURES;
  assert.ok(folder, 'Set CM_RETURN_FIXTURES to the saved offers from --apply');
  const bookings = { taken: 0, afterDismissal: 0, original: 0, retained: 0, retired: 0 };
  for (const file of readdirSync(folder).filter(name => name.endsWith('.json')).sort()) {
    cm.restoreEngineRegistrations(previous);
    Math.random = cm.keyedRng('promise-' + file);
    const { saved, job, players } = JSON.parse(readFileSync(join(folder, file), 'utf8'));
    const career = cm.loadCareer(JSON.stringify(saved));
    assert.equal(career.jobHunt.open.club, job);
    const before = JSON.stringify(career);
    let state = reopen(cm.joinClubInSummer(career));
    assert.equal(JSON.stringify(career) === before, true);
    assert.equal(state.jobHunt.summerMove.club, job);
    assert.equal(state.clubName, career.clubName);
    assert.ok(state.boardConfidence < career.boardConfidence || career.boardConfidence === 1);
    for (let i = 0; i < 180 && !state.sacked && state.week < state.calendar.length; i++) {
      state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
      if (i % 7 === 0) state = reopen(state);
    }
    if (!state.sacked) {
      assert.equal(state.week, state.calendar.length);
      state = reopen(cm.finishSeason(state).state);
    }
    const dismissed = state.sacked;
    if (dismissed) {
      state = reopen(cm.enterWilderness(state));
      assert.equal(state.wilderness.offers[0]?.club, job);
      state = reopen(cm.acceptWildernessJob(state, job));
      bookings.afterDismissal++;
    } else {
      state = reopen(cm.openTrainingYear(cm.beginLeagueCoachSeason(cm.startNextSeason(state))));
    }
    assert.equal(state.clubName, job);
    assert.equal(state.season, career.season + 1);
    assert.ok(!state.jobHunt?.summerMove && !state.sacked);
    const records = cm.worldRosterView(state).records;
    for (const [key] of players) {
      const held = records.filter(r => r.key === key);
      assert.equal(held.length, 1);
      const squad = state.squad.filter(p => p.worldRosterKey === key);
      if (held[0].status === 'retired') {
        assert.equal(held[0].owner, null);
        assert.equal(squad.length, 0);
        bookings.retired++;
      } else {
        assert.equal(held[0].owner, job);
        assert.equal(squad.length, 1);
        for (const field of ['name', 'wage', 'contractYears']) assert.equal(squad[0][field], held[0].player[field]);
        bookings.retained++;
      }
    }
    bookings.original += players.length;
    bookings.taken++;
    console.log('Summer offer', file, job, dismissed ? 'after dismissal' : 'after season review', players.length);
  }
  console.log('Agreements', JSON.stringify({ ...bookings, reloads: totals.reloads }));
  assert.equal(bookings.taken, 6);
  assert.equal(bookings.original, 89);
  assert.ok(bookings.afterDismissal > 0 && bookings.afterDismissal < bookings.taken);
  assert.equal(bookings.retired + bookings.retained, bookings.original);
}

function checkDismissals() {
  const folder = process.env.CM_JOB_FIXTURES;
  assert.ok(folder, 'Set CM_JOB_FIXTURES to the 22 local dismissal offer saves');
  const buying = process.argv.includes('--buy');
  const market = { listed: 0, bought: 0, passed: 0 };
  const again = process.argv.includes('--apply');
  for (const file of readdirSync(folder).filter(n => n.endsWith('.json')).sort()) {
    cm.restoreEngineRegistrations(previous);
    Math.random = cm.keyedRng((buying ? 'market-return|' : 'second-summer|') + file);
    const { saved, job, players } = JSON.parse(readFileSync(join(folder, file), 'utf8'));
    const out = cm.loadCareer(JSON.stringify(saved));
    const real = out.customClub.replacedClub;
    assert.ok(out.sandbox && !cm.postsScore(out));
    const taken = cm.acceptWildernessJob(out, job);
    assert.ok(taken);
    const begin = c => reopen(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...c, worldRatingSeason: c.season })));
    let c = buying ? reopen(taken) : begin(taken);
    const all = cm.worldRosterView(c).records;
    const active = players.filter(p => p[1] === 'owned').map(([id]) => all.find(r => r.key === id));
    assert.ok(active.every(p => p && p.owner === real));
    totals.jobs++;
    totals.original += active.length;
    const play = s => cm.playNextEntry(s, { skipHalftime: true, noCoach: true }).state;
    if (buying) {
      const retired = new Set(players.filter(p => p[1] === 'retired').map(([id]) => id));
      const keys = new Set(active.map(r => r.key));
      const offers = cm.marketForScreen(c);
      assert.ok(!offers.some(p => retired.has(p.worldRosterKey)));
      const listed = offers.filter(p => keys.has(p.worldRosterKey));
      market.listed += listed.length;
      assert.equal(new Set(listed.map(p => p.worldRosterKey)).size, listed.length);
      assert.ok(listed.every(p => p.club === real));
      let signed;
      for (const p of listed.sort((a, b) => a.price - b.price)) {
        const next = cm.buyPlayer(c, p);
        if (!next) continue;
        const held = reopen(next);
        assert.ok(held.budget < c.budget && held.budget >= 0);
        const owns = player => player.worldRosterKey === p.worldRosterKey;
        assert.equal(held.squad.filter(owns).length, 1);
        assert.equal(cm.worldRosterFor(held, real).filter(owns).length, 0);
        assert.equal(cm.worldRosterView(held).records.filter(r => r.key === p.worldRosterKey && r.owner === job).length, 1);
        assert.ok(!cm.marketForScreen(held).some(owns));
        assert.ok(!cm.buyPlayer(held, p));
        signed = p.name;
        break;
      }
      if (signed) market.bought++;
      else {
        market.passed++;
        for (const p of listed) {
          const ask = cm.transferApproach(c, p);
          console.log('Unavailable', job, c.budget, p.name, ask.askingFee, ask.refusal);
          assert.ok(ask.refusal || ask.askingFee > c.budget);
        }
      }
      console.log('Market', file, job, listed.length, 'of', active.length, 'listed', signed ?? 'No purchase');
      continue;
    }
    if (again) {
      const sent = cm.applyForJob(c, real);
      if (!sent) { console.log('No vacancy', file, real, cm.jobApplyRefusal(c, real)); continue; }
      totals.offered++;
      c = reopen(sent);
      for (let i = 0; i < 12 && c.jobHunt?.open?.status === 'pending'; i++) c = play(c);
      if (c.jobHunt?.open?.status !== 'accepted') {
        assert.notEqual(c.jobHunt?.open?.status, 'pending');
        totals.turnedDown++;
        console.log('Refused', file, real);
        continue;
      }
      // Optional pre-appointment save for the Inbox and Manager browser checks.
      if (process.env.CM_RETURN_FIXTURES) {
        const fixture = {
          saved: cm.trimCareer(c), job: real,
          players: active.map(r => [r.key, r.status, r.owner, r.player.wage, r.player.contractYears]),
        };
        writeFileSync(join(process.env.CM_RETURN_FIXTURES, file), JSON.stringify(fixture), { flag: 'wx' });
      }
      const before = JSON.stringify(c);
      const accepted = cm.joinClubNow(c);
      assert.ok(accepted, file);
      assert.equal(JSON.stringify(c) === before, true);
      c = reopen(accepted);
      assert.equal(c.clubName, real);
      assert.ok(!c.customClub);
      totals.returns++;
      const found = active.filter(r => c.squad.filter(t => t.worldRosterKey === r.key).length === 1);
      const same = found.filter(r => c.squad.some(t => t.worldRosterKey === r.key && t.wage === r.player.wage && t.contractYears === r.player.contractYears));
      console.log('Joined', file, job, real, 'active', active.length, 'in squad', found.length, 'terms', same.length, 'squad', c.squad.length, 'ids', new Set(c.squad.map(p => p.id)).size);
      assert.equal(found.length, active.length);
      assert.equal(same.length, active.length);
      assert.equal(new Set(c.squad.map(p => p.id)).size, c.squad.length);
      assert.equal(new Set(c.xiIds).size, 11);
      assert.ok(c.squad.some(p => p.position === 'GK' && c.xiIds.includes(p.id)));
      const played = reopen(play(c));
      assert.ok(played.week > c.week);
      assert.equal(played.clubName, real);
      for (const r of active) {
        assert.equal(played.squad.filter(p => p.worldRosterKey === r.key && p.name === r.player.name).length, 1);
        assert.equal(cm.worldRosterView(played).records.filter(t => t.key === r.key && t.owner === real).length, 1);
      }
      totals.carried += same.length;
      continue;
    }
    const season = c.season;
    for (let i = 0; i < 180 && !c.sacked && c.week < c.calendar.length; i++) {
      c = play(c);
      if (i % 9 === 0) c = reopen(c);
    }
    if (c.sacked) {
      totals.dismissed++;
      c = reopen(cm.enterWilderness(c));
      let next;
      for (let n = 0; n <= 26 && !next; n++) {
        for (const slot of c.wilderness.offers) {
          next = cm.acceptWildernessJob(c, slot.club);
          if (next) break;
        }
        if (!next) c = reopen(cm.wildernessWeek(c));
      }
      assert.ok(next, file);
      c = begin(next);
    } else {
      assert.equal(c.week, c.calendar.length);
      const fin = cm.finishSeason(c);
      c = begin(cm.startNextSeason(reopen(fin.state)));
    }
    assert.equal(c.season, season + 1);
    totals.summers++;
    const records = cm.worldRosterView(c).records;
    const list = cm.worldRosterFor(c, real);
    const missing = [];
    for (const r of active) {
      const held = records.find(t => t.key === r.key);
      assert.ok(held, r.key);
      assert.equal(held.player.name, r.player.name);
      if (held.status === 'retired') {
        assert.equal(held.owner, null);
        totals.retired++;
        continue;
      }
      const registered = list.filter(t => t.worldRosterKey === r.key);
      if (held.owner !== real || registered.length !== 1 || r.player.contractYears > 1 && held.player.contractYears !== r.player.contractYears - 1) {
        missing.push([r.player.name, held.owner, registered.length, r.player.contractYears, held.player.contractYears]); continue;
      }
      totals.carried++;
    }
    assert.deepEqual(missing, []);
    console.log('Summer', file, job, real, c.clubName, active.length, 'problems', JSON.stringify(missing));
  }
  console.log('Totals', JSON.stringify(totals));
  assert.equal(totals.jobs, 22);

  assert.equal(totals.original, 325);
  if (buying) {
    console.log('Market totals', JSON.stringify(market));
    assert.equal(market.bought + market.passed, totals.jobs);
    assert.ok(market.bought >= 20);
  } else if (again) {
    assert.equal(totals.offered, totals.jobs);
    assert.equal(totals.returns + totals.turnedDown, totals.jobs);
    assert.ok(totals.returns >= 6 && totals.carried >= 89 && totals.turnedDown > 0);
  } else {
    assert.equal(totals.summers, totals.jobs);
    assert.equal(totals.carried + totals.retired, totals.original);
    assert.ok(totals.dismissed > 0 && totals.dismissed < totals.jobs);
  }
}

// Start twice at the same job. A full squad can keep its own players.
// Every contract that runs out should leave one player in the pool.
function checkRenewals() {
  const folder = process.env.CM_RETURN_FIXTURES;
  assert.ok(folder, 'Set CM_RETURN_FIXTURES to the saved offers from --apply');
  const file = '2020_premier2020_1000.json';
  const { saved, job, players } = JSON.parse(readFileSync(join(folder, file), 'utf8'));
  const original = new Set(players.map(([key]) => key));
  assert.equal(original.size, 22);
  for (const pay of [false, true]) {
    cm.restoreEngineRegistrations(previous);
    Math.random = cm.keyedRng('promise-' + file);
    const initial = cm.loadCareer(JSON.stringify(saved));
    assert.equal(initial.clubName, 'Reims');
    let state = reopen(cm.joinClubNow(initial));
    assert.equal(job, 'West Brom');
    assert.equal(state.clubName, job);
    const expiring = state.squad.filter(p => original.has(p.worldRosterKey) && p.contractYears === 1)
      .sort((a, b) => b.rating - a.rating);
    assert.equal(expiring.length, 21);
    assert.equal(cm.squadPlacesUsed(state), 44);
    const available = state.freeAgents.filter(f => cm.freeAgentBlock(state, f) === 'squadFull');
    assert.ok(available.length > 0);
    for (const f of available) assert.equal(cm.signFreeAgent(state, f.name), null);
    const startCap = cm.wageCapOf(state);
    const startBill = cm.wageBill(state);
    const startBudget = state.budget;
    const signed = [];
    const fees = [];
    if (pay) for (const p of expiring) {
      const years = cm.renewalLengthOptions(state, p).find(y => y >= 3);
      assert.ok(years);
      const terms = cm.renewalTerms(p, years);
      const before = JSON.stringify(state);
      const next = cm.renewContract(state, p.id, years);
      assert.ok(before === JSON.stringify(state));
      if (terms.fee > state.budget) {
        assert.equal(next, null);
        continue;
      }
      assert.ok(next);
      assert.equal(next.budget, cm.afterTransferCost(state, terms.fee));
      assert.equal(cm.wageBill(next), cm.wageBill(state) - p.wage + terms.wage);
      assert.equal(cm.wageCapOf(next), startCap);
      assert.equal(cm.squadPlacesUsed(next), 44);
      state = reopen(next);
      const kept = state.squad.find(t => t.id === p.id);
      assert.deepEqual([kept.contractYears, kept.wage], [years, terms.wage]);
      signed.push(kept);
      fees.push(terms.fee);
    }
    const bill = cm.wageBill(state);
    const budget = state.budget;
    assert.equal(Math.round((startBudget - budget) * 100), Math.round(fees.reduce((sum, fee) => sum + fee, 0) * 100));
    if (pay) assert.deepEqual(signed.map(p => p.name), ['Rodrigo De Paul', 'Iñigo Martínez']);
    for (let i = 0; i < 180 && !state.sacked && state.week < state.calendar.length; i++) {
      state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
      if (i % 7 === 0) state = reopen(state);
    }
    assert.ok(!state.sacked);
    assert.equal(state.week, state.calendar.length);
    const reviewed = reopen(cm.finishSeason(state).state);
    state = reopen(cm.openTrainingYear(cm.beginLeagueCoachSeason(cm.startNextSeason(reviewed))));
    assert.equal(state.clubName, job);
    assert.equal(state.season, initial.season + 1);
    const ledger = cm.worldRosterView(state).records;
    const freeLimits = new Set();
    const formerRatings = [];
    const blocked = {};
    for (const key of original) {
      const records = ledger.filter(row => row.key === key);
      assert.equal(records.length, 1);
      const record = records[0];
      const squad = state.squad.filter(p => p.worldRosterKey === key);
      const agents = state.freeAgents.filter(f => f.name === record.player.name);
      const deal = signed.find(p => p.worldRosterKey === key);
      if (deal || record.player.name === 'Wilfried Zaha') {
        assert.equal(agents.length, 0);
        assert.equal(squad.length, 1);
        assert.equal(record.owner, job);
        assert.equal(record.player.contractYears, deal ? deal.contractYears - 1 : 1);
        if (deal) assert.equal(record.player.wage, deal.wage);
        assert.equal(squad[0].wage, record.player.wage);
        assert.equal(squad[0].contractYears, record.player.contractYears);
      } else {
        assert.equal(record.owner, null);
        assert.equal(record.status, 'released');
        assert.equal(squad.length, 0);
        assert.equal(agents.length, 1);
        const reason = cm.freeAgentBlock(state, agents[0]);
        blocked[reason ?? 'available'] = (blocked[reason ?? 'available'] ?? 0) + 1;
        if (reason === 'notInterested') {
          const quote = cm.freeAgentRefusal(state, agents[0]);
          const limit = Number(quote.title.match(/(\d+) OVR/)[1]);
          assert.equal(quote.face, 'Wants a stronger club');
          assert.ok(agents[0].rating > limit);
          freeLimits.add(limit);
          formerRatings.push(agents[0].rating);
        }
        assert.equal(reason, 'notInterested');
        assert.equal(cm.signFreeAgent(state, agents[0].name), null);
      }
    }
    const outsiders = state.freeAgents.filter(f => !f.fromMyClub && !cm.freeAgentBlock(state, f));
    assert.equal(outsiders.length, 6);
    assert.equal(blocked.notInterested, expiring.length - signed.length);
    assert.equal(freeLimits.size, 1);
    console.log('Pool', JSON.stringify({ available: outsiders.length, limit: [...freeLimits],
      lowest: Math.min(...formerRatings), highest: Math.max(...formerRatings) }));
    const cover = outsiders[0];
    const terms = cm.freeAgentTerms(cover, state);
    const covered = reopen(cm.signFreeAgent(state, cover.name));
    assert.equal(cm.squadPlacesUsed(covered), cm.squadPlacesUsed(state) + 1);
    assert.equal(covered.budget, cm.afterTransferCost(state, terms.fee));
    assert.equal(cm.wageBill(covered), cm.wageBill(state) + terms.wage);
    assert.equal(covered.squad.filter(p => p.name === cover.name).length, 1);
    assert.equal(cm.signFreeAgent(covered, cover.name), null);
    assert.deepEqual(covered.seasonSignings.at(-1), { dir: 'in', name: cover.name, fee: 0, bonus: terms.fee });
    assert.ok(!covered.freeAgents.some(f => f.name === cover.name));
    console.log('Cover', cover.name, JSON.stringify(terms), covered.budget);
    console.log('Renewals', JSON.stringify({ pay, startBudget, startBill, startCap, fees, bill, budget, blocked,
      squad: cm.squadPlacesUsed(state), summerBudget: state.budget, summerWages: cm.wageBill(state), summerCap: cm.wageCapOf(state) }));
  }
  console.log('Renewal reloads', totals.reloads);
}
