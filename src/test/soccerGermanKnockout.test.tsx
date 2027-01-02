import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EuropeanDraw } from '@/components/soccer-career/EuropeanDraw';
import { germanPhaseDraws } from '@/lib/soccerBundesligaCalendar';
import { emptyRow } from '@/lib/soccerCareerContinental';
import type { UCLKnockoutMatch, UCLResult } from '@/lib/soccerCareerEngine';
import { europeanDraw, knockoutPath, validKnockoutScore } from '@/lib/soccerCareerGermanKnockout';

const dates = Array.from({ length: 9 }, (_, i) => 'Window ' + (i + 1));

function campaign(year: number, position: number, winFinal = true) {
  const table = germanPhaseDraws[year]!.clubs.map(emptyRow);
  const myRow = table[position - 1];
  const { club } = myRow;
  const seed = year * 17;
  const route = knockoutPath(table, club, seed);
  const matches: UCLKnockoutMatch[] = [];
  for (const [round, { opponent, firstHome }] of Object.entries(route)) {
    const common = { round, opponent, playerGoals: 0 };
    if (round === 'Final') {
      matches.push({ ...common, leg: 1, home: false, goalsFor: 1, goalsAgainst: 1, aggFor: 1, aggAgainst: 1,
        won: winFinal, decidedBy: 'penalties', afterExtraTime: true, etFor: 0, etAgainst: 0,
        pensFor: winFinal ? 5 : 4, pensAgainst: winFinal ? 4 : 5 });
    } else {
      matches.push({ ...common, leg: 1, home: firstHome, goalsFor: 1, goalsAgainst: 2, won: false },
        { ...common, leg: 2, home: !firstHome, goalsFor: 2, goalsAgainst: 0, aggFor: 3, aggAgainst: 2,
          won: true, decidedBy: 'aggregate' });
    }
  }
  const run: UCLResult = {
    qualified: true, club, playerGoals: 0, isTopScorer: false, matches,
    result: position > 24 ? 'League Phase' : winFinal ? 'Winner' : 'Final',
    firstStage: { kind: 'leaguePhase', through: position <= 8, playoff: position > 8 && position <= 24,
      stages: [{ label: 'League phase', games: [], position, of: 36, table, myRow, footnote: '' }] },
  };
  return { run, club, draw: (through: number) => europeanDraw(run, club, seed, dates, through) };
}

describe.each([2024, 2025])('German European campaign %i', year => {
  it('honours both sides of the draw, including all 24 routes to a neutral final', () => {
    const sides = new Set<string>();
    for (let rank = 1; rank <= 24; rank++) {
      for (const win of [true, false]) {
        const { run, club, draw } = campaign(year, rank, win);
        const board = draw(9);
        expect(board.map(r => r.ties.length)).toEqual([8, 8, 4, 2, 1]);
        expect(board.flatMap(r => r.dates)).toEqual(dates);
        expect(run.matches).toHaveLength(rank <= 8 ? 7 : 9);
        for (const [index, game] of run.matches.entries()) {
          expect(validKnockoutScore(game, game.leg === 2 ? run.matches[index - 1] : undefined)).toBe(true);
          const tie = board.find(r => r.round === game.round)!.ties.find(t => t.home === club || t.away === club)!;
          const own = tie.home === club ? 0 : 1;
          expect(tie.scores[game.leg - 1][own]).toBe(game.goalsFor);
          expect(tie.scores[game.leg - 1][1 - own]).toBe(game.goalsAgainst);
          if (game.round !== 'Final') {
            expect(game.home).toBe(game.leg === own + 1);
            expect(tie.winner).toBe(club);
          } else {
            sides.add(own + ':' + win);
            expect(tie.winner).toBe(win ? club : game.opponent);
            expect(tie.extraTime).toBe(true);
            expect(tie.penalties![own]).toBe(game.pensFor);
            expect(tie.penalties![1 - own]).toBe(game.pensAgainst);
          }
        }
      }
    }
    expect(sides.size).toBe(4);
  });

  it('stops at the current whistle even for eliminated clubs, without changing their save', () => {
    for (let rank = 25; rank <= 36; rank++) {
      const { draw, run } = campaign(year, rank);
      const saved = JSON.stringify(run);
      const full = draw(9);
      for (let through = 0; through <= 9; through++) {
        const live = draw(through);
        const finished = Math.floor(through / 2);
        expect(live).toHaveLength(finished + 1);
        expect(live.slice(0, finished)).toEqual(full.slice(0, finished));
        const current = live.at(-1)!;
        for (const [i, tie] of current.ties.entries()) {
          expect(tie.scores).toEqual(full[finished].ties[i].scores.slice(0, through % 2));
          if (through < 9) expect(tie.winner).toBeUndefined();
          expect(tie.penalties).toBeUndefined();
        }
      }
      expect(JSON.stringify(run)).toBe(saved);
    }
  });
});

it('does not give away the score or shootout when the final is still to be played', () => {
  const { club, draw } = campaign(2025, 11, false);
  const view = render(<EuropeanDraw rounds={draw(8)} club={club} />);
  fireEvent.click(view.container.querySelector('summary')!);
  expect(view.container.textContent).not.toMatch(/Pens |won the cup|win the cup/);
  view.rerender(<EuropeanDraw rounds={draw(9)} club={club} />);
  expect(view.container.textContent).toContain('win the cup · Pens ');
  fireEvent.click(screen.getByRole('button', { name: 'Previous knockout round' }));
  expect(view.container.textContent).not.toContain('Pens ');
  expect(view.container.querySelector('table')?.dataset.drawRound).toBe('SF');
});

it('rejects contradictory aggregates, away goals, premature extra time and invented shootouts', () => {
  const { run, draw } = campaign(2024, 10);
  const [first, second] = run.matches;
  const final = run.matches.at(-1)!;
  expect(validKnockoutScore({ ...first, won: true })).toBe(false);
  expect(validKnockoutScore({ ...second, aggFor: 4 }, first)).toBe(false);
  expect(validKnockoutScore({ ...second, won: false }, first)).toBe(false);
  expect(validKnockoutScore({ ...second, decidedBy: 'awayGoals' }, first)).toBe(false);
  const extra = { ...second, decidedBy: 'extraTime' as const, afterExtraTime: true, etFor: 1, etAgainst: 0 };
  expect(validKnockoutScore(extra, first)).toBe(true);
  expect(validKnockoutScore({ ...extra, etFor: 0 }, first)).toBe(false);
  expect(validKnockoutScore({ ...extra, pensFor: 4, pensAgainst: 3 }, first)).toBe(false);
  expect(validKnockoutScore({ ...final, pensFor: final.pensAgainst })).toBe(false);
  expect(validKnockoutScore({ ...final, afterExtraTime: false })).toBe(false);
  expect(validKnockoutScore({ ...final, won: false })).toBe(false);
  for (const through of [-1, 1.5, 10]) expect(draw(through)).toEqual([]);
  run.matches.pop();
  expect(draw(9)).toEqual([]);
});
