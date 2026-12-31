/**
 * Round 1601: the player card screen and the page's stack of cards.
 *
 * The card prints what the reader returns: one of my men (this season, the league line and the seasons kept), a
 * rival of my league (the book's count, no apps), a man of a club outside the league (the outside line), and a man
 * who has left (a plain line and Back). The "?" holds the worked example, computed from the card's own numbers.
 * The stack: a link opens the card it names and Back pops one; with no provider above it a link draws exactly its
 * children, so every render without the page's provider is the markup it was.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  engineRegistrations, finishSeason, leagueBoardsOf, oppRosterFor, playNextEntry, restoreEngineRegistrations,
  startCareer, startNextSeason, type CareerState,
} from '@/lib/clubManager';
import { leaders } from '@/lib/clubManagerLeagueBoards';
import { playerCardOf, type CardRef } from '@/lib/clubManagerCards';
import { PlayerCardScreen } from '@/components/club-manager/PlayerCardScreen';
import { CmCardsProvider, useCmCards } from '@/components/club-manager/CmCards';
import { CmCardLink, CmHost, mineCard } from '@/components/club-manager/CmCardLink';
import { StatsScreen } from '@/components/club-manager/StatsScreen';
import { SquadScreen } from '@/components/club-manager/SquadScreen';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

function seeded(seed: number) {
  let value = seed | 0;
  const random = () => {
    value = (value + 0x6d2b79f5) | 0;
    let n = Math.imul(value ^ (value >>> 15), 1 | value);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
  return function runSeeded<T>(run: () => T): T {
    const original = Math.random;
    Math.random = random;
    try { return run(); } finally { Math.random = original; }
  };
}
const play = (s: CareerState, n: number): CareerState => {
  for (let i = 0; i < n && s.week < s.calendar.length; i++) {
    const r = playNextEntry(s, { skipHalftime: true });
    s = r.state;
    if (r.kind === 'seasonOver') break;
  }
  return s;
};

// Play the same career through the year boundary. Keep the RNG stream across
// phases without leaving a global override installed between hooks.
const simulate = seeded(16012);
let held: ReturnType<typeof engineRegistrations>;
let first: CareerState;
let s2: CareerState;
beforeAll(() => {
  held = engineRegistrations();
  vi.spyOn(Date, 'now').mockReturnValue(1791979200000);
  first = simulate(() => play(startCareer('Everton'), 220));
  expect(first.week).toBe(first.calendar.length);
});
beforeAll(() => {
  s2 = simulate(() => startNextSeason(finishSeason(first).state));
  expect(s2.season).toBe(2);
  expect(s2.pastLines?.length).toBeGreaterThan(0);
});
beforeAll(() => {
  s2 = simulate(() => play(s2, 24));
  expect(s2.week).toBeGreaterThan(0);
});
afterAll(() => { restoreEngineRegistrations(held); vi.restoreAllMocks(); });

describe('the card screen', () => {
  it('draws one of my men: this season, the league, and his seasons here; the "?" example is his own average', () => {
    const p = s2.squad.find(x => (x.apps ?? 0) > 2 && (s2.pastLines ?? []).some(e => e[0] === x.id));
    if (!p) throw new Error('no man of mine with a game and a kept season');
    const ref: CardRef = { k: 'mine', id: p.id };
    const card = playerCardOf(s2, ref);
    const onBack = vi.fn();
    const { container } = render(<PlayerCardScreen card={ref} career={s2} onBack={onBack} />);
    expect(container.querySelector('[data-cm-card="mine"]')).toBeTruthy();
    expect(container.querySelector('[data-cm-card-line="This season"]')?.textContent).toContain(`${p.apps} apps`);
    expect(container.querySelectorAll('[data-cm-card-season]').length).toBe(card?.past.length);
    fireEvent.click(screen.getByRole('button', { name: 'How the player card works' }));
    const example = container.querySelector('[data-cm-card-example]')?.textContent ?? '';
    expect(example).toContain(`over ${p.apps} games`);
    expect(example).toContain(`average of ${(card?.now?.average ?? 0).toFixed(1)}`);
    fireEvent.click(screen.getByRole('button', { name: /Back/ }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
  it('says "1 goal" and "1 assist", never "1 goals"', () => {
    const p = s2.squad.find(x => x.seasonGoals === 1 || x.seasonAssists === 1);
    if (!p) throw new Error('no man of mine on one goal or one assist');
    const { container } = render(<PlayerCardScreen card={{ k: 'mine', id: p.id }} career={s2} onBack={() => {}} />);
    const line = container.querySelector('[data-cm-card-line="This season"]')?.textContent ?? '';
    expect(line).toContain(p.seasonGoals === 1 ? '1 goal,' : '1 assist');
    expect(line).not.toMatch(/\b1 (apps|goals|assists|clean sheets)\b/);
  });
  it('totals the current line once and only earlier recorded seasons at the saved club', () => {
    const career = structuredClone(s2);
    const player = career.squad.find(p => p.position === 'GK')!;
    Object.assign(player, { apps: 5, seasonGoals: 2, seasonAssists: 1, cleanSheets: 1 });
    player.comp = { league: { apps: 2, goals: 1, assists: 0, yellows: 0, reds: 0, ratingSum: 13 } };
    career.season = 6;
    career.history = [
      { season: 1, club: career.clubName },
      { season: 2, club: 'Arsenal' },
      { season: 4, club: career.clubName },
      { season: 6, club: career.clubName },
    ].map(row => ({ ...row, position: 5, points: 60, trophies: [] }));
    career.pastLines = [[player.id, [
      [1, 12, 0, 3, 8, 588],
      [2, 30, 6, 9, 15, 2100],
      [3, 40, 8, 9, 17, 2500],
      [4, 7, 1, 2, 5, 480],
      [6, 5, 2, 1, 1, 325],
    ]]];
    const saved = JSON.stringify(career);
    const view = render(<PlayerCardScreen card={{ k: 'mine', id: player.id }} career={career} onBack={() => {}} />);

    expect(view.getByText('24 appearances, 3 goals, 6 assists, 14 clean sheets')).toBeVisible();
    expect(view.getByText('All competitions at Everton in this save, from this season and 2 earlier recorded seasons.')).toBeVisible();
    expect(view.getByText('Club not on record')).toBeVisible();
    expect(JSON.stringify(career)).toBe(saved);
  });
  it('omits the total on a card with no earlier known club seasons and omits clean sheets for an outfield attacker', () => {
    const career = structuredClone(s2);
    const player = career.squad.find(p => p.position === 'ST')!;
    Object.assign(player, { apps: 1, seasonGoals: 1, seasonAssists: 0, cleanSheets: 1 });
    const ref: CardRef = { k: 'mine', id: player.id };
    delete career.pastLines;
    const view = render(<PlayerCardScreen card={ref} career={career} onBack={() => {}} />);
    expect(view.getByText('1 app, 1 goal, 0 assists')).toBeVisible();
    expect(view.queryByText('Recorded totals')).toBeNull();

    const withHistory: CareerState = { ...career, pastLines: [[player.id, [[1, 9, 2, 1, 3, 620]]]] };
    view.rerender(<PlayerCardScreen card={ref} career={withHistory} onBack={() => {}} />);
    expect(view.getByText('10 appearances, 3 goals, 1 assist')).toBeVisible();
    expect(view.getByText('All competitions at Everton in this save, from this season and 1 earlier recorded season.')).toBeVisible();
    expect(view.queryByText(/clean sheets/)).toBeNull();
  });
  it('draws a rival of my league with the book\'s count and no apps', () => {
    const boards = leagueBoardsOf(s2);
    const top = boards ? leaders(boards.input, 'goals', Number.MAX_SAFE_INTEGER).find(m => !m.mine) : undefined;
    if (!top) throw new Error('no rival on the goals board');
    const { container } = render(<PlayerCardScreen card={{ k: 'man', name: top.name, pos: top.pos, club: top.club }} career={s2} onBack={() => {}} />);
    const line = container.querySelector('[data-cm-card-line="League, this season"]')?.textContent ?? '';
    expect(line).toContain(`${top.n} ${top.n === 1 ? 'goal' : 'goals'}`);
    expect(line).not.toContain('apps');
    expect(container.querySelector('[data-cm-card-past]')).toBeNull();
    expect(container).not.toHaveTextContent('Recorded totals');
  });
  it('draws a man outside the league with the outside line, and a man who left with a plain line', () => {
    const man = oppRosterFor(s2, 'Real Madrid')[0];
    const { container } = render(<PlayerCardScreen card={{ k: 'man', name: man.n, pos: man.p, club: 'Real Madrid' }} career={s2} onBack={() => {}} />);
    expect(container.querySelector('[data-cm-card-note="outside"]')).toBeTruthy();
    expect(container.querySelector('[data-cm-card-line]')).toBeNull();
    expect(container).not.toHaveTextContent('Recorded totals');
    const gone = render(<PlayerCardScreen card={{ k: 'mine', id: 'sold-long-ago' }} career={s2} onBack={() => {}} />);
    expect(gone.container.querySelector('[data-cm-card-gone]')).toBeTruthy();
  });
});

describe('the stack and the link', () => {
  // jsdom has no scrollTo. Give each host a distinct scroll position and
  // move away on the card so Back must use the position it saved on entry.
  function scrollFrom(y: number) {
    const scroll = vi.fn();
    vi.stubGlobal('scrollY', y);
    vi.stubGlobal('scrollTo', scroll);
    return (back: string) => {
      vi.stubGlobal('scrollY', 0);
      expect(scroll).not.toHaveBeenCalled();
      fireEvent.click(screen.getByText(back));
      expect(scroll).toHaveBeenCalledTimes(1);
      expect(scroll).toHaveBeenCalledWith({ top: y, behavior: 'instant' });
    };
  }
  afterEach(() => { vi.unstubAllGlobals(); });

  function Shown() {
    const cards = useCmCards();
    return <div data-shown>{cards?.top ? JSON.stringify(cards.top) : 'hub'}<button type="button" onClick={() => cards?.back()}>Pop</button></div>;
  }
  it('opens the card a link names, calls the host hold first, and Back pops one', () => {
    const goBack = scrollFrom(215);
    const hold = vi.fn();
    const { container } = render(
      <CmCardsProvider><CmHost hold={hold}><CmCardLink card={{ k: 'mine', id: 'a' }}><span>A</span></CmCardLink></CmHost><Shown /></CmCardsProvider>,
    );
    fireEvent.click(container.querySelector('[data-cm-card-link]') as Element);
    expect(hold).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-shown]')?.textContent).toContain('"id":"a"');
    goBack('Pop');
    expect(container.querySelector('[data-shown]')?.textContent).toContain('hub');
  });
  it('with no provider draws exactly its children', () => {
    const bare = renderToStaticMarkup(<span className="x">Name</span>);
    expect(renderToStaticMarkup(<CmCardLink card={{ k: 'mine', id: 'a' }}><span className="x">Name</span></CmCardLink>)).toBe(bare);
  });
  /* The page draws a card in place of the hub, which unmounts the hosts: this stand in does the same. */
  function Page({ host }: { host: ReactNode }) {
    const cards = useCmCards();
    return cards?.top
      ? <div data-top={JSON.stringify(cards.top)}><button type="button" onClick={() => cards.back()}>Close card</button></div>
      : <>{host}</>;
  }
  it('a board row opens that man\'s card, and Back finds the Stats screen on that board again', () => {
    const goBack = scrollFrom(728);
    const { container } = render(<MemoryRouter><CmCardsProvider><Page host={<StatsScreen career={s2} />} /></CmCardsProvider></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-cm-leaders-tile="goals"]') as Element);
    const row = container.querySelector('[data-cm-board-row]:not([data-mine]) [data-cm-card-link]');
    if (!row) throw new Error('no rival row link on the goals board');
    const name = row.querySelector('[data-cm-board-name]')?.textContent;
    fireEvent.click(row);
    expect(container.querySelector('[data-top]')?.getAttribute('data-top')).toContain(`"name":"${name}"`);
    goBack('Close card');
    expect(container.querySelector('[data-cm-board="goals"]')).toBeTruthy();
  });
  it('the Seasons button opens my man\'s card, and Back finds his row open again', () => {
    const goBack = scrollFrom(1250);
    const { container } = render(<MemoryRouter><CmCardsProvider><Page host={<SquadScreen squad={s2.squad} xiIds={s2.xiIds} eraId={s2.eraId} career={s2} />} /></CmCardsProvider></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-cm-squad-row] > button') as Element);
    const open = container.querySelector('[data-cm-squad-detail]');
    if (!open) throw new Error('no row opened');
    const opened = open.getAttribute('data-cm-squad-detail');
    fireEvent.click(open.querySelector('[data-cm-card-link]') as Element);
    expect(container.querySelector('[data-top]')?.getAttribute('data-top')).toBe(JSON.stringify({ k: 'mine', id: opened }));
    goBack('Close card');
    expect(container.querySelector(`[data-cm-squad-detail="${opened}"]`)).toBeTruthy();
  });
  it('draws no link anywhere with no provider above the hosts', () => {
    const { container } = render(<MemoryRouter><StatsScreen career={s2} /><SquadScreen squad={s2.squad} xiIds={s2.xiIds} eraId={s2.eraId} career={s2} /></MemoryRouter>);
    fireEvent.click(container.querySelector('[data-cm-leaders-tile="goals"]') as Element);
    expect(container.querySelector('[data-cm-board-row]')).toBeTruthy();
    expect(container.querySelector('[data-cm-card-link]')).toBeNull();
  });
  it('resolves one of mine from a board row only when exactly one man has that name and position', () => {
    const squad = [{ id: 'a', name: 'Sam Doe', position: 'CB' as const }, { id: 'b', name: 'Sam Doe', position: 'CB' as const }, { id: 'c', name: 'Al Roe', position: 'ST' as const }];
    expect(mineCard(squad, 'Sam Doe', 'CB')).toBeNull();
    expect(mineCard(squad, 'Al Roe', 'ST')).toEqual({ k: 'mine', id: 'c' });
    expect(mineCard(squad, 'Al Roe', 'LW')).toBeNull();
  });
});
