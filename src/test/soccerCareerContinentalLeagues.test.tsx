import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PlayedLeagueOffer, PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, careerPlayedDivision,
  FALLBACK_CLUBS as clubs, initCareer, readCareerPlayedLeague, readPendingPlayedLeague, type CareerState,
} from '@/lib/soccerCareerEngine';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { clubCupEntry, entryReason } from '@/lib/soccerCareerCupEntry';
import { openPlayedLeague, playedLeagueFinalOrder, playedLeagueView, readPlayedLeague, settlePlayedLeagueTiebreak } from '@/lib/soccerCareerPlayedLeague';
import { leagueWorldForYear, PYRAMIDS } from '@/lib/soccerCareerLeagueWorld';
import { isPlayedLeagueName, playedFormats, playedMatchdays } from '@/lib/soccerCareerPlayedFormats';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function seed(value: number) {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-10-31T12:00:00Z'));
  vi.spyOn(Math, 'random').mockImplementation(() => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  });
}

function reload(career: CareerState) {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(career, 1));
  if (!isSoccerCareerSave(saved)) throw Error('Save rejected after a match action');
  return saved as CareerState;
}

function sign(club: string, country: string) {
  seed(2311597295);
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = initCareer('Alex', country, 'CM', '2020s', stats, 76, 2026, clubs, null, 88, null, null, club);
  seed(12309);
  const offers = advanceYouthYear(youth, clubs);
  const home = offers.pendingOffers.find(offer => offer.club.name === club);
  if (!home) throw Error('No academy offer from ' + club);
  seed(12310);
  return acceptOffer(offers, home);
}

const view = (career: CareerState) => readPendingPlayedLeague(career)!;
const divisions = [
  ['Bundesliga', 'Bayern Munich', 'Germany', 34, 4, 2],
  ['2. Bundesliga', 'Wolfsburg', 'Germany', 34, 0, 2],
  ['Ligue 1', 'PSG', 'France', 34, 3, 2],
  ['Ligue 2', 'Metz', 'France', 34, 0, 2],
  ['Serie A', 'Inter Milan', 'Italy', 38, 4, 3],
  ['Serie B', 'Cremonese', 'Italy', 38, 0, 3],
  ['La Liga', 'Real Madrid', 'Spain', 38, 4, 3],
  ['Segunda Division', 'Real Oviedo', 'Spain', 38, 0, 3],
] as const;

