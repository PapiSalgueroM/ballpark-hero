import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ClubDetailScreen } from '@/components/club-manager/ClubDetailScreen';
import { PlayerCardScreen } from '@/components/club-manager/PlayerCardScreen';
import { playerCardOf } from '@/lib/clubManagerCards';
import { WorldTablesCard } from '@/components/club-manager/WorldTablesCard';
import {
  buyPlayer, fixtureFor, FORMATIONS, playNextEntry, shownNation, type CareerState,
  buildMarket, DAILY_START, ERA_LEAGUES, ensureEraRosters, leagueBookEleven, loadCareer, mySquadNames,
  oppRosterFor, registerLeagueOverrides, sortedLeagueTable, startCareer, trimCareer, worldRosterFor,
} from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { swapClubs } from '@/lib/clubManagerWorldEdit';

const years = [2005, 2010, 2015, 2020];
beforeAll(async () => {
  for (const year of years) await ensureEraRosters('era' + year);
});
afterEach(() => { cleanup(); registerLeagueOverrides(null); vi.restoreAllMocks(); });

function opening(year: number) {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('era-xi-' + year));
  return startCareer('Bayern Munich', 'era' + year, undefined, undefined, undefined, undefined,
    { historicalMatchdayCover: 1, historicUclField: true, europeanSeasonRules: true });
}

it.each(years)('fields a unique eleven for every in-world opponent of the %i manager and retains every sourced player', year => {
  const state = opening(year);
  expect(state.historicalMatchdayCover).toBe(1);
  const mine = mySquadNames(state);
  const snapshot = JSON.stringify(trimCareer(state));
  const callups = new Set<string>();
  let supplemented = 0;
  const loaded = loadCareer(snapshot)!;
  const random = vi.spyOn(Math, 'random');
  random.mockClear();
  for (const league of ERA_LEAGUES['era' + year]) for (const name of league.clubs) {
    if (name === state.clubName) continue;
    const before = worldRosterFor(loaded, name).filter(p => !mine.has(p.n));
    const roster = oppRosterFor(loaded, name);
    expect(roster.slice(0, before.length)).toEqual(before);
    expect(roster.slice(before.length).every(p => p.g && p.n.endsWith(' (Youth)') && p.a >= 17 && p.a <= 19)).toBe(true);
    if (roster.length > before.length) supplemented++;
    for (const player of roster.slice(before.length)) {
      expect(callups.has(player.n)).toBe(false);
      callups.add(player.n);
    }
    const players = leagueBookEleven(loaded, name)!;
    expect(players, name).toHaveLength(11);
    expect(players.filter(p => p.p === 'GK')).toHaveLength(1);
    expect(new Set(players.map(p => p.n)).size).toBe(11);
    expect(players.some(p => mine.has(p.n))).toBe(false);
    expect(oppRosterFor(state, name)).toEqual(roster);
  }
  expect(supplemented).toBe([12, 5, 18, 11][years.indexOf(year)]);
  expect(random).not.toHaveBeenCalled();
  expect(JSON.stringify(trimCareer(state))).toBe(snapshot);
});

it.each([[2015, 'Darmstadt', 7], [2015, 'Ingolstadt', 7], [2020, 'Arminia Bielefeld', 4]] as const)(
  '%i %s has matchday cover without selling a temporary player or changing a legacy XI', (year, name, count) => {
    const marked = opening(year);
    const old = { ...marked, historicalMatchdayCover: undefined };
    expect(leagueBookEleven(old, name)).toBeNull();
    expect(worldRosterFor(marked, name)).toHaveLength(count);
    const xi = leagueBookEleven(marked, name)!;
    expect(xi).toHaveLength(11);
    const extra = xi.find(p => p.g)!;
    expect(extra.n).toContain('(Youth)');
    const noExtra = leagueBookEleven(marked, name, new Set([...mySquadNames(marked), extra.n]))!;
    expect(noExtra).toHaveLength(11);
    expect(noExtra.some(p => p.n === extra.n)).toBe(false);
    expect(worldRosterFor(marked, name).some(p => p.n === extra.n)).toBe(false);
    expect(oppRosterFor(marked, 'Unlisted FC')).toEqual([]);
    expect(leagueBookEleven(old, name)).toBeNull();
  });

