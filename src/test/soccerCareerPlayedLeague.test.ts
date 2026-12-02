import { describe, expect, it, vi } from 'vitest';
import {
  advancePlayedLeague, openPlayedLeague, playedLeagueFinalOrder, playedLeagueView,
  readPlayedLeague, resolvePlayedLeagueGoal, settlePlayedLeagueTiebreak,
  type PlayedLeague, type PlayedLeagueInput, type PlayedLeagueName,
} from '@/lib/soccerCareerPlayedLeague';

function input(league: PlayedLeagueName, seed = 1): PlayedLeagueInput {
  const size = league === 'Premier League' ? 20 : 24;
  const members = Array.from({ length: size }, (_, i) => ({ club: 'Test club ' + (i + 1), strength: 65 }));
  return { league, seed, year: 2031, club: members[0].club, members, player: {
    position: 'ST', goalShare: 0.3, assistShare: 0.25,
    appearances: Array.from({ length: 2 * (size - 1) }, (_, i) =>
      i % 7 === 0 ? null : i % 3 === 0 ? { onAt: 72, offAt: 91 } : { onAt: 1, offAt: 91 }),
  } };
}

function regularSeason(start: PlayedLeague): PlayedLeague {
  let current = start;
  const total = (start.members.length - 1) * 2;
  for (let i = 0; i < total + 2 && current.rounds.length < total; i++) {
    current = current.pending ? resolvePlayedLeagueGoal(current, current.pending.id, 'fast') : advancePlayedLeague(current);
  }
  expect(current.rounds).toHaveLength(total);
  return current;
}

function completed(start: PlayedLeague): PlayedLeague {
  let current = regularSeason(start);
  for (let i = 0; i < start.members.length; i++) {
    const tie = playedLeagueView(current)?.tiebreak;
    if (!tie) break;
    current = settlePlayedLeagueTiebreak(current, tie.id);
  }
  expect(playedLeagueFinalOrder(current)).toHaveLength(current.members.length);
  return current;
}

