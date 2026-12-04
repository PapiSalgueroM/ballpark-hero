import { NFL_PICK_RULES, pickKey, roundSlots, validateLedger, type DraftSlot, type GmPickLedger } from './gmPicks';

const FINISH_GROUPS = ['missed', 'wildcard', 'divisional', 'conference', 'runnerUp', 'champion'] as const;
type Finish = typeof FINISH_GROUPS[number];

export const NFL_DRAFT_TEAM_COUNT = 32;

export interface NflDraftStanding {
  team: string;
  wins: number;
  losses: number;
  ties?: number;
  scheduleStrength: number;
  finish: Finish;
}

export interface NflDraftSlot extends DraftSlot { overall: number }

export interface NflDraftResultDetail {
  playerId: string;
  playerName: string;
  pos: string;
  grade: number;
}

export interface NflDraftResult {
  key: string;
  prospectId: string;
  detail?: NflDraftResultDetail;
}

export interface NflDraftRoom {
  v: 1;
  season: number;
  queue: NflDraftSlot[];
  results: NflDraftResult[];
}

const winShare = ({ wins, losses, ties = 0 }: NflDraftStanding) => (wins + ties / 2) / Math.max(1, wins + losses + ties);

/** The original club's record and exit set the slot. The current owner is applied afterward. */
export function nflDraftOriginalRounds(standings: NflDraftStanding[]): string[][] {
  const segments: string[][] = [];
  for (const finish of FINISH_GROUPS) {
    const sorted = standings.filter(row => row.finish === finish).sort((a, b) =>
      winShare(a) - winShare(b) || a.scheduleStrength - b.scheduleStrength || a.team.localeCompare(b.team));
    let previous: NflDraftStanding | undefined;
    for (const row of sorted) {
      if (previous && winShare(previous) === winShare(row) && finish !== 'runnerUp' && finish !== 'champion') {
        segments.at(-1)!.push(row.team);
      } else segments.push([row.team]);
      previous = row;
    }
  }
  return Array.from({ length: NFL_PICK_RULES.rounds }, (_, round) => segments.flatMap(segment => {
    const offset = round % segment.length;
    return [...segment.slice(offset), ...segment.slice(0, offset)];
  }));
}

export function createNflDraftRoom(ledger: GmPickLedger, season: number, orders: unknown): NflDraftRoom | null {
  const originals = new Set(ledger.picks.map(pick => pick.orig));
  if (originals.size !== NFL_DRAFT_TEAM_COUNT || !Array.isArray(orders) || orders.length !== NFL_PICK_RULES.rounds ||
      orders.some(order => !Array.isArray(order) || order.length !== originals.size ||
        new Set(order).size !== originals.size || order.some(team => !originals.has(team)))) return null;

  const queue = orders.flatMap((order, index) => roundSlots(ledger, season, index + 1, order))
    .map((slot, index) => ({ ...slot, pick: { ...slot.pick }, overall: index + 1 }));
  return readNflDraftRoom({ v: 1, season, queue, results: [] }, ledger, season);
}

export function takeNflDraftSlot(room: NflDraftRoom, holder: string, prospectId: string, detail?: NflDraftResultDetail): NflDraftRoom | null {
  const next = room.queue[room.results.length];
  if (!next || next.pick.holder !== holder || !prospectId || room.results.some(result => result.prospectId === prospectId)) return null;
  const result: NflDraftResult = { key: pickKey(next.pick), prospectId };
  if (detail) result.detail = { ...detail };
  return { ...room, results: [...room.results, result] };
}

export function readNflDraftRoom(raw: unknown, ledger: GmPickLedger, season: number): NflDraftRoom | null {
  if (!raw || typeof raw !== 'object') return null;
  const room = raw as NflDraftRoom;
  if (room.v !== 1 || room.season !== season || !Array.isArray(room.results) || !Array.isArray(room.queue)) return null;
  const expected = new Map(ledger.picks.filter(pick => pick.year === season).map(pick => [pickKey(pick), pick]));
  if (room.queue.length !== expected.size || room.results.length > room.queue.length) return null;
  let round = 0;
  let slot = 0;
  const choices = new Set<string>();
  const players = new Set<string>();
  for (let index = 0; index < room.queue.length; index++) {
    const row = room.queue[index];
    if (!row?.pick || row.overall !== index + 1 || row.round !== row.pick.round) return null;
    const key = pickKey(row.pick);
    const known = expected.get(key);
    if (!known || known.holder !== row.pick.holder) return null;
    if (row.round === round + 1) {
      round = row.round;
      slot = 0;
    }
    slot += 1;
    if (row.round !== round || row.slot !== slot) return null;
    expected.delete(key);
    if (index < room.results.length) {
      const result = room.results[index];
      if (result?.key !== key || typeof result.prospectId !== 'string' || !result.prospectId || choices.has(result.prospectId)) return null;
      choices.add(result.prospectId);
      if (result.detail !== undefined) {
        const detail = result.detail;
        if (!detail || typeof detail.playerId !== 'string' || !detail.playerId || players.has(detail.playerId) ||
            typeof detail.playerName !== 'string' || !detail.playerName || typeof detail.pos !== 'string' || !detail.pos ||
            !Number.isFinite(detail.grade) || detail.grade < 0 || detail.grade > 100) return null;
        players.add(detail.playerId);
      }
    }
  }
  return expected.size === 0 && round === NFL_PICK_RULES.rounds ? room : null;
}

export function readNflDraftArchive(raw: unknown, clubs: string[], season: number): NflDraftRoom | null {
  if (!raw || typeof raw !== 'object' || clubs.length !== NFL_DRAFT_TEAM_COUNT) return null;
  const room = raw as Partial<NflDraftRoom>;
  const count = NFL_DRAFT_TEAM_COUNT * NFL_PICK_RULES.rounds;
  if (!Array.isArray(room.queue) || room.queue.length !== count || !Array.isArray(room.results) ||
      room.results.length !== count || room.results.some(result => !result?.detail)) return null;
  const ledger = validateLedger({ v: 1, picks: room.queue.map(row => row?.pick) }, clubs, NFL_PICK_RULES);
  if (!ledger || ledger.picks.some(pick => pick.year !== season || pick.kind || pick.seq || pick.origUnknown)) return null;
  return readNflDraftRoom(room, ledger, season);
}