it.each(years)('displays the %i league cutoff in the manager table and explains the fixed membership', year => {
  const career = opening(year);
  const rows = sortedLeagueTable(career).map((row, i) => ({ ...row, w: 17 - i, l: i, pts: 3 * (17 - i) }));
  const view = render(<WorldTablesCard career={career} myRows={rows} />);
  const spots = year < 2015 ? 3 : 4;
  const rule = screen.getByRole('region', { name: 'Historical league rules' });
  expect(rule).toHaveTextContent('Top ' + spots);
  expect(rule).toHaveTextContent('All 18 clubs stay in this division next season.');
  expect(rule).toHaveTextContent('(Youth)');
  const cells = view.container.querySelectorAll('[data-club] > span:first-child');
  expect(cells[spots - 1]).toHaveClass('text-emerald-400');
  expect(cells[spots]).not.toHaveClass('text-emerald-400');
});

it('keeps temporary call-ups off the books and transfer market and explains their role on player cards', () => {
  const career = opening(2020);
  const club = 'Arminia Bielefeld';
  const cover = oppRosterFor(career, club).filter(p => p.matchdayCover);
  expect(cover).toHaveLength(12);
  const names = new Set(cover.map(p => p.n));
  const market = buildMarket(career);
  expect(market.some(p => p.club === club)).toBe(true);
  expect(market.some(p => names.has(p.name))).toBe(false);
  const view = render(<ClubDetailScreen career={career} clubName={club} onBack={() => {}} />);
  expect(screen.getByText('Squad (4 on the books)')).toBeVisible();
  expect(screen.getByText(/12 academy players help/)).toBeVisible();
  for (const name of names) expect(screen.queryByText(name)).toBeNull();
  view.unmount();
  const ref = { k: 'man', name: cover[0].n, pos: cover[0].p, club } as const;
  expect(playerCardOf(career, ref)?.worth).toBeNull();
  render(<PlayerCardScreen career={career} card={ref} onBack={() => {}} />);
  expect(screen.getByText(/You can’t sign him/)).toBeVisible();
  expect(screen.queryByText(/Worth/)).toBeNull();
});

it.each([
  [2005, 'Duisburg', 62, 3], [2010, 'St. Pauli', 64, 2], [2015, 'Darmstadt', 59, 2], [2020, 'Arminia Bielefeld', 68, 2],
] as const)('shows real arrivals before the %i opener and links to the correct saved club', (year, club, points, count) => {
  const career = opening(year);
  const go = vi.fn();
  const rows = sortedLeagueTable(career);
  const view = render(<WorldTablesCard career={career} myRows={rows} onClubClick={go} />);
  const details = screen.getByText(/Newly promoted/);
  fireEvent.click(details);
  const panel = screen.getByRole('region', { name: 'Historical league rules' });
  const buttons = panel.querySelectorAll('button');
  expect(buttons).toHaveLength(count);
  const button = Array.from(buttons).find(b => b.textContent === club)!;
  expect(button).toBeVisible();
  expect(button.parentElement).toHaveTextContent(points + ' pts');
  fireEvent.click(button);
  expect(go).toHaveBeenCalledWith(club);
  view.rerender(<WorldTablesCard career={{ ...career, season: 2 }} myRows={rows} onClubClick={go} />);
  expect(screen.queryByText(/Newly promoted/)).toBeNull();
});

it('keeps an altered historical league clear of the real opening list after a reload', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('edited-2015-intake'));
  const edit = swapClubs(null, 'Arsenal', 'Bayern Munich', 'era2015')!;
  const start = startCareer('Arsenal', 'era2015', undefined, undefined, undefined, edit,
    { historicalMatchdayCover: 1 });
  registerLeagueOverrides(null);
  const career = loadCareer(JSON.stringify(trimCareer(start)))!;
  expect(career.leagueOverrides).toEqual(edit);
  expect(career.leagueClubs).toContain('Arsenal');
  expect(career.leagueClubs).toContain('Darmstadt');
  render(<WorldTablesCard career={career} myRows={sortedLeagueTable(career)} />);
  expect(screen.getByRole('region', { name: 'Historical league rules' })).toBeVisible();
  expect(screen.queryByText(/Newly promoted/)).toBeNull();
});

it('keeps this rule out of current and daily games', () => {
  const rules = { historicalMatchdayCover: 1 } as const;
  expect(startCareer('Bayern Munich', undefined, undefined, undefined, undefined, undefined, rules).historicalMatchdayCover).toBeUndefined();
  expect(startCareer('Bayern Munich', 'era2015', undefined, undefined, undefined, undefined,
    { ...DAILY_START, ...rules }).historicalMatchdayCover).toBeUndefined();
});