describe('played league result ledger', () => {
  it('lets one away goal move the club across the European places without rewriting any other result', () => {
    let checkpoint = openPlayedLeague(input('Premier League', 16))!;
    for (let i = 0; i < 38 && !checkpoint.pending; i++) checkpoint = advancePlayedLeague(checkpoint);
    const bytes = JSON.stringify(checkpoint);
    const pending = playedLeagueView(checkpoint)!.pending!;
    expect(pending).toMatchObject({ round: 34, minute: 82, home: false, score: [2, 2] });
    const resumed = readPlayedLeague(JSON.parse(bytes))!;
    expect(advancePlayedLeague(resumed)).toEqual(checkpoint);
    expect(resolvePlayedLeagueGoal(resumed, 'another fixture', 'left')).toEqual(checkpoint);
    const scored = resolvePlayedLeagueGoal(resumed, pending.id, 'left');
    const saved = resolvePlayedLeagueGoal(resumed, pending.id, 'centre');
    const skipped = resolvePlayedLeagueGoal(resumed, pending.id, 'fast');
    expect(scored.receipt).toMatchObject({ outcome: 'goal', finalScore: [3, 2] });
    expect(saved.receipt).toMatchObject({ outcome: 'saved', finalScore: [2, 2] });
    expect(skipped.receipt).toMatchObject({ outcome: 'skipped', finalScore: [2, 2] });
    expect(saved.rounds).toEqual(skipped.rounds);
    expect(JSON.stringify(checkpoint)).toBe(bytes);
    expect(scored.rounds.slice(0, -1)).toEqual(checkpoint.rounds);
    const reopened = readPlayedLeague(JSON.parse(JSON.stringify(scored)))!;
    expect(resolvePlayedLeagueGoal(reopened, pending.id, 'centre')).toEqual(scored);
    const missing = { ...scored };
    delete missing.receipt;
    expect(readPlayedLeague(missing)).toBeNull();
    expect(readPlayedLeague({ ...scored, receipt: { ...scored.receipt, outcome: 'saved' } })).toBeNull();
    const winning = playedLeagueView(completed(reopened))!;
    const drawing = playedLeagueView(completed(saved))!;
    expect([winning.ownPlace, drawing.ownPlace, winning.qualifiedPlaces]).toEqual([3, 5, 4]);
    const ownPoints = (table: typeof winning.table) => table.find(row => row.club === resumed.club)!.points;
    expect(ownPoints(winning.table) - ownPoints(drawing.table)).toBe(2);
    expect(winning.stats).toEqual({ ...drawing.stats, goals: drawing.stats.goals + 1 });
    const differences = winning.rounds.flatMap((r, i) => r.matches.filter((m, j) =>
      JSON.stringify(m) !== JSON.stringify(drawing.rounds[i].matches[j])));
    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({ round: 34, home: pending.opponent, away: resumed.club, homeGoals: 2, awayGoals: 3 });
    expect(differences[0].goals).toContainEqual({ minute: 82, side: 'away', credit: 'player' });
  });

  it('settles a level title race with a recorded neutral result and preserves the regular-season table', () => {
    const raw = input('Premier League');
    raw.player = { ...raw.player, appearances: raw.player.appearances.map(() => null) };
    const fixture = openPlayedLeague(raw)!;
    const schedule = playedLeagueView(fixture)!.rounds;
    const index = new Map(raw.members.map((member, i) => [member.club, i]));
    // Two title contenders draw twice and beat every other club 1-0.
    fixture.rounds = schedule.map(week => {
      const scores = week.matches.map(({ home, away }): [number, number] => {
        const h = index.get(home)!, a = index.get(away)!;
        return h + a === 1 ? [0, 0] : h < a ? [1, 0] : [0, 1];
      });
      const own = week.matches.findIndex(m => m.home === raw.club || m.away === raw.club);
      const [h, a] = scores[own];
      return { scores, appearance: null, goals: h + a === 0 ? [] : [{ minute: 24, side: h ? 'home' : 'away' }] };
    });
    expect(readPlayedLeague(fixture)).toEqual(fixture);
    const view = playedLeagueView(fixture)!;
    const contenders = raw.members.slice(0, 2).map(m => m.club).sort();
    expect(view.tiebreak!.clubs.slice().sort()).toEqual(contenders);
    expect(playedLeagueFinalOrder(fixture)).toBeNull();
    expect(settlePlayedLeagueTiebreak(fixture, 'other season')).toEqual(fixture);
    const settled = settlePlayedLeagueTiebreak(fixture, view.tiebreak!.id);
    const final = playedLeagueView(settled)!;
    expect(final.tiebreakResults).toHaveLength(1);
    expect(playedLeagueFinalOrder(settled)?.[0]).toBe(final.tiebreakResults[0].winner);
    expect(contenders).toContain(final.tiebreakResults[0].winner);
    for (const club of contenders) expect(final.table.find(r => r.club === club)).toMatchObject({
      played: 38, wins: 36, draws: 2, losses: 0, points: 110, goalsFor: 36, goalsAgainst: 0,
    });
    expect(settled.rounds).toEqual(fixture.rounds);
    const falseWinner = structuredClone(settled);
    const match = falseWinner.tiebreaks![0].matches[0];
    match.winner = match.clubs.find(slot => slot !== match.winner)!;
    expect(readPlayedLeague(falseWinner)).toBeNull();
    const reloaded = readPlayedLeague(JSON.parse(JSON.stringify(settled)))!;
    expect(settlePlayedLeagueTiebreak(reloaded, view.tiebreak!.id)).toEqual(settled);
  });

  it('credits a keeper clean sheet only for 60 played minutes with no concession on the pitch', () => {
    const raw = input('Premier League');
    raw.player = { ...raw.player, position: 'GK', appearances: raw.player.appearances.map((_, i) =>
      i === 0 ? { onAt: 31, offAt: 91 } : i === 1 ? { onAt: 32, offAt: 91 } : i === 2 ? { onAt: 1, offAt: 61 } : null) };
    const fixture = openPlayedLeague(raw)!;
    const rounds = playedLeagueView(fixture)!.rounds.slice(0, 3);
    fixture.rounds = rounds.map((week, i) => {
      const scores = week.matches.map((): [number, number] => [0, 0]);
      const own = week.matches.findIndex(m => m.home === raw.club || m.away === raw.club);
      const home = week.matches[own].home === raw.club;
      if (i !== 1) scores[own][home ? 1 : 0]++;
      return { scores, appearance: raw.player.appearances[i], goals: i === 1 ? [] : [
        { minute: i === 0 ? 30 : 60, side: home ? 'away' : 'home' },
      ] };
    });
    expect(playedLeagueView(fixture)!.stats).toEqual({ apps: 3, starts: 1, goals: 0, assists: 0, cleanSheets: 1 });
    const finish = regularSeason(fixture);
    expect(finish.receipt).toBeUndefined();
  });

  it('rejects malformed inputs, incomplete weeks and result claims that contradict their score', () => {
    const seed = input('Premier League');
    expect(openPlayedLeague({ ...seed, members: seed.members.slice(1) })).toBeNull();
    expect(openPlayedLeague({ ...seed, members: seed.members.map((m, i) => i ? m : seed.members[1]) })).toBeNull();
    expect(openPlayedLeague({ ...seed, club: 'Absent club' })).toBeNull();
    const valid = advancePlayedLeague(openPlayedLeague(seed)!);
    const broken = () => JSON.parse(JSON.stringify(valid));
    const short = broken(); short.rounds[0].scores.pop();
    const phantom = broken(); phantom.rounds[0].goals.push({ minute: 90, side: 'away', credit: 'player' });
    const other = broken(); other.seed++;
    const future = broken(); future.version++;
    expect(readPlayedLeague(valid)).toEqual(valid);
    for (const corrupt of [short, phantom, other, future]) {
      expect(readPlayedLeague(corrupt)).toBeNull();
      expect(playedLeagueView(corrupt)).toBeNull();
    }
  });

  it.each(['Premier League', 'Championship'] as const)('reconciles every game and player credit in a complete %s season', league => {
    const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('Changed the career random stream'); });
    try {
      const raw = input(league);
      const start = openPlayedLeague(raw)!;
      expect(start).toBeTruthy();
      const end = completed(start);
      const view = playedLeagueView(end)!;
      const directed = new Set<string>();
      const table = new Map(raw.members.map(({ club }) => [club, {
        played: 0, wins: 0, draws: 0, losses: 0, points: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0,
      }]));
      let apps = 0, starts = 0, goals = 0, assists = 0;
      for (const week of view.rounds) {
        const participants: string[] = [];
        for (const match of week.matches) {
          const { home, away, homeGoals, awayGoals } = match;
          expect(home).not.toBe(away);
          expect(homeGoals).toBeTypeOf('number');
          expect(awayGoals).toBeTypeOf('number');
          participants.push(home, away);
          directed.add(home + ' v ' + away);
          for (const [club, gf, ga] of [[home, homeGoals!, awayGoals!], [away, awayGoals!, homeGoals!]] as const) {
            const row = table.get(club)!;
            row.played++;
            row.goalsFor += gf;
            row.goalsAgainst += ga;
            row.goalDifference += gf - ga;
            if (gf > ga) { row.wins++; row.points += 3; }
            else if (gf === ga) { row.draws++; row.points++; }
            else row.losses++;
          }
          if (home !== raw.club && away !== raw.club) continue;
          const app = raw.player.appearances[week.round - 1];
          expect(match.appearance).toEqual(app);
          if (app) { apps++; if (app.onAt === 1) starts++; }
          const events = match.goals!;
          expect(events.filter(g => g.side === 'home')).toHaveLength(homeGoals!);
          expect(events.filter(g => g.side === 'away')).toHaveLength(awayGoals!);
          for (const g of events.filter(g => g.credit)) {
            expect(g.side).toBe(home === raw.club ? 'home' : 'away');
            expect(app).toBeTruthy();
            expect(g.minute).toBeGreaterThanOrEqual(app!.onAt);
            expect(g.minute).toBeLessThan(app!.offAt);
            if (g.credit === 'player') goals++;
            else assists++;
          }
        }
        expect(new Set(participants).size).toBe(raw.members.length);
        expect(participants).toHaveLength(raw.members.length);
      }
      expect(directed.size).toBe(raw.members.length * (raw.members.length - 1));
      expect(view.stats).toEqual({ apps, starts, goals, assists, cleanSheets: 0 });
      for (const row of view.table) expect(row).toMatchObject(table.get(row.club)!);
      expect(playedLeagueFinalOrder(end)).toEqual(view.table.map(row => row.club));
      expect(start.rounds).toEqual([]);
      const reloaded = readPlayedLeague(JSON.parse(JSON.stringify(end)));
      expect(reloaded).toEqual(end);
      expect(advancePlayedLeague(reloaded!)).toEqual(end);
    } finally { random.mockRestore(); }
  });
});
