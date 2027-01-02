import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, heldPositions, isAvailable, loanIn, loadCareer, oppRosterFor, playNextEntry,
  registerLeagueOverrides, releasePlayer, renewContract, shownNation, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import { additionalRole20, EIBAR_2020, LOANS_2020, PAIRINGS_2020, PROMOTED_2020 } from '@/data/clubManagerLoans2020';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const teams = {
  'Cádiz': [
    ['David Gil', 'GK', 'Spain', 25],
    ['Jeremías Ledesma', 'GK', 'Argentina', 26, 'Rosario Central'],
    ['Juan Cala', 'CB', 'Spain', 30],
    ['Marcos Mauro', 'CB', 'Argentina', 28],
    ['Fali', 'CB', 'Spain', 26],
    ['Pedro Alcalá', 'CB', 'Spain', 30],
  ],
  Crotone: [
    ['Alex Cordaz', 'GK', 'Italy', 37],
    ['Luca Marrone', 'CB', 'Italy', 29],
    ['Vladimir Golemić', 'CB', 'Serbia', 28],
    ['Giuseppe Cuomo', 'CB', 'Italy', 21],
    ['Lisandro Magallán', 'CB', 'Argentina', 26, 'Ajax'],
    ['Sebastiano Luperto', 'CB', 'Italy', 23, 'Napoli'],
    ['Koffi Djidji', 'CB', "Cote d'Ivoire", 27, 'Torino'],
  ],
} as const;

const open = (club: string, older: boolean | typeof EIBAR_2020 = false) => startCareer(club, 'era2020', undefined, undefined, undefined,
  undefined, { historicalMatchdayCover: 1, inSeasonRatings: true,
    ...(older ? { roster2020: older === true ? LOANS_2020 : older } : { latestRosters: true as const }) });
const read = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('promoted-2020')); });
afterEach(() => {
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

it.each(Object.entries(teams))('registers the same %s players in the picker, on the pitch and after reload', (club, rows) => {
  const team = clubEditions(club).find(c => c.id === 'era2020')!;
  const preview = openingSnapshot(team, PROMOTED_2020)!;
  const before = openingSnapshot(team, LOANS_2020)!;
  expect(preview.partial).toBe(true);
  expect(preview.players.length - before.players.length).toBe(rows.length);
  const visitor = read(previous('Arsenal'));
  const opponents = oppRosterFor(visitor, club);
  const market = buildMarket(visitor);
  let s = read(previous(club));
  for (const [name, position, nation, age, parent] of rows) {
    const players = s.squad.filter(p => p.name === name);
    expect(players).toHaveLength(1);
    const p = players[0];
    expect(p).toMatchObject({ position, age });
    expect(shownNation(s.eraId, p)).toBe(nation);
    expect(isAvailable(p)).toBe(true);
    expect(preview.players.find(r => r.name === name)).toMatchObject({ position, age, rating: p.rating });
    expect(opponents.filter(r => r.n === name)).toHaveLength(1);
    expect(opponents.find(r => r.n === name)?.g).toBeFalsy();
    expect(market.filter(r => r.name === name).map(r => r.club)).toEqual(parent ? [] : [club]);
    if (!parent) { expect(p.onLoan).toBeFalsy(); continue; }
    expect(p).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate: '2021-06-30' } });
    expect(worldRosterOwner(s, p.worldRosterKey!)).toBe(parent);
    expect(oppRosterFor(visitor, parent).some(r => r.n === name)).toBe(false);
    expect(releasePlayer(s, p.id)).toBeNull();
    expect(renewContract(s, p.id)).toBeNull();
  }
  for (let i = 0; i < 8 && !s.table.some(t => t.w + t.d + t.l); i++) {
    const turn = playNextEntry(s, { skipHalftime: true });
    expect(turn.blocked).toBeFalsy();
    s = turn.state;
  }
  expect(s.table.some(t => t.w + t.d + t.l)).toBe(true);
  const loaded = read(s);
  for (const [name] of rows) expect(loaded.squad.filter(p => p.name === name)).toHaveLength(1);
});

it.each([['Lisandro Magallán', 'Alavés'], ['Koffi Djidji', 'Torino'], ['Sebastiano Luperto', 'Napoli']])(
  'retains the prior %s listing only in its own save', (name, club) => {
    const old = read(open('Arsenal', true));
    const card = buildMarket(old).find(p => p.name === name)!;
    expect(card.club).toBe(club);
    const s = read(open('Arsenal'));
    expect(oppRosterFor(s, club).some(p => p.n === name)).toBe(false);
    expect(buyPlayer(s, card)).toBeNull();
    expect(loanIn(s, card)).toBeNull();
    expect(buildMarket(read(old))).toContainEqual(card);
    if (club !== 'Alavés') {
      const owner = read(open(club));
      expect(owner.squad.some(p => p.name === name)).toBe(false);
      expect(owner.loanedOut?.filter(l => l.player.name === name).map(l => l.club)).toEqual(['Crotone']);
    }
  },
);

const pairings = {
  Elche: ['Gonzalo Verdú', 'Dani Calvo', 'Diego González', 'Josema'],
  Huesca: ['Dimitrios Siovas', 'Jorge Pulido', 'Pablo Insua'],
  Spezia: ['Claudio Terzi', 'Martin Erlić', 'Ardian Ismajli', 'Jeff Chabot'],
  Benevento: ['Kamil Glik', 'Alessandro Tuia', 'Luca Caldirola', 'Federico Barba'],
  Angers: ['Romain Thomas', 'Ismaël Traoré', 'Mateo Pavlović'],
  Crotone: ['Marco Festa', 'Gian Marco Crespi'],
};