it('shows exactly the temporary names used in the match squad without changing the save', async () => {
  const career = opening(2020);
  const before = JSON.stringify(career);
  render(<WorldTablesCard career={career} myRows={sortedLeagueTable(career)} />);
  const club = 'Arminia Bielefeld';
  const cover = oppRosterFor(career, club).filter(p => p.matchdayCover);
  expect(cover.length).toBeGreaterThanOrEqual(7);
  fireEvent.click(screen.getByText('Matchday call-ups'));
  fireEvent.click(await screen.findByText(club + ' · ' + cover.length));
  const list = screen.getByRole('list', { name: club + ' academy call-ups' });
  expect(list).toBeVisible();
  expect(list.children).toHaveLength(cover.length);
  for (const p of cover) expect(list).toHaveTextContent(p.n);
  expect(JSON.stringify(career)).toBe(before);
});

const revised = (club: string, year = 2015) => startCareer(club, 'era' + year, undefined, undefined, undefined, undefined,
  { ...(year === 2015 ? { historicalRoster: 201509 as const }
    : year === 2010 ? { historicalRoster: 201009 as const }
    : year === 2005 ? { historicalRoster: 200509 as const } : { latestRosters: true as const }),
    historicalMatchdayCover: 1, inSeasonRatings: true });
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;

it.each(Object.entries({
  Atalanta: ['Andrea Masiello', 'Guglielmo Stendardo'],
  'Hellas Verona': ['Rafa Márquez', 'Vangelis Moras'],
  Montpellier: ['Daniel Congré', 'Hilton'],
  'Hércules': ['Abraham Paz', 'Noé Pamarot', 'Sergio Rodri'],
  Lecce: ['Fabiano Medina', 'Stefano Ferrario'],
}))('keeps the September %s defenders separate from old saves', (club, names) => {
  const year = ['Hércules', 'Lecce'].includes(club) ? 2010 : 2015;
  const old = reload(opening(year));
  let s = revised(club, year);
  for (let i = 0; i < 10 && !s.table.some(r => r.w + r.d + r.l); i++) {
    const turn = playNextEntry(s, { skipHalftime: true });
    expect(turn.blocked).toBeFalsy();
    s = turn.state;
  }
  expect(s.table.some(r => r.w + r.d + r.l)).toBe(true);
  const saved = reload(s);
  expect(saved.historicalRoster).toBe(year === 2015 ? 201509 : 201009);
  expect(loadCareer(JSON.stringify({ ...s, historicalRoster: year === 2015 ? 201009 : 201509 }))).toBeNull();
  expect(saved.squad.filter(p => p.position === 'CB' && !p.isYouth).map(p => p.name).sort()).toEqual(names);
  expect(loadCareer(JSON.stringify({ ...s, roster2020: 1 }))).toBeNull();
  const buyer = reload(revised('Arsenal', year));
  const cards = buildMarket(buyer).filter(p => names.includes(p.name));
  expect(cards.map(p => p.name).sort()).toEqual(names);
  for (const card of cards) {
    expect(card.club).toBe(club);
    expect(buyPlayer(buyer, { ...card, price: card.price + 1 })).toBeNull();
    expect(buyPlayer(buyer, { ...card, club: 'Bayern Munich' })).toBeNull();
    const bought = reload(buyPlayer(buyer, card)!);
    expect(bought.budget).toBeCloseTo(buyer.budget - card.price);
    expect(shownNation(s.eraId, bought.squad.find(p => p.name === card.name)!)).toBe(card.nation);
    expect(oppRosterFor(bought, club).some(p => p.n === card.name)).toBe(false);
    expect(buildMarket(bought).some(p => p.name === card.name)).toBe(false);
  }
  expect(oppRosterFor(old, club).some(p => p.p === 'CB')).toBe(false);
  expect(buildMarket(old).some(p => names.includes(p.name))).toBe(false);
});

const september05 = {
  'Wigan Athletic': ['Arjan de Zeeuw', 'Stéphane Henchoz'],
  Osasuna: ['Carlos Cuéllar', 'Miguel Flaño'],
  Livorno: ['Alessandro Grandoni', 'Jorge Vargas'],
  Cagliari: ['Francesco Bega', 'Michele Canini'],
  Duisburg: ['Marino Biliškov', 'Uwe Möhrle'],
};

