import { expect, it } from 'vitest';
import { italianCardPlan, italianOpening, settleItalianCards, validItalianRules,
  type ItalianCardRules } from '@/lib/soccerCareerItalianDiscipline';
import { historicalSerieAMembers } from '@/lib/soccerCareerHistoricalSerieA';
import { italianLeagueModel } from '@/lib/soccerCareerLiveMatch';
import { leagueAbsences, validTransferBan, type PersonalCard, type TransferredBan } from '@/lib/soccerCareerPersonalDiscipline';
import { advancePlayedLeague, leagueDiscipline, openPlayedLeague, playedLeagueView, readPlayedLeague,
  type PlayedLeagueInput } from '@/lib/soccerCareerPlayedLeague';

const yellow: PersonalCard = { minute: 18, kind: 'yellow' };
const club = 'Inter Milan';
it('keeps a transfer, club ban and injury in separate slots even on a shorter calendar', () => {
  const row = { suspensionMatches: 2, injuryWeeks: 4 };
  const transfer: TransferredBan = { origin: 'Italy', reason: 'red' };
  for (const rounds of [34, 38]) {
    expect(leagueAbsences(rounds, rounds, row, transfer)).toEqual({ unavailable: 2, firstFit: 3, injuryLength: 0 });
    expect(leagueAbsences(rounds, rounds - 3, row, transfer)).toEqual({ unavailable: 2, firstFit: 3, injuryLength: 0 });
    expect(leagueAbsences(rounds, rounds - 4, row, transfer)).toEqual({ unavailable: 2, firstFit: 3, injuryLength: 1 });
    expect(leagueAbsences(rounds, rounds - 6, row, transfer)).toEqual({ unavailable: 2, firstFit: 3, injuryLength: 3 });
  }
});

function input(year: number, seed = 96): PlayedLeagueInput {
  return { club, year, seed, league: 'Serie A', italianCalendar: 'serie-a-v1', italianModel: italianLeagueModel(year),
    italianDiscipline: { v: 1 },
    members: historicalSerieAMembers(year, club)!.map(name => ({ club: name, strength: 70 })),
    player: { position: 'CB', goalShare: .05, assistShare: .35, appearances: Array(38).fill({ onAt: 1, offAt: 91 }) } };
}

// Compare cumulative numbers, independently of the engine's per-cycle limits.
it.each([
  { years: [2005, 2006, 2007], bans: [4, 8, 11, 13, 14, 15] },
  { years: [2008, 2009, 2010, 2011, 2012, 2013, 2014], bans: [4, 8, 12, 15, 17, 18, 19] },
  { years: [2015, 2016, 2017, 2018], bans: [5, 10, 15, 19, 22, 24, 25, 26] },
  { years: [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2041], bans: [5, 10, 14, 17, 19, 20, 21] },
])('serves every step once across the Italian seasons starting in $years', ({ years, bans }) => {
  for (const year of years) {
    let before = italianOpening(year);
    const observed: number[] = [];
    for (let y = 1; y <= bans.at(-1)!; y++) {
      const last = y === bans.at(-1);
      const next = settleItalianCards(before, { yellowsBefore: before.cycle, cards: [yellow] }, last);
      expect(before.yellowCards).toBe(y - 1);
      expect(next.after.yellowCards).toBe(y);
      if (last) expect(next.carry).toBe('accumulation');
      else expect(next.carry).toBeUndefined();
      before = next.after;
      if (!next.ban) continue;
      observed.push(y);
      expect(before.cycle).toBe(0);
      if (!last) before = settleItalianCards(before, { cards: [], suspended: next.ban, yellowsBefore: 0 }, false).after;
    }
    expect(observed).toEqual(bans);
    expect(before.suspensions).toBe(bans.length - 1);
    expect(italianOpening(year + 1).cycle).toBe(0);
  }
});

it('counts both bookings from a dismissal but leaves the active accumulation one away', () => {
  const before = { ...italianOpening(2025), cycle: 4, yellowCards: 4 };
  const result = settleItalianCards(before, { yellowsBefore: 4, cards: [yellow, { minute: 37, kind: 'second-yellow' }] }, true);
  expect(result).toMatchObject({ after: { cycle: 4, yellowCards: 6, redCards: 1, suspensions: 0 },
    ban: 'second-yellow', carry: 'second-yellow' });
  const straight = settleItalianCards(before, { yellowsBefore: 4, cards: [{ minute: 90, kind: 'red' }] }, true);
  expect(straight.carry).toBe('red');
  expect(straight.after.cycle).toBe(4);
  expect(straight.after.yellowCards).toBe(4);
});

