// Run against all 72 memberships, with and without the post-2017 calendar.
// Keep the 3,121 serialized states from before the new marker was added.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const fields = read('src/data/bundesligaFixtures2018.json');
const archive = read('scripts/data/germanLeague2018.json');
const lateTies = {
  'Schalke 04 2020': ['1. FC Schweinfurt 05', '3 Nov 2020', 6],
  'Bayern Munich 2020': ['1. FC Düren', '15 Oct 2020', 3],
  'Bayern Munich 2021': ['Bremer SV', '25 Aug 2021', 2],
};

export function checkLeague(v, field, club, source) {
  const fixtures = v.rounds.flatMap(r => r.matches);
  const order = field.clubs;
  const flat = field.rounds.flatMap((r, i) => r.map(([d, h, a]) => [d, order[h], order[a], i + 1]));
  assert.deepEqual(fixtures.map(m => [m.date, m.home, m.away, m.sourceRound]),
    flat.sort((a, b) => a[0].localeCompare(b[0])));
  const days = fixtures.filter(m => m.home === club || m.away === club);
  for (const [n, day, actual] of source?.delayed ?? []) {
    assert.equal(days[actual - 1].sourceRound, n);
    assert.equal(days[actual - 1].date, day);
  }
  for (const [i, round] of v.rounds.entries()) {
    assert.equal(round.matches.filter(m => m.home === club || m.away === club).length, 1);
    for (const m of round.matches) {
      assert.ok(m.date <= days[i].date);
      if (i) assert.ok(m.date > days[i - 1].date);
    }
  }
  for (const team of v.table) {
    let points = 0, gf = 0, ga = 0;
    for (const m of fixtures.filter(m => m.home === team.club || m.away === team.club)) {
      const [f, a] = m.home === team.club ? [m.homeGoals, m.awayGoals] : [m.awayGoals, m.homeGoals];
      gf += f;
      ga += a;
      points += f > a ? 3 : Number(f === a);
    }
    assert.deepEqual([team.played, team.goalsFor, team.goalsAgainst, team.points], [34, gf, ga, points]);
  }
}

export async function verifyLaterLeague(game, { sign, begin, seed, reload, sample }, browser) {
  const { E, league } = game;
  const cases = {};
  const bremen = sign('Werder Bremen', 2000, 13);
  for (const current of [false, true]) {
    const counts = { reads: 0, league: 0, ties: 0, late: 0 };
    for (const year of [2020, 2021, 2018, 2019]) {
      const field = fields[year];
      const order = game.historicalBundesligaMembers(year, 'Bayern Munich');
      assert.deepEqual(field.clubs, order);
      for (const club of [...order].sort((a, b) => Number(b === 'Schalke 04') - Number(a === 'Schalke 04'))) {
        const history = bremen.seasons.map(row => ({ ...row, year: row.year + year - 2005 }));
        const signed = { ...bremen, seasons: history, currentClub: club, ...(current && { germanLeagueThrough: 2021 }) };
        let state = begin(signed);
        const ledger = state.pendingPlayedLeague.ledger;
        assert.equal(ledger.year, year);
        assert.equal(ledger.germanCalendar, current ? 'bundesliga-v1' : undefined);
        assert.equal(ledger.germanGroupStatus, undefined);
        const date = field.cup[order.indexOf(club)];
        const source = archive.find(r => r.year === year).exceptions.find(c => c.club === club);
        const after = source?.cupAfter ?? 0;
        const opening = state.pendingPlayedLeague.pokal.opening;
        if (current) {
          const stripped = { ...state };
          delete stripped.germanLeagueThrough;
          assert.equal(E.readPendingPlayedLeague(stripped), null);
          assert.equal(opening.date, date);
          assert.equal(opening.afterLeague, after);
          assert.equal(game.bundesligaCalendar({ ...ledger, germanCalendar: 'bundesliga-qualifying-v1' }), undefined);
          if (after) {
            counts.late++;
            assert.deepEqual([opening.opponent, game.pokalDateText(opening), after], lateTies[club + ' ' + year]);
          }
        } else assert.equal(opening, undefined);
        let played = 0;
        for (let i = 0; i < 100; i++) {
          const v = E.readPendingPlayedLeague(state);
          assert.ok(v, club + ' lost checkpoint ' + i);
          counts.reads++;
          const c = E.pokalMatchView(state);
          let action;
          if (c) {
            if (c.step === 'ready') {
              if (played === 0 && current) {
                assert.equal(c.opening.date, date);
                assert.equal(v.roundsPlayed, after);
                assert.equal(c.opponent, opening.opponent);
                if (after) cases[club === 'Schalke 04' ? 'schweinfurt' : year === 2020 ? 'duren' : 'bremer'] = state;
              }
              played++;
            }
            action = { kind: 'pokal', fixture: c.fixture, step: c.step === 'ready' ? 'sim' : 'confirm' };
          } else if (v.pending) action = { kind: 'goal', id: v.pending.id, choice: 'fast' };
          else if (v.tiebreak) action = { kind: 'tiebreak', id: v.tiebreak.id };
          else if (v.state === 'finished') {
            seed(15);
            action = { kind: 'finish' };
          } else action = { kind: 'round' };
          const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
          assert.ok(next !== state, JSON.stringify(action));
          state = reload(next);
          if (action.kind === 'finish') break;
        }
        const row = state.seasons.at(-1);
        const saved = E.readCareerPlayedLeague(row);
        assert.ok(saved, club);
        const v = league.playedLeagueView(saved);
        assert.equal(v.roundsPlayed, 34);
        assert.equal(v.rounds.flatMap(r => r.matches).length, 306);
        const competitions = game.savedSeasonCompetitions(state, row);
        const calendar = game.cupCalendar(competitions, 34);
        const domestic = calendar.filter(g => g.competition === 'domestic');
        assert.equal(domestic.length, played);
        if (current) {
          assert.equal(domestic[0].match.pokalOpening.date, date);
          assert.equal(domestic[0].afterLeague, after);
          assert.equal(domestic[0].dateLabel, game.pokalDateText(opening));
          checkLeague(v, field, club, source);
          const totals = competitions.find(c => c.id === 'domestic').pokalTotals;
          const selected = (competitions.find(c => c.id === 'club')?.matches ?? []).filter(m => m.playerGoals !== undefined);
          assert.equal(row.apps, v.stats.apps + totals.apps + selected.length);
          assert.equal(row.goals, v.stats.goals + totals.goals + selected.reduce((n, m) => n + m.playerGoals, 0));
          assert.equal(row.assists, v.stats.assists + totals.assists + (row.clubCupRun?.playerAssists ?? 0));
        } else assert.equal(domestic[0].match.pokalOpening, undefined);
        counts.league += 306;
        counts.ties += played;
      }
      console.log(current ? 'Dated' : 'Undated', year, counts);
    }
    assert.equal(counts.late, current ? 3 : 0);
    assert.equal(counts.league, 22032);
    if (!current) {
      const { reads, digest } = sample();
      assert.equal(reads, 3121);
      assert.equal(digest, 'c928100fe620f1e0efe949339346e0fcfbdc963f7e58d56f2461d7f1aee83d91');
    }
  }
  const combined = sample();
  assert.equal(combined.reads, 6207);
  assert.equal(combined.digest, 'f98c12989490215fb00f02b8096b76c6b5b9ad44bb0b38b7e7848e81635f955f');
  if (browser) {
    const { verifyGermanWindows } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanWindows(game, cases);
  }
}