it.each(Object.entries(september05))('keeps both 2005 centre-backs registered with %s after reload', (club, names) => {
  const old = reload(opening(2005));
  const s = reload(revised(club, 2005));
  expect(s.historicalRoster).toBe(200509);
  expect(s.squad.filter(p => p.position === 'CB' && !p.isYouth).map(p => p.name).sort()).toEqual(names);
  expect(oppRosterFor(old, club).some(p => p.p === 'CB')).toBe(false);
  expect(loadCareer(JSON.stringify({ ...s, historicalRoster: 201009 }))).toBeNull();
  expect(loadCareer(JSON.stringify({ ...s, roster2020: 1 }))).toBeNull();
  const buyer = reload(revised('Arsenal', 2005));
  const market = buildMarket(buyer).filter(p => names.includes(p.name));
  expect(market.map(p => p.name).sort()).toEqual(names);
  const countries: Record<string, string> = {
    'Arjan de Zeeuw': 'Netherlands', 'Stéphane Henchoz': 'Switzerland',
    'Carlos Cuéllar': 'Spain', 'Miguel Flaño': 'Spain', 'Jorge Vargas': 'Chile',
    'Alessandro Grandoni': 'Italy', 'Francesco Bega': 'Italy', 'Michele Canini': 'Italy',
    'Marino Biliškov': 'Croatia', 'Uwe Möhrle': 'Germany',
  };
  for (const card of market) {
    expect(card.club).toBe(club);
    expect(shownNation(s.eraId, card)).toBe(countries[card.name]);
    expect(buyPlayer(buyer, { ...card, price: card.price + 1 })).toBeNull();
    expect(buyPlayer(buyer, { ...card, club: 'Portsmouth' })).toBeNull();
    const bought = reload(buyPlayer(buyer, card)!);
    expect(bought.budget).toBeCloseTo(buyer.budget - card.price);
    expect(shownNation(s.eraId, bought.squad.find(p => p.name === card.name)!)).toBe(countries[card.name]);
    expect(oppRosterFor(bought, club).some(p => p.n === card.name)).toBe(false);
    expect(buildMarket(bought).some(p => p.name === card.name)).toBe(false);
  }
});

it('keeps the original sellers in old and edited saves and moves each summer signing only once', () => {
  const old = opening(2005);
  const edit = swapClubs(null, 'Arsenal', 'Bayern Munich', 'era2005')!;
  const edited = startCareer('Chelsea', 'era2005', undefined, undefined, undefined, edit,
    { latestRosters: true, historicalMatchdayCover: 1 });
  expect(edited.historicalRoster).toBeUndefined();
  const now = reload(revised('Chelsea', 2005));
  const listed = (s: CareerState, name: string) => buildMarket(s).filter(p => p.name === name).map(p => p.club);
  for (const [from, to, name] of [
    ['Newcastle', 'Aston Villa', 'Aaron Hughes'],
    ['Newcastle', 'Portsmouth', "Andrew O'Brien"],
    ['Portsmouth', 'Wigan Athletic', 'Arjan de Zeeuw'],
  ]) {
    for (const prior of [old, edited, reload(old)]) expect(listed(prior, name)).toEqual([from]);
    expect(listed(now, name)).toEqual([to]);
    expect(oppRosterFor(now, from).some(p => p.n === name)).toBe(false);
    expect(oppRosterFor(now, to).filter(p => p.n === name)).toHaveLength(1);
    expect(buyPlayer(now, buildMarket(old).find(p => p.name === name)!)).toBeNull();
  }
  expect(oppRosterFor(now, 'Newcastle').filter(p => p.p === 'CB').map(p => p.n).sort())
    .toEqual(['Jean-Alain Boumsong', 'Titus Bramble']);
});

it('keeps both Cagliari centre-backs inside when there is no right-back', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('150|test'));
  const s = revised('Inter Milan', 2005);
  const week = s.calendar.findIndex(e => e.type === 'league' && fixtureFor(s, e)?.opponent === 'Cagliari');
  const live = playNextEntry({ ...s, week }).state.live!;
  const slots = FORMATIONS[live.oppFormationIndex!].slots;
  expect(live.oppXi!.filter((_, i) => slots[i].label === 'CB').map(p => p.n).sort()).toEqual(september05.Cagliari);
});

it('keeps both Montpellier centre-backs central even without a complete attack', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('2015'));
  const s = revised('PSG');
  const week = s.calendar.findIndex(e => e.type === 'league' && fixtureFor(s, e)?.opponent === 'Montpellier');
  const live = playNextEntry({ ...s, week }).state.live!;
  const slots = FORMATIONS[live.oppFormationIndex!].slots;
  expect(live.oppXi!.filter((_, i) => slots[i].label === 'CB').map(p => p.n).sort()).toEqual(['Daniel Congré', 'Hilton']);
});