const previous = (club: string) => startCareer(club, 'era2020', undefined, undefined, undefined,
  undefined, { historicalMatchdayCover: 1, inSeasonRatings: true, roster2020: PROMOTED_2020 });

it.each([
  ...Object.entries(pairings).map(([club, players]) => ({
    club, names: club === 'Huesca' ? [...players, 'Sandro Ramírez'] : players, prior: false as const,
  })),
  { club: 'Huesca', names: pairings.Huesca, prior: EIBAR_2020 } as const,
])('uses recorded players in the $club preview, squad and away side (prior $prior)', ({ club, names, prior }) => {
  const edition = clubEditions(club).find(c => c.id === 'era2020')!;
  const earlier = openingSnapshot(edition, PROMOTED_2020)!;
  const preview = openingSnapshot(edition, prior || latestSquads(edition.id))!;
  expect(preview.players.length - earlier.players.length).toBe(names.length);
  const away = read(open('Arsenal', prior));
  const opponent = oppRosterFor(away, club).filter(p => !p.g);
  const market = buildMarket(away);
  const old = read(previous(club));
  let s = read(open(club, prior));
  for (const name of names) {
    const position = club === 'Crotone' ? 'GK' : name === 'Sandro Ramírez' ? 'ST' : 'CB';
    const rows = s.squad.filter(p => p.name === name);
    expect(rows).toHaveLength(1);
    expect(rows[0].generated).toBeFalsy();
    expect(rows[0].position).toBe(position);
    if (club === 'Crotone') {
      expect(shownNation(s.eraId, rows[0])).toBe('Italy');
      expect(rows[0].age).toBe(name === 'Marco Festa' ? 27 : 18);
    }
    expect(old.squad.some(p => p.name === name)).toBe(false);
    expect(preview.players.find(p => p.name === name)).toMatchObject({ position, age: rows[0].age, rating: rows[0].rating });
    expect(opponent.filter(p => p.n === name).map(p => p.p)).toEqual([position]);
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual(name === 'Jeff Chabot' ? [] : [club]);
  }
  for (let i = 0; i < 8 && !s.table.some(t => t.w + t.d + t.l); i++) {
    const turn = playNextEntry(s, { skipHalftime: true });
    expect(turn.blocked).toBeFalsy();
    s = turn.state;
  }
  expect(s.table.some(t => t.w + t.d + t.l)).toBe(true);
  const loaded = read(s);
  expect(loaded.squad.filter(p => names.includes(p.name))).toHaveLength(names.length);
  expect(loaded.squad.filter(p => p.position === 'CB' && !p.generated).length).toBeGreaterThanOrEqual(2);
});

it('keeps Chabot at Sampdoria in the previous edition and registers him once at Spezia in the next', () => {
  const old = read(previous('Arsenal'));
  const card = buildMarket(old).find(p => p.name === 'Jeff Chabot')!;
  expect(card.club).toBe('Sampdoria');
  const visitor = read(open('Arsenal'));
  expect(buyPlayer(visitor, card)).toBeNull();
  expect(loanIn(visitor, card)).toBeNull();
  const owner = read(open('Sampdoria'));
  const loan = owner.loanedOut!.find(l => l.player.name === card.name)!;
  expect(loan.club).toBe('Spezia');
  expect(owner.squad.some(p => p.name === card.name)).toBe(false);
  expect(owner.loanedOut!.find(l => l.player.name === 'Jeison Murillo')?.club).toBe('Celta Vigo');
  const club = read(open('Spezia'));
  const player = club.squad.find(p => p.name === card.name)!;
  expect(player).toMatchObject({ loanFrom: 'Sampdoria', onLoan: true, openingLoan: { endDate: '2021-06-30' } });
  expect(worldRosterOwner(club, player.worldRosterKey!)).toBe('Sampdoria');
  expect(releasePlayer(club, player.id)).toBeNull();
  expect(renewContract(club, player.id)).toBeNull();
  expect(buildMarket(read(old))).toContainEqual(card);
});

it.each([['Elche', 'Josema', 'LB'], ['Huesca', 'Jorge Pulido', 'RB'], ['Benevento', 'Federico Barba', 'LB']])(
  'keeps %s defender %s eligible on the flank after a transfer and reload', (club, name, flank) => {
    const start = read(open(club));
    expect(heldPositions(start.squad.find(p => p.name === name)!)).toEqual(['CB', flank]);
    const offer = read(open('Arsenal'));
    const card = buildMarket(offer).find(p => p.name === name)!;
    expect(card.club).toBe(club);
    for (const sign of [buyPlayer, loanIn]) {
      const bought = read(sign(offer, card)!);
      expect(heldPositions(bought.squad.find(p => p.name === name)!)).toEqual(['CB', flank]);
    }
  },
);

it('uses the documented identity when a player has moved, and excludes generated or unrelated players', () => {
  const player = { name: 'Josema', position: 'CB', age: 24 };
  const role = (club: string, extra = {}) => additionalRole20(PAIRINGS_2020, club, 1, { ...player, ...extra });
  expect(role('Elche')).toBe('LB');
  expect(role('Elche', { generated: true })).toBeUndefined();
  expect(role('Elche', { age: 23 })).toBeUndefined();
  expect(role('Arsenal')).toBeUndefined();
  expect(role('Elche', { worldRosterKey: 'unknown' })).toBeUndefined();
  expect(role('Arsenal', { worldRosterKey: JSON.stringify(['era2020', 'Elche', 'Josema', 'CB', 1997, 0]) })).toBe('LB');
  expect(additionalRole20(PROMOTED_2020, 'Elche', 1, player)).toBeUndefined();
});
