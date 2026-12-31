import type { CareerState, IncomingBid } from './clubManager';

type MissedBid = Pick<IncomingBid, 'playerId' | 'playerName' | 'club' | 'offer' | 'loan'>;
export interface ClosedWindow {
  club: string;
  season: number;
  window: 'summer' | 'january';
  bids: MissedBid[];
}

const name = (s: unknown) => typeof s === 'string' && s.trim().length > 0 && s.length <= 150;
const valid = (b: MissedBid) => b && name(b.playerId) && name(b.playerName) && name(b.club)
  && Number.isFinite(b.offer) && b.offer >= 0 && (b.loan === undefined || typeof b.loan === 'boolean');

// A read-only receipt for the latest deadline, separate from executable
// offers. Clause decisions already have their own deadline news.
export function closeWindow(state: CareerState) {
  if (state.deadlineHistory !== 1 || !state.transferWindow) return;
  const bids = (state.incomingBids ?? []).filter(b => valid(b) && !b.clauseMet
    && (b.status === 'open' || b.status === 'improved')
    && state.squad.some(p => p.id === b.playerId && p.name === b.playerName))
    .slice(0, 30).map(({ playerId, playerName, club, offer, loan }) =>
      ({ playerId, playerName, club, offer, ...(loan && { loan: true }) }));
  if (!bids.length) delete state.closedWindow;
  else state.closedWindow = { club: state.clubName, season: state.season, window: state.transferWindow, bids };
}

export function lastClosedWindow(state: CareerState) {
  const row = state.closedWindow;
  if (state.deadlineHistory !== 1 || !row || row.club !== state.clubName || row.season !== state.season
    || state.transferWindow === 'summer' || (row.window !== 'summer' && row.window !== 'january')
    || row.window === state.transferWindow || !Array.isArray(row.bids) || !row.bids.length
    || row.bids.length > 30 || !row.bids.every(valid)) return;
  return row;
}
