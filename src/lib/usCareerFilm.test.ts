import { describe, expect, it } from 'vitest';
import { filmBook } from './filmRoom/plays';
import { changeFilm, filmAnswers, filmPlays, filmProgress, type FilmRecord, type FilmSession } from './usCareerFilm';

const positions = {
  nfl: ['QB', 'RB', 'WR', 'TE', 'LB', 'CB', 'EDGE', 'K'],
  nba: ['PG', 'SG', 'SF', 'PF', 'C'],
  nhl: ['C', 'LW', 'RW', 'D', 'G'],
  mlb: ['SP', 'RP', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'],
} as const;

for (const sport of Object.keys(positions) as (keyof typeof positions)[]) {
  describe(sport + ' film room', () => {
    it.each([...positions[sport]])('gives %s distinct reads across three years and saves answers in order', pos => {
      const book = filmBook(sport, pos);
      expect(book).toHaveLength(9);
      expect(new Set(book.map(row => row[0])).size).toBe(9);
      const seen = new Set<number>();
      let record: FilmRecord | undefined;
      for (const year of [2026, 2027, 2028]) {
        const plays = filmPlays(sport, pos, year);
        expect(plays.filter(slot => slot < 6)).toHaveLength(2);
        for (const [step, play] of plays.entries()) {
          seen.add(play);
          const choices = filmAnswers(sport, pos, year, play);
          expect([...choices].sort()).toEqual([0, 1, 2]);
          expect(choices).toEqual(filmAnswers(sport, pos, year, play));
          expect(new Set(choices.map(n => book[play][n + 2])).size).toBe(3);
          const action = { type: 'read', year, step, play, answer: 0 } as const;
          const before = JSON.stringify(record);
          const result = changeFilm(record, sport, pos, year, action, true)!;
          expect(result.earned).toBe(step === 2);
          expect(JSON.stringify(record)).toBe(before);
          record = JSON.parse(JSON.stringify(result.film));
          expect(changeFilm(record, sport, pos, year, action, true)).toBeNull();
          const progress = filmProgress(record, sport, pos);
          expect(progress.mastered).toEqual(seen);
          expect(progress.unlocked).toBe(seen.size >= 6);
        }
      }
      expect(seen.size).toBe(9);
    });
  });
}

it('contains 96 distinct situations with explanations', () => {
  const prompts = new Set<string>();
  for (const sport of Object.keys(positions) as (keyof typeof positions)[]) {
    for (const pos of positions[sport]) {
      for (const read of filmBook(sport, pos)) {
        prompts.add(read[1]);
        expect(read.every(text => text.trim().length > 0)).toBe(true);
        expect(read[5].length).toBeGreaterThan(30);
      }
    }
  }
  expect(prompts.size).toBe(96);
});

const plays = filmPlays('nba', 'C', 2026);
const third = { type: 'read', year: 2026, answer: 0, step: 2, play: plays[2] } as const;
const progress = (answers: number[]): FilmRecord => ({ sessions: [{ year: 2026, answers, earned: false }], focus: null });

it('requires two correct answers, space in the bank and a completed session for the reward', () => {
  for (const [first, second] of [[0, 1], [1, 0], [1, 2], [0, 0]]) {
    for (const answer of [0, 1, 2]) {
      for (const room of [true, false]) {
        const result = changeFilm(progress([first, second]), 'nba', 'C', third.year, { ...third, answer }, room)!;
        expect(result.earned).toBe(room && [first, second, answer].filter(a => a === 0).length >= 2);
        expect(changeFilm(result.film, 'nba', 'C', third.year, third, true)).toBeNull();
      }
    }
  }
});

it('rejects stale years, wrong play IDs, skipped reads and a locked bonus', () => {
  const record = progress([0, 1]);
  for (const action of [{ ...third, play: plays[0] }, { ...third, step: 0 }, { ...third, answer: 3 }, { ...third, year: 2025 }]) {
    expect(changeFilm(record, 'nba', 'C', 2026, action, true)).toBeNull();
  }
  expect(changeFilm(record, 'nba', 'C', 2026, { type: 'focus', year: 2026, branch: 'primary' }, true)).toBeNull();
});

it('counts repeated reads once even if seasons are skipped and keeps partial seasons', () => {
  const sessions = [2000, 2003, 2006].map(year => ({ year, answers: [0, 0, 0], earned: true }));
  const record: FilmRecord = { sessions, focus: 'primary' };
  const result = filmProgress(record, 'nhl', 'G');
  expect(result.mastered.size).toBe(3);
  expect(result.focus).toBeNull();
  sessions.push({ year: 2007, answers: [0], earned: false });
  expect(filmProgress(record, 'nhl', 'G').mastered.size).toBe(4);
});

it('does not grant a trait for corrupted session history', () => {
  const valid = { year: 2026, answers: [0, 0, 0], earned: true };
  for (const bad of [null, valid, { ...valid, year: 2027, answers: [0, 0, 4] }, { ...valid, year: 2027, answers: [0] }]) {
    const result = filmProgress({ sessions: [valid, bad as FilmSession], focus: 'secondary' }, 'nfl', 'QB');
    expect(result.unlocked).toBe(false);
    expect(result.focus).toBeNull();
  }
});