it.each([2005, 2007, 2008, 2014, 2015, 2018, 2019, 2020, 2025])('protects the %i edition without redrawing the opener', year => {
  const row = input(year);
  const opening = openPlayedLeague(row)!;
  const prior = openPlayedLeague({ ...row, italianDiscipline: undefined })!;
  expect(readPlayedLeague(prior)).toEqual(prior);
  expect(opening.edition).toBe(prior.edition);
  expect(italianCardPlan(prior)).toBeUndefined();
  expect(leagueDiscipline(prior)).toBeUndefined();
  expect(leagueDiscipline(opening)).toEqual(italianOpening(year));
  const current = advancePlayedLeague(opening);
  expect(current.rounds[0].scores).toEqual(advancePlayedLeague(prior).rounds[0].scores);
  expect(readPlayedLeague(JSON.parse(JSON.stringify(current)))).toEqual(current);
  expect(readPlayedLeague({ ...current, italianDisciplineSeal: undefined })).toBeNull();
  expect(readPlayedLeague({ ...current, italianDiscipline: { v: 1, captain: 'calm' } })).toBeNull();
  expect(readPlayedLeague({ ...current, italianDiscipline: undefined })).toBeNull();
  expect(readPlayedLeague({ ...current, spanishDiscipline: { v: 1 } })).toBeNull();
});

it('accepts only known rules, competition, dismissal and captain choices', () => {
  expect(validItalianRules({ v: 1 }, 'Serie A', 2004)).toBe(false);
  expect(validItalianRules({ v: 1 }, 'Serie B', 2026)).toBe(false);
  expect(validItalianRules({ v: 1, openingBan: 'red' }, 'Serie B', 2025)).toBe(false);
  expect(validItalianRules({ v: 1, openingBan: 'accumulation' }, 'Serie B', 2026)).toBe(true);
  expect(validItalianRules({ v: 1, openingBan: 'red', captain: 'calm' }, 'Serie B', 2026)).toBe(false);
  for (const invalid of [null, {}, { v: 2 }, { v: 1, openingBan: 'five-yellows' }, { v: 1, captain: 'off' }, { v: 1, extra: 1 }]) {
    expect(openPlayedLeague({ ...input(2025), italianDiscipline: invalid as ItalianCardRules })).toBeNull();
  }
});

it('accepts an earned Spanish red in Italy, rules out a Spanish final-day fifth and rejects double service', () => {
  const ban: TransferredBan = { origin: 'Spain', reason: 'red' };
  expect(validTransferBan({ ...ban, reason: 'accumulation' }, 'Serie A', 2025)).toBe(false);
  expect(validTransferBan(ban, 'La Liga', 2025)).toBe(false);
  expect(validTransferBan(ban, 'Serie A', 2024)).toBe(false);
  const base = input(2025);
  expect(openPlayedLeague({ ...base, transferredBan: ban })).toBeNull();
  const incoming = { ...base, transferredBan: ban, player: { ...base.player, appearances: [null, ...base.player.appearances.slice(1)] } };
  const first = openPlayedLeague(incoming)!;
  expect(openPlayedLeague({ ...incoming, italianDiscipline: { v: 1, openingBan: 'red' } })).toBeNull();
  expect(readPlayedLeague({ ...first, transferredBan: undefined })).toBeNull();
  expect(readPlayedLeague({ ...first, transferredBan: { ...ban, origin: 'Italy' } })).toBeNull();
  expect(readPlayedLeague({ ...first, transferBanSeal: undefined })).toBeNull();
  expect(playedLeagueView(first)?.nextOwn?.personalDiscipline).toMatchObject({ suspended: 'red', transferredFrom: 'Spain' });
  const second = advancePlayedLeague(first);
  expect(leagueDiscipline(second)).toEqual({ ...italianOpening(2025), suspensions: 1 });
  expect(playedLeagueView(second)?.nextOwn?.personalDiscipline?.back).toBe(true);
});
