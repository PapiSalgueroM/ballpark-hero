/**
 * Round 1329: the International panel names who won a tournament only where
 * the rule allows it (soccerWorldTruth.ts): a summer still to come, or finals
 * he played. A summer that really happened and that he watched from home
 * shows his own line and the edition's name, nothing about who won: no
 * champions line, no Bracket tile, no champion in the history list, and the
 * last tile neither names the winner nor opens the bracket.
 * scripts/simSoccerWorldTruth.mjs section 5 holds the same rule over the
 * card's and the tile's static markup.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { toHistoryEntry } from '@/lib/soccerInternational';
import { MemoryRouter } from 'react-router-dom';
import { InternationalHistoryTile, TournamentCard } from '@/components/soccer-career/InternationalPanel';
import { resetCareerMomentsForTest } from '@/components/soccer-career/careerMoments';
import type { IntlHistoryEntry, IntlTableRow, IntlTournament } from '@/lib/soccerCareerEngine';

const row = (nation: string, won: number, drawn: number, lost: number, gf: number, ga: number): IntlTableRow => ({
  nation, played: won + drawn + lost, won, drawn, lost, gf, ga, points: won * 3 + drawn,
});

function edition(year: number, myResult: string): IntlTournament {
  const called = myResult !== 'Did Not Qualify' && myResult !== 'Not Selected';
  return {
    year, name: 'World Cup', short: 'WC', kind: 'World Cup', confederation: null, nation: 'England', teams: 32,
    qualifying: { confederation: 'UEFA', table: [row('England', 6, 1, 1, 17, 5), row('Poland', 5, 1, 2, 12, 7)], myPosition: 1, through: 1, qualified: myResult !== 'Did Not Qualify', automatic: false },
    qualified: myResult !== 'Did Not Qualify',
    squad: myResult === 'Did Not Qualify' ? null : { called, role: called ? 'Starter' : null, reason: 'x', myRank: called ? 2 : 9, poolSize: 9, places: 3, myScore: 70, cutScore: 74 },
    groupTable: [], bracket: [{ round: 'F', slot: 0, home: 'Uruguay', away: 'Zambia', homeGoals: 2, awayGoals: 1, winner: 'Uruguay', mine: false }],
    champion: 'Uruguay', runnerUp: 'Zambia', myResult, matches: [], playerApps: called ? 4 : 0, playerGoals: 0, playerAssists: 0,
    playerAvgRating: called ? 6.8 : 0, goldenBoot: false, bestPlayer: false,
  } as IntlTournament;
}
const entry = (t: IntlTournament, myResult = t.myResult): IntlHistoryEntry => ({
  year: t.year, short: t.short, nation: t.nation, champion: t.champion, myResult, apps: t.playerApps, goals: 0,
});

const card = (t: IntlTournament) => render(
  <MemoryRouter><TournamentCard t={t} onDismiss={() => undefined} onSpeech={() => undefined} /></MemoryRouter>,
);
const tile = (history: IntlHistoryEntry[], last: IntlTournament) => render(
  <MemoryRouter><InternationalHistoryTile history={history} nation="England" last={last} /></MemoryRouter>,
);

beforeEach(() => { window.sessionStorage.clear(); window.localStorage.clear(); resetCareerMomentsForTest(); });
afterEach(() => { cleanup(); });

describe('the card', () => {
  it('names no winner and offers no bracket for a 2006 World Cup he missed, with a tidy three tile grid', () => {
    const { container } = card(edition(2006, 'Did Not Qualify'));
    expect(container.textContent).not.toContain('Champions:');
    expect(container.textContent).not.toContain('Uruguay');
    expect(container.querySelector('[data-intl-tile="bracket"]')).toBeNull();
    const tiles = container.querySelectorAll('[data-intl-tile]');
    expect(tiles.length).toBe(3);
    expect(tiles[0].parentElement!.className).toContain('[&>*:last-child]:col-span-2');
  });

  it('names the winner and offers the bracket for finals he played, and for a summer still to come', () => {
    for (const t of [edition(2006, 'Quarter-final'), edition(2030, 'Not Selected'), edition(2030, 'Did Not Qualify')]) {
      const { container } = card(t);
      expect(container.textContent).toContain('Champions:');
      expect(container.textContent).toContain('Uruguay');
      expect(container.querySelector('[data-intl-tile="bracket"]')).not.toBeNull();
      expect(container.querySelectorAll('[data-intl-tile]').length).toBe(4);
      cleanup();
    }
  });

  it('shows third place and the scored placement match without offering a winner speech', () => {
    const t = edition(2006, 'Third place');
    t.bracket.unshift({
      round: 'TP', slot: 0, home: 'England', away: 'France', homeGoals: 1, awayGoals: 1,
      pens: true, winner: 'England', mine: true,
    });
    t.matches.push({
      round: 'Third-place match', home: 'England', away: 'France', homeGoals: 1, awayGoals: 1,
      pens: true, playerGoals: 1, playerAssists: 0, playerRating: 7.2,
    });
    const { getByRole, getByText } = card(t);
    expect(getByText('Third place')).toBeInTheDocument();
    expect(getByRole('button', { name: /Continue/ })).toBeInTheDocument();
    fireEvent.click(getByRole('button', { name: /Bracket/ }));
    expect(getByText('Third-place match')).toBeInTheDocument();
    expect(getByText('pens')).toBeInTheDocument();
    fireEvent.click(getByRole('button', { name: /Back/ }));
    fireEvent.click(getByRole('button', { name: /Your Games/ }));
    expect(getByText('Third-place match')).toBeInTheDocument();
    expect(getByText('1G 0A, rated 7.2 · penalties decided it')).toBeInTheDocument();
  });
});

describe('the history tile', () => {
  const played = edition(2006, 'Quarter-final');
  const watched = edition(2008, 'Not Selected');
  const outside = edition(2010, 'Did Not Qualify');
  const future = edition(2030, 'Not Selected');

  it('lists a champion only for finals he played and a summer still to come, his own line otherwise', () => {
    const history = [entry(played), entry(watched), entry(outside, ''), entry(future)];
    const { container, getByText } = tile(history, future);
    fireEvent.click(getByText('Tournaments'));
    const rows = [...container.querySelectorAll('.space-y-1 > .space-y-1')];
    expect(rows.length).toBe(4);
    const text = rows.map(r => r.textContent ?? '');
    /* newest first: 2030, 2010, 2008, 2006 */
    expect(text[0]).toContain('Uruguay');
    expect(text[1]).not.toContain('Uruguay');
    expect(text[1]).toContain('Watched from home');
    expect(text[2]).not.toContain('Uruguay');
    expect(text[3]).toContain('Uruguay');
    /* a row with no result of his own (no international career) carries no empty pill; a row with one keeps it */
    const pills = rows.map(r => r.querySelectorAll('span.inline-block.rounded-md').length);
    expect(pills).toEqual([1, 0, 1, 1]);
    expect(rows[2].querySelector('span.inline-block.rounded-md')!.textContent).toBe('Not Selected');
  });

  it('keeps the last tile quiet about a missed past summer and never opens its bracket', () => {
    const { container, getByText } = tile([entry(played), entry(outside)], outside);
    expect(container.textContent).not.toContain('won it');
    expect(container.textContent).toContain('Did not qualify');
    fireEvent.click(getByText('WC 2010'));
    expect(container.textContent).toContain('Every tournament');
    expect(container.textContent).not.toContain('Final');
  });

  it('names the last winner and opens the bracket for a summer still to come (an old save reads the same way)', () => {
    const { container, getByText } = tile([entry(played), entry(future)], future);
    expect(container.textContent).toContain('Uruguay won it');
    fireEvent.click(getByText('WC 2030'));
    expect(container.textContent).toContain('World Cup 2030');
    expect(container.textContent).toContain('Final');
  });
});

