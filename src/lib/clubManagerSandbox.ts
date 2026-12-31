import type { Position } from '@/types/game';
import { ALL_POSITIONS } from './positionFit';
import {
  squadPlacesUsed, bakedToCMPlayer, buildMarket, canLeaveSquad, customFounderNameTaken, customFounderValue,
  managerHomelands, freeSquadId, oppRosterFor, recordActualRosterTransfer, recordLeagueDeparture, refreshWorldRoster,
  sandboxClubStrength, setPiecesWithout, validCustomFounderName, wageFor, worldLeagueDefs, worldRatingProgress, worldYear,
  type CareerState, type CMPlayer,
} from './clubManager';
import { recordWorldRosterTransfer, worldRosterView } from './clubManagerWorldRoster';

export type SandboxEdit =
  | { kind: 'enable' }
  | { kind: 'budget'; millions: number }
  | { kind: 'create'; club: string; name: string; nation?: string; position: Position; age: number; overall: number }
  | { kind: 'nation'; club: string; id: string; nation: string }
  | { kind: 'rate'; club: string; id: string; overall: number }
  | { kind: 'move'; club: string; id: string; destination: string };

export function sandboxClubs(career: CareerState): string[] {
  const clubs = new Set(worldLeagueDefs(career).flatMap(l => l.clubs));
  clubs.delete(career.clubName);
  return [career.clubName, ...Array.from(clubs).sort((a, b) => a.localeCompare(b))];
}

export function sandboxRoster(career: CareerState, club: string): { id: string; player: CMPlayer }[] {
  if (club === career.clubName) return career.squad.map(player => ({ id: player.id, player }));
  const records = worldRosterView(career)?.records.filter(record => record.owner === club) ?? [];
  return oppRosterFor(career, club).map(row => {
    const id = JSON.stringify([row.n, row.p, row.a]);
    const recorded = records.find(r => r.key === row.worldRosterKey);
    const player = recorded ? { ...recorded.player, rating: row.r, age: row.a } : bakedToCMPlayer(row);
    return { id, player };
  });
}

const whole = (n: number, low: number, high: number) => Number.isInteger(n) && n >= low && n <= high;
const normalize = (s: string) => s.trim().normalize('NFKC').toLowerCase();

export function editSandbox(career: CareerState, edit: SandboxEdit): CareerState | null {
  if (career.live || career.sacked || career.wilderness || career.retired) return null;
  if (edit.kind === 'enable') return career.sandbox ? null : { ...career, sandbox: true };
  if (career.sandbox !== true) return null;
  if (edit.kind === 'budget') {
    if (!whole(edit.millions, 1, 1000)) return null;
    return { ...career, budget: Math.round((career.budget + edit.millions) * 10) / 10 };
  }
  const clubs = sandboxClubs(career);
  if (!clubs.includes(edit.club)) return null;
  const state = refreshWorldRoster(career);
  const next = editRoster(state, edit, clubs);
  if (!next) return null;
  const changedClubs = edit.kind === 'move' ? [edit.club, edit.destination] : [edit.club];
  const clubStrengths = { ...next.clubStrengths };
  for (const club of changedClubs) {
    if (club !== next.clubName) clubStrengths[club] = sandboxClubStrength(state, next, club);
  }
  return { ...next, clubStrengths };
}

