import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CareerClubBadge } from '@/components/soccer-career/CareerClubBadge';
import { FALLBACK_CLUBS } from '@/lib/soccerCareerEngine';
import { coppaBoard, coppaField, coppaTies, drawCoppa } from '@/lib/soccerCareerCoppa';
import { cupExitLine, cupWinLines, readCupRun } from '@/lib/soccerCareerCup';
import { recordedCupTotals, runningAggregate, savedCupReplay, savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { historicalSerieAMembers, italianCalendar } from '@/lib/soccerCareerHistoricalSerieA';
import { advancePlayedLeague, openPlayedLeague } from '@/lib/soccerCareerPlayedLeague';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { cupCalendar } from '@/lib/soccerSeasonCalendar';
import { cupSeason, competitionCareer } from './fixtures/soccerSeasonCompetitions1173';

const club = 'Inter Milan';
function open(year: number, seed: number) {
  const members = historicalSerieAMembers(year, club)!.map(club => ({ club, strength: 64 }));
  return openPlayedLeague({ year, members, seed, club, league: 'Serie A', italianCalendar: 'serie-a-v1',
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
}
function finished(year: number, seed: number) {
  let playedLeague = open(year, seed);
  for (let i = 0; i < 38; i++) playedLeague = advancePlayedLeague(playedLeague);
  const cupRun = drawCoppa(playedLeague)!;
  return { ...cupSeason, year, club, clubCountry: 'Italy', playedLeague, cupRun, domesticCup: cupRun.coppa!.champion === club };
}

describe('Coppa Italia at the change of format', () => {
  it('has a fixed last 16 and only reveals scores and next opponents when they are due', () => {
    const league = open(2006, 4);
    const random = vi.spyOn(Math, 'random');
    const early = coppaBoard(league, '2006-11-09')!;
    const partial = coppaBoard(league, '2006-11-30')!;
    const late = coppaBoard(league, '2006-12-07')!;
    const invoked = random.mock.calls.length;
    random.mockRestore();
    expect(invoked).toBe(0);
    expect(early.flat()).toHaveLength(8);
    expect(early.flat().every(tie => tie.games[0].score && !tie.games[1].score && !tie.result)).toBe(true);
    expect(early[0][7].teams).toEqual(['Messina', club]);
    expect(partial[1]).toHaveLength(1);
    expect(late[1]).toHaveLength(4);
    expect(late[1].every(tie => tie.games.every(game => !game.score))).toBe(true);
    expect(coppaBoard(league, '2006-11-09')).toEqual(early);
    expect(coppaField({ ...league, italianCalendar: undefined })).toBeNull();
    expect(coppaField(open(2008, 4))).toBeNull();
  });

  it.each([[2005, 22, '2006-05-03', '2006-05-11'], [2006, 57, '2007-05-09', '2007-05-17']] as const)(
    'keeps both legs and explains an away goals loss in %i', (year, seed, first, second) => {
      const row = finished(year, seed);
      const run = readCupRun(row)!;
      const tie = coppaTies(run.coppa!)[3];
      expect(tie.legs.map(l => l.date)).toEqual([first, second]);
      expect(row.domesticCup).toBe(false);
      expect(run.final).toMatchObject({ legs: 2, decidedBy: 'awayGoals' });
      expect(cupExitLine(run)).toContain('on away goals');
      const cup = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'domestic')!;
      const steps = savedCupSteps(competitionCareer, row, cup, 3);
      expect(steps.at(-1)).toMatchObject({ label: 'On aggregate', detail: 'Out on away goals' });
      expect(steps.some(step => step.shootout)).toBe(false);
      const index = row.playedLeague.members.findIndex(m => m.club === club);
      const before = italianCalendar(year, club)!.flat().filter(g => g.pair.includes(index) && g.date < second);
      expect(cupCalendar([cup], 38).at(-1)?.afterLeague).toBe(before.length);
    });

  it('adds only goals already scored in the second leg from either side of the draw', () => {
    const sides = new Set<number>();
    for (const [year, seed] of [[2005, 22], [2006, 57], [2007, 22]]) {
      const row = finished(year, seed);
      const cup = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'domestic')!;
      for (const [i, tie] of coppaTies(readCupRun(row)!.coppa!).entries()) {
        const { steps, returnLeg } = savedCupReplay(competitionCareer, row, cup, i);
        expect(steps).toEqual(savedCupSteps(competitionCareer, row, cup, i));
        if (tie.legs.length === 1) {
          expect(returnLeg).toBeUndefined();
          continue;
        }
        const side = Number(tie.teams[1] === club);
        sides.add(side);
        const start = steps.findIndex(step => step.label === 'Second leg');
        const end = steps.findIndex(step => step.label === 'On aggregate');
        expect(start).toBeGreaterThan(0);
        expect(end).toBeGreaterThan(start);
        expect(returnLeg).toEqual({ kickoff: start, verdict: end });
        const first = tie.legs[0].score;
        const expected = [first[side], first[1 - side]];
        const goals = tie.legs[1].goals.slice();
        for (const [index, step] of steps.entries()) {
          const total = runningAggregate(steps, returnLeg, index);
          if (index < start || index === end) {
            expect(total).toBeNull();
            continue;
          }
          if (index < end && /^\d+'/.test(step.label)) {
            const [minute, scorer] = goals.shift()!;
            expect(step.label).toBe(minute + "' · " + tie.teams[scorer]);
            expected[Number(side !== scorer)]++;
          }
          expect(total).toEqual(expected);
        }
        expect(goals).toHaveLength(0);
        expect(steps[end].score).toEqual(expected);
      }
    }
    expect([...sides].sort()).toEqual([0, 1]);
  });

  it('plays one final in Rome after the league and counts every kick separately from goals', () => {
    const row = finished(2007, 22);
    const run = readCupRun(row)!;
    expect(coppaBoard(row.playedLeague, '2008-05-18')![3][0].result).toBeUndefined();
    expect(run.final).toMatchObject({ legs: 1, decidedBy: 'penalties' });
    expect(run.final!.for).toBe(run.final!.against);
    expect(cupWinLines(run)[3]).toContain('on penalties');
    expect(cupWinLines(run)[3]).not.toContain('aggregate');
    const cup = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'domestic')!;
    expect(cup.matches[3].note).toContain('24 May 2008 · Rome');
    expect(cupCalendar([cup], 38).at(-1)?.afterLeague).toBe(38);
    const steps = savedCupSteps(competitionCareer, row, cup, 3);
    expect(steps.find(s => s.label === '90 minutes')).toBeDefined();
    expect(steps.filter(s => s.shootout)).toHaveLength(run.coppa!.field[3][0].pens!.kicks.length + 1);
    expect(steps.at(-1)?.score).toEqual([run.final!.pensFor, run.final!.pensAgainst]);
    expect(recordedCupTotals(row)).toBeNull();
  });

  it('rejects a changed champion, fixture, missing leg, score, mixed format and modified shootout', () => {
    const row = finished(2007, 22);
    const cup = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'domestic')!;
    expect(readCupRun(JSON.parse(JSON.stringify(row)))).toEqual(row.cupRun);
    const change = (mutate: (copy: typeof row) => void) => {
      const copy = JSON.parse(JSON.stringify(row));
      mutate(copy);
      expect(readCupRun(copy)).toBeNull();
      expect(savedCupSteps(competitionCareer, copy, cup, 3)).toEqual([]);
    };
    change(c => { c.domesticCup = false; });
    change(c => { c.cupRun.coppa!.field[0][0].legs.pop(); });
    change(c => { c.cupRun.coppa!.field[1][1].legs[0].date = '2008-03-02'; });
    change(c => { c.cupRun.coppa!.field[3][0].pens!.kicks += '0'; });
    change(c => { c.cupRun.final!.for++; });
    change(c => { c.cupRun.pokal = { v: 1, edition: '', champion: club }; });
    change(c => { c.playedLeague.seed++; });
  });

  it('keeps an older aggregate without inventing first and second legs', () => {
    const row = { ...cupSeason, year: 2005, club, cupRun: { ...cupSeason.cupRun!, cup: 'Coppa Italia',
      final: { legs: 2 as const, for: 3, against: 2 } } };
    const cup = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'domestic')!;
    expect(readCupRun(row)?.final).toEqual(row.cupRun.final);
    expect(savedCupSteps(competitionCareer, row, cup, 3)).toEqual([]);
  });
});

it('keeps initials readable across every club colour and malformed saved colours', () => {
  const colours = new Set([...FALLBACK_CLUBS.map(c => c.color), '#000000', '#ffffff', '#777777', 'broken', '']);
  const { container, unmount } = render(<>{[...colours].map(colour => <CareerClubBadge key={colour} colour={colour} label="JU" />)}</>);
  const light = (rgb: string) => {
    const [r, g, b] = rgb.match(/\d+/g)!.map(n => Number(n) / 255).map(n =>
      n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const badges = container.querySelectorAll<HTMLElement>('[data-career-club-badge]');
  expect(badges.length).toBe(colours.size);
  for (const badge of badges) {
    const values = [light(badge.style.color), light(badge.style.backgroundColor)];
    expect((Math.max(...values) + 0.05) / (Math.min(...values) + 0.05)).toBeGreaterThanOrEqual(4.5);
  }
  unmount();
});