describe('scoring races in international tournaments', () => {
  it.each([
    [5, 5, 'Tied for top scorer', 'Tied for top scorer · 5 goals each'],
    [6, 5, 'Won by 1 goal', 'Golden Boot · won by 1 goal'],
    [3, 5, '2 goals behind', 'Top scorer · 5 goals'],
  ] as const)('records %i goals against a rival with %i without re-awarding a tie', (goals, rival, result, saved) => {
    const t = { ...edition(2030, 'Third place'), playerGoals: goals, playerAssists: 1,
      leadingRivalGoals: rival, goldenBoot: goals > rival, bestPlayer: true };
    const panel = card(t);
    const race = panel.getByRole('region', { name: 'Golden Boot race' });
    expect(race).toHaveTextContent(result);
    expect(race).toHaveTextContent('You' + goals);
    expect(race).toHaveTextContent('Top rival' + rival);
    expect(panel.queryByText(/one more goal/) !== null).toBe(goals === rival);
    expect(panel.queryByText(/👟 Golden Boot/) !== null).toBe(goals > rival);
    cleanup();
    const history = JSON.parse(JSON.stringify([toHistoryEntry(t), toHistoryEntry(edition(2034, 'Not Selected'))]));
    const view = tile(history, edition(2034, 'Not Selected'));
    fireEvent.click(view.getByText('Tournaments'));
    expect(view.getByText(saved)).toBeInTheDocument();
    expect(view.getByText('Best Player of the tournament')).toBeInTheDocument();
    expect(view.getByText(`4 appearances · ${goals} goals · 1 assist`)).toBeInTheDocument();
    fireEvent.click(view.getByRole('button', { name: /Back/ }));
    expect(view.queryByText(saved)).toBeNull();
  });

  it('keeps the totals on an older row without inventing a rival or a tie', () => {
    const last = edition(2026, 'Group Stage');
    const original = { ...entry(last), goals: 1 };
    const view = tile([original], last);
    fireEvent.click(view.getByText('Tournaments'));
    expect(view.getByText('4 appearances · 1 goal')).toBeInTheDocument();
    expect(view.queryByText(/assists|scorer|Golden Boot/i)).toBeNull();
    expect(original).not.toHaveProperty('leadingRivalGoals');
  });

  it('does not enter an absent player in the race or infer a score from broken data', () => {
    const t = { ...edition(2030, 'Group Stage'), playerGoals: 1, leadingRivalGoals: 1 };
    for (const record of [toHistoryEntry(t, false), toHistoryEntry({ ...t, playerApps: 0 }),
      toHistoryEntry({ ...t, squad: null })]) {
      expect(record).not.toHaveProperty('leadingRivalGoals');
    }
    for (const leadingRivalGoals of [undefined, -1, 0.5, NaN, 0]) {
      const panel = card({ ...t, leadingRivalGoals });
      expect(panel.queryByRole('region', { name: 'Golden Boot race' })).toBeNull();
      cleanup();
    }
  });
});