it.each(divisions)('carries the live %s table through reload, settlement and the summer', (league, club, country, days, places, movers) => {
  const signed = sign(club, country);
  const before = JSON.stringify(signed);
  expect(careerPlayedDivision(signed, clubs)).toBe(league);
  expect(playedMatchdays(league)).toBe(days);
  seed(1388345438);
  let current = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(JSON.stringify(signed)).toBe(before);
  const start = view(current);
  expect(start).toMatchObject({ league, totalRounds: days, qualifiedPlaces: places,
    promotionPlaces: places ? 0 : movers, relegationPlaces: places ? movers : 0 });
  expect(start.book).toBeUndefined();
  const field = start.table.map(row => row.club);
  const size = days / 2 + 1;
  expect(new Set(field).size).toBe(size);
  const fixture = start.nextOwn!.id;
  const kickoff = { kind: 'kickoff', fixture } as const;
  const live = advanceCareerPlayedLeague(current, clubs, kickoff);
  current = reload(live);
  expect(view(current).live).toEqual(view(live).live);
  expect(view(current).live!.fixture).toBe(fixture);
  expect(advanceCareerPlayedLeague(current, clubs, kickoff)).toBe(current);
  for (let n = 0; n < 3 && view(current).live!.stop; n++) {
    const stop = view(current).live!.stop!;
    const call = { kind: 'match-call', id: stop.id, choice: 'fast' } as const;
    current = reload(advanceCareerPlayedLeague(current, clubs, call));
    expect(advanceCareerPlayedLeague(current, clubs, call)).toBe(current);
  }
  const whistle = { kind: 'whistle', fixture } as const;
  current = reload(advanceCareerPlayedLeague(current, clubs, whistle));
  expect(view(current).roundsPlayed).toBe(1);
  expect(advanceCareerPlayedLeague(current, clubs, whistle)).toBe(current);
  const game = render(<PlayedLeagueSeason view={view(current)} disabled={false} />);
  expect(screen.getByRole('region', { name: 'League race' })).toHaveTextContent(`${days - 1} matches left`);
  for (let step = 0; step < days * 2; step++) {
    const v = view(current);
    if (v.state === 'finished') break;
    current = reload(advanceCareerPlayedLeague(current, clubs,
      v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
          : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' }));
  }
  const final = view(current);
  expect(final.state).toBe('finished');
  const matches = final.rounds.flatMap(round => round.matches);
  expect(matches).toHaveLength(size * (size - 1));
  expect(new Set(matches.map(m => m.home + '|' + m.away)).size).toBe(matches.length);
  expect(matches.every(m => m.home !== m.away && m.homeGoals !== null && m.awayGoals !== null)).toBe(true);
  for (const row of final.table) {
    const scores = matches.flatMap(m => m.home === row.club ? [[m.homeGoals!, m.awayGoals!]]
      : m.away === row.club ? [[m.awayGoals!, m.homeGoals!]] : []);
    expect(scores).toHaveLength(days);
    const wins = scores.filter(([a,b]) => a > b).length;
    const draws = scores.filter(([a,b]) => a === b).length;
    expect(row).toMatchObject({ played: days, wins, draws, losses: days - wins - draws, points: 3 * wins + draws,
      goalsFor: scores.reduce((s, [a]) => s + a, 0), goalsAgainst: scores.reduce((s, [,b]) => s + b, 0) });
  }
  game.rerender(<PlayedLeagueSeason view={final} disabled={false} />);
  expect(screen.getByRole('region', { name: 'League race' })).toHaveTextContent('Final table');
  fireEvent.click(screen.getByText(`Other results · Matchday ${days}`));
  const others = screen.getByRole('list', { name: 'Other results' });
  expect(others.children).toHaveLength(size / 2 - 1);
  expect(others).not.toHaveTextContent(club);
  for (const m of final.rounds.at(-1)!.matches.filter(m => m.home !== club && m.away !== club)) {
    expect(others).toHaveTextContent(m.home + m.homeGoals + '-' + m.awayGoals + m.away);
  }
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  expect(screen.getByRole('table').querySelectorAll('tbody tr')).toHaveLength(size);
  fireEvent.click(screen.getByText('How do ties work?'));
  if (league === 'Serie A') expect(screen.getByText(/last safe spot/)).toBeVisible();
  const sort = screen.getByRole('combobox', { name: 'Sort standings' });
  const original = final.table.map(r => r.club);
  const names = () => [...game.container.querySelectorAll('[data-played-league-table-club]')]
    .map(el => el.getAttribute('data-played-league-table-club'));
  for (const key of ['goalsFor', 'wins', 'goalsAgainst', 'goalDifference'] as const) {
    fireEvent.change(sort, { target: { value: key } });
    const ranked = [...final.table].sort((a,b) => key === 'goalsAgainst' ? a[key] - b[key] : b[key] - a[key]);
    expect(names()).toEqual(ranked.map(r => r.club));
    expect(final.table.map(r => r.club)).toEqual(original);
  }
  fireEvent.change(sort, { target: { value: 'club' } });
  expect(names()).toEqual([...original].sort((a,b) => a.localeCompare(b)));
  fireEvent.change(sort, { target: { value: 'place' } });
  expect(names()).toEqual(original);
  seed(44);
  const done = reload(advanceCareerPlayedLeague(current, clubs, { kind: 'finish' }));
  expect(advanceCareerPlayedLeague(done, clubs, { kind: 'finish' })).toBe(done);
  const season = done.seasons.at(-1)!;
  const order = final.table.map(row => row.club);
  expect(playedLeagueView(readCareerPlayedLeague(season)!)).toEqual(final);
  const shuffled = structuredClone(season);
  shuffled.leagueWorld!.members.reverse();
  expect(readCareerPlayedLeague(shuffled)).toBeNull();
  expect(season.leagueApps).toBe(final.stats.apps);
  expect(season.leagueWorld?.champion).toBe(order[0]);
  expect(done.phone?.world?.leagues[league]).toBe(order[0]);
  const pair = PYRAMIDS.find(p => p.upper === league || p.lower === league)!;
  const next = done.leagueWorld!.leagues;
  expect(new Set([...next[pair.upper], ...next[pair.lower]]).size).toBe(2 * size);
  const moving = places ? order.slice(-movers) : order.slice(0, movers);
  expect(season.leagueWorld!.movements!.map(move => move.club)).toEqual(moving);
  for (const name of moving) expect(next[places ? pair.lower : pair.upper]).toContain(name);
  const nextLeague = next[pair.upper].includes(club) ? pair.upper : pair.lower;
  expect(careerPlayedDivision({ ...done, phase: 'playing' }, clubs)).toBe(nextLeague);
  for (const [i, name] of order.entries()) {
    const entry = clubCupEntry(done, season.year + 1, { name, country, tier: 1, league });
    if (entry.reason === 'holders') continue;
    expect(entry).toMatchObject({ status: i < places ? 'in' : 'out', reason: 'table', rank: i + 1 });
    expect(entryReason(entry, 1)).toContain(`${league} finish · ${i + 1} of ${size}`);
  }
}, 30000);

it('describes the shortened Spanish second tier and keeps unsupported inputs out', () => {
  const league = 'Segunda Division';
  render(<PlayedLeagueOffer league={league} roundCount={playedMatchdays(league)} onStart={() => {}} />);
  expect(screen.getByText(/two reserve teams/)).toBeVisible();
  expect(screen.getByText(/20 clubs/)).toHaveTextContent('Top 3 go up');
  expect(screen.queryByText(/Championship/)).toBeNull();
  const world = leagueWorldForYear(sign('Real Madrid', 'Spain'), clubs, 2026)!;
  expect(Object.keys(playedFormats).sort()).toEqual(Object.keys(world.leagues).sort());
  for (const [name, format] of Object.entries(playedFormats)) expect(world.leagues[name]).toHaveLength(format.clubs);
  for (const name of ['constructor', '__proto__', 'Missing', null]) {
    expect(isPlayedLeagueName(name)).toBe(false);
    expect(readPlayedLeague({ league: name })).toBeNull();
  }
});

it('does not start a live league across a duplicated or foreign club, a ban or a historical season', () => {
  const career = sign('PSG', 'France');
  const world = leagueWorldForYear(career, clubs, 2026)!;
  const lower = world.leagues['Ligue 2'].slice();
  for (const invalid of ['PSG', 'Bayern Munich']) {
    const leagues = { ...world.leagues, 'Ligue 2': [invalid, ...lower.slice(1)] };
    expect(careerPlayedDivision({ ...career, leagueWorld: { ...world, leagues } }, clubs)).toBeNull();
  }
  expect(careerPlayedDivision({ ...career, matchFixBanned: 2 }, clubs)).toBeNull();
  const earlier = structuredClone(career);
  earlier.seasons.forEach(row => { row.year -= 12; });
  expect(careerPlayedDivision(earlier, clubs)).toBeNull();
  const automatic = advanceProSeason(career, clubs, true);
  expect(automatic.pendingPlayedLeague).toBeUndefined();
  expect(automatic.seasons.at(-1)?.playedLeague).toBeUndefined();
});

it.each(['La Liga', 'Bundesliga', 'Serie A'] as const)('breaks a tie on points using the %s rules', league => {
  const n = playedFormats[league].clubs;
  const members = Array.from({ length: n }, (_, slot) => ({ club: 'Club ' + slot, strength: 64 }));
  const club = members[n - 1].club;
  const ledger = openPlayedLeague({ league, club, members, year: 2026, seed: 3,
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(playedMatchdays(league)).fill(null) } })!;
  // Club 1 wins head to head 3-1. Club 0 wins on overall goal difference.
  ledger.rounds = playedLeagueView(ledger)!.rounds.map(({ matches }) => {
    const scores = matches.map(({ home, away }): [number, number] => {
      const h = members.findIndex(m => m.club === home), a = members.findIndex(m => m.club === away);
      if (h + a === 1) return h === 0 ? [1, 0] : [3, 0];
      const margin = Math.min(h, a) === 0 && Math.max(h, a) === 2 ? 4 : 1;
      return h < a ? [margin, 0] : [0, margin];
    });
    const own = matches.findIndex(m => m.home === club || m.away === club);
    return { scores, appearance: null, goals: [{ minute: 62, side: scores[own][0] ? 'home' : 'away' }] };
  });
  const final = playedLeagueView(ledger)!;
  expect(final.table[0].points).toBe(final.table[1].points);
  if (league === 'Serie A') {
    expect(playedLeagueFinalOrder(ledger)).toBeNull();
    const settled = settlePlayedLeagueTiebreak(ledger, final.tiebreak!.id);
    expect(playedLeagueFinalOrder(settled)![0]).toBe(playedLeagueView(settled)!.tiebreakResults[0].winner);
    expect(settled.rounds).toEqual(ledger.rounds);
  } else expect(playedLeagueFinalOrder(ledger)![0]).toBe(league === 'La Liga' ? 'Club 1' : 'Club 0');
});
