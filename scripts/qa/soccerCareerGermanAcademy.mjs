// Run node scripts/qa/soccerCareerGermanEntry.mjs --academy from the repository root.
// Test data comes from the two-leg sources and the earlier league tables,
// independently of the runtime draw. The real scores never choose a winner here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ledger = JSON.parse(readFileSync(new URL('../data/germanOpeningFields.json', import.meta.url)));
const calls = ['attack', 'contain', 'balance'];
const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };

export function verifyAcademy(game, play, seed) {
  const { E, saves, clubKeyOf, currentCupClub, clubCupEntry, historicalBundesligaMembers, leaguePathView,
    playCareerQualifier, germanLegDate } = game;
  const clubs = E.FALLBACK_CLUBS;
  const counts = { clubs: 0, direct: 0, paths: 0, ties: 0, signed: 0, quick: 0, matchday: 0, reads: 0,
    advanced: 0, out: 0, finishes: 0, changed: 0 };
  const examples = [];
  function reload(career) {
    const result = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(career, 1));
    assert.ok(saves.isSoccerCareerSave(result));
    counts.reads++;
    return E.repairCareer(result);
  }
  function offersFor(start, age, club) {
    const era = String(start) + '-' + String(start + 4).slice(-2);
    seed(2311597295);
    let state = {
      ...E.initCareer('Jo Fields', 'Germany', 'ST', era, stats, 81, start, clubs, null, 88,
        null, null, club, age === 13 ? 13 : undefined),
      growthCurveVersion: 1, historicalLeagueFields: 1, historicalPremier: 1,
      historicalBundesliga: 1, historicalPokalPlayer: 1, historicalPokalPlay: 1,
      historicalPokalKicks: 1, historicalPokalExtraTime: 1, historicalPokalCalendar: 1,
      historicalPokalFrom: 2022, germanLeaguePhaseCalendar: 1, germanOpeningEntry: 1,
      germanOpeningFrom: 2005, historicalLaLiga: 1, historicalLigue1: 1, europeanAccess: 2,
      ...(start < 2020 && { europeanKnockoutRules: 1 }),
    };
    seed(12309);
    for (let i = age; i < 17; i++) state = reload(E.advanceYouthYear(state, clubs));
    assert.equal(state.phase, 'contract_offer');
    assert.equal(E.nextSeasonYear(state), start + 18 - age);
    return state;
  }
  const current = state => clubCupEntry(state, E.nextSeasonYear(state), currentCupClub(state));
  function resultFor(state) {
    const entry = current(state);
    return entry.path ? leaguePathView(entry.path, true).through : entry.status === 'in';
  }
  function checkReport(start, done, played) {
    const row = done.seasons.at(-1), run = done.lastUCLResult;
    assert.equal(row.year, E.nextSeasonYear(start));
    assert.equal(row.club, start.currentClub);
    assert.equal(run.qualified, resultFor(start), row.club + ' ' + row.year);
    assert.deepEqual(run.qualifying, current(start).path);
    assert.deepEqual(row.clubCupRun, run.qualified || run.qualifying ? run : undefined);
    assert.equal(done.qualifyingPath, undefined);
    assert.equal(Boolean(row.playedLeague), played);
    if (run.qualifying) {
      const tie = leaguePathView(run.qualifying, true).rounds[0][0];
      const excluded = new Set(tie.teams.map(clubKeyOf));
      const games = [...run.matches, ...(run.firstStage?.stages.flatMap(stage => stage.games) ?? [])];
      assert.equal(games.some(m => excluded.has(clubKeyOf(m.opponent))), false);
      if (!run.qualified) {
        assert.equal(run.result, 'Qualifying');
        assert.equal(run.playerGoals, 0);
        assert.equal(games.length, 0);
      }
    }
    if (played) counts.matchday++;
    else counts.quick++;
    if (row.year >= 2017 || !row.leagueFinish || row.leagueSize !== 18) return;
    const next = clubCupEntry(done, row.year + 1, currentCupClub(start));
    const cutoff = row.year < 2011 ? 3 : 4;
    const holder = run.result === 'Winner';
    const playOff = !holder && row.leagueFinish === cutoff;
    assert.equal(next.status, holder || row.leagueFinish < cutoff ? 'in' : playOff ? 'draw' : 'out');
    assert.equal(Boolean(next.path), playOff);
    assert.equal(next.path?.calls.length ?? 0, 0);
    counts.finishes++;
  }

  // These are the nine first senior seasons available from the creator.
  for (const start of [2000, 2005, 2010, 2015, 2020]) for (const age of [13, 16]) {
    const year = start + 18 - age;
    if (year < 2005) continue;
    const record = ledger.find(r => r.year === year);
    for (const name of historicalBundesligaMembers(year, 'Bayern Munich')) {
      const offers = offersFor(start, age, name);
      const expected = record.direct.includes(name) ? 'in' : record.qualifying?.club === name ? 'draw' : 'out';
      const club = { name, country: 'Germany', league: 'Bundesliga', tier: 3 };
      const entry = clubCupEntry(offers, year, club);
      assert.equal(entry.status, expected);
      const old = clubCupEntry({ ...offers, germanOpeningFrom: undefined }, year, club);
      if (old.status !== expected) counts.changed++;
      const offer = offers.pendingOffers.find(o => o.club.name === name);
      if (!offer) continue;
      seed(12310);
      const signed = reload(E.acceptOffer(offers, offer));
      assert.equal(signed.currentClub, name);
      assert.deepEqual(current(signed), entry);
      assert.deepEqual(clubCupEntry(offers, year, offer.club), entry);
      counts.signed++;
      const begun = entry.path ? reload(playCareerQualifier(signed, 0, 'attack')) : signed;
      seed(1388345438);
      checkReport(begun, reload(E.advanceProSeason(begun, clubs, true)), false);
      if (entry.path) {
        const end = reload(playCareerQualifier(begun, 1, 'contain'));
        const played = play(end, reload, counts);
        checkReport(end, played, true);
        examples.push({ year, offers, signed, begun, end, played });
      }
    }
  }
  assert.equal(counts.signed, 64);
  assert.equal(counts.changed, 25);
  assert.deepEqual(examples.map(e => e.year), [2005, 2010, 2007, 2015]);

  // Exercise every edition, including years between the creator's presets.
  // A constructed employer here is a rule check, never counted as a signed offer.
  const template = examples[0].signed;
  for (const { year, direct, qualifying } of ledger.filter(r => r.year < 2022)) {
    const members = historicalBundesligaMembers(year, 'Bayern Munich');
    assert.equal(members.length, 18);
    const seasons = template.seasons.map(s => ({ ...s, year: s.year + year - 2005 }));
    for (const name of members) {
      const state = { ...template, seasons, currentClub: name };
      const expected = direct.includes(name) ? 'in' : qualifying?.club === name ? 'draw' : 'out';
      for (const tier of [1, 4]) {
        const entry = current({ ...state, currentClubTier: tier });
        assert.equal(entry.status, expected, year + ' ' + name);
        assert.equal(Boolean(entry.path), expected === 'draw');
      }
      counts.clubs++;
      if (expected === 'in') counts.direct++;
      if (expected !== 'draw') continue;
      counts.paths++;
      const winners = new Set();
      const [first, second] = qualifying.legs;
      for (let n = 0; n < 100; n++) {
        const career = { ...state, playerName: 'Starter ' + n };
        const path = current(career).path;
        for (const [index, leg] of qualifying.legs.entries()) {
          assert.equal(germanLegDate(path, index + 1), Number(leg[0].slice(-2)) + ' Aug ' + year);
        }
        const view = leaguePathView(path);
        assert.deepEqual([view.next.home, view.next.away], first.slice(1, 3));
        assert.equal(view.rounds[0][0].legs.length, 0);
        const half = playCareerQualifier(career, 0, calls[n % 3]);
        const mid = leaguePathView(current(half).path);
        assert.deepEqual([mid.next.home, mid.next.away], second.slice(1, 3));
        assert.equal(mid.rounds[0][0].legs.length, 1);
        assert.equal(mid.winners.length, 0);
        const end = playCareerQualifier(half, 1, calls[Math.floor(n / 3) % 3]);
        const result = leaguePathView(current(end).path);
        const tie = result.rounds[0][0];
        assert.deepEqual(tie.legs[0], mid.rounds[0][0].legs[0]);
        const [a, b] = tie.legs.map(leg => leg.goals.map((v, i) => v + (leg.extra?.[i] ?? 0)));
        const margin = (a[0] + b[1]) - (b[0] + a[1]);
        const decision = margin || b[1] - a[1];
        let winner;
        if (decision) winner = first[decision > 0 ? 1 : 2];
        else {
          const [left, right] = tie.legs[1].shootout.score;
          assert.notEqual(left, right);
          winner = second[left > right ? 1 : 2];
        }
        assert.equal(tie.winner, winner);
        assert.equal(result.through, winner === name);
        assert.equal(E.canOfferContinentalFinal(end), result.through);
        winners.add(winner);
        if (result.through) counts.advanced++;
        else counts.out++;
      }
      assert.equal(winners.size, 2);
    }
  }
  assert.equal(counts.clubs, 306);
  assert.equal(counts.direct, 48);
  assert.equal(counts.paths, 13);
  assert.equal(counts.advanced + counts.out, 1300);
  assert.ok(counts.finishes > 0);
  console.log('Earlier German entry audit', JSON.stringify(counts));
  return examples;
}