function editRoster(state: CareerState, edit: Exclude<SandboxEdit, { kind: 'enable' | 'budget' }>, clubs: string[]): CareerState | null {
  const own = edit.club === state.clubName;
  const players = sandboxRoster(state, edit.club);
  let p: CMPlayer;
  if (edit.kind === 'create') {
    if (edit.nation !== undefined && !managerHomelands().includes(edit.nation)) return null;
    const name = edit.name.trim();
    if (!validCustomFounderName(name) || customFounderNameTaken(name, state.eraId)
      || !ALL_POSITIONS.includes(edit.position) || !whole(edit.age, 16, 42) || !whole(edit.overall, 1, 99)
      || (own && squadPlacesUsed(state) >= 30)) return null;
    const matching = (s: string) => normalize(s) === normalize(name);
    if (players.some(r => matching(r.player.name)) || state.squad.some(r => matching(r.name))
      || worldRosterView(state)?.records.some(r => matching(r.player.name))
      || buildMarket(state).some(r => matching(r.name)) || state.freeAgents?.some(r => matching(r.name))
      || state.loanedOut?.some(r => matching(r.player.name))) return null;
    p = bakedToCMPlayer({ n: name, p: edit.position, a: edit.age, r: edit.overall,
      v: customFounderValue(edit.overall, state.eraId, edit.age), g: true, nation: edit.nation });
    p.id = freeSquadId(state.squad, 'sandbox-' + encodeURIComponent(name));
    p.contractYears = 3;
    p.wage = wageFor(p);
  } else {
    const matches = players.filter(r => r.id === edit.id);
    if (matches.length !== 1) return null;
    p = matches[0].player;
    if (p.onLoan || state.loanedOut?.some(l => l.player.name === p.name)) return null;
    if (!own && !buildMarket(state).some(r => r.club === edit.club && r.name === p.name && r.age === p.age)) return null;
    if (edit.kind === 'nation') {
      if (!p.generated || p.nation === edit.nation || !managerHomelands().includes(edit.nation)) return null;
      p = { ...p, nation: edit.nation };
    } else if (edit.kind === 'rate') {
      if (!whole(edit.overall, 1, 99) || p.rating === edit.overall) return null;
      p = { ...p, rating: edit.overall };
      if (p.potential !== undefined) p.potential = Math.max(p.potential, p.rating);
      delete p.worldRatingForecast;
    } else if (edit.destination === edit.club || !clubs.includes(edit.destination)
      || (own && !canLeaveSquad(state, p))
      || (edit.destination === state.clubName && squadPlacesUsed(state) >= 30)
      || sandboxRoster(state, edit.destination).some(r => normalize(r.player.name) === normalize(p.name))) return null;
  }
  // The editor works with today's ratings. A newly recorded rival used to
  // accrue the whole season's development again on the next roster read.
  // Start the remaining projection at this league round, as on a transfer.
  if (!own || edit.kind === 'create' || edit.kind === 'rate') {
    const progress = worldRatingProgress(state);
    if (progress > 0) p = { ...p, worldRatingStart: [worldYear(state), progress] };
  }
  const base = edit.kind === 'create' && own ? { ...state, squad: [...state.squad, p] } : state;
  const tracked = recordWorldRosterTransfer(base, { kind: 'sandbox', from: edit.club, to: edit.club,
    player: p, since: p.worldRosterSince });
  if (tracked.worldRoster === base.worldRoster) return null;
  if (edit.kind !== 'move') {
    if ((edit.kind === 'rate' || edit.kind === 'nation') && own) return { ...tracked, squad: tracked.squad.map(old =>
      old.id === p.id ? { ...p, worldRosterKey: old.worldRosterKey } : old) };
    return tracked;
  }
  const incoming = edit.destination === state.clubName;
  if (incoming) {
    const newSigning = bakedToCMPlayer({ n: p.name, p: p.position, a: p.age, r: p.rating,
      v: p.value ?? 0, g: p.generated, nation: p.nation, worldRosterKey: p.worldRosterKey,
      since: p.worldRosterSince, potential: p.potential, lv: p.lv });
    p = { ...newSigning, id: freeSquadId(state.squad, p.id), contractYears: 3, wage: wageFor(p) };
  }
  const prior = incoming ? { ...tracked, squad: [...tracked.squad, p] } : tracked;
  const moved = recordActualRosterTransfer(prior, p, edit.club, edit.destination, 'permanent');
  if (prior.worldRoster === moved.worldRoster) return null;
  if (!own) return moved;
  return { ...moved, squad: moved.squad.filter(player => player.id !== p.id),
    xiIds: moved.xiIds.map(id => id === p.id ? null : id),
    setPieces: setPiecesWithout(moved.setPieces, p.id),
    incomingBids: moved.incomingBids?.filter(bid => bid.playerId !== p.id),
    departedLeagueLines: recordLeagueDeparture(state, p) };
}
