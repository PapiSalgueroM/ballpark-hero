import { lineupImpact, type FinderOffer, type FinderPlayer, type FinderTarget } from './tradeFinder';
import { salaryDelta } from './tradeShortlist';

export type TargetRow = { teamId: string; player: FinderPlayer };
export type TargetDeal = { outgoing: FinderPlayer; offer: FinderOffer };
export type TargetRank = 'value' | 'lineup' | 'room' | 'cost';

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export function searchTargets(rows: TargetRow[], label: (team: string) => string,
  query: string, club: string, position: string, order: 'rating' | 'salary' | 'age') {
  const words = query.split(/\s+/).map(normalize).filter(Boolean);
  return rows.filter(({ teamId, player }) => {
    if ((club && club !== teamId) || (position && player.pos !== position)) return false;
    if (!words.length) return true;
    const haystack = normalize([player.name, teamId, label(teamId), player.pos].join(' '));
    return words.every(word => haystack.includes(word));
  }).sort((a, b) => {
    const x = a.player, y = b.player;
    return (order === 'rating' ? 0 : x[order] - y[order]) || y.ovr - x.ovr || x.age - y.age || x.name.localeCompare(y.name);
  });
}

// A targeted probe uses the same club rules, active roster, draft picks and
// finances as a normal search. Keep every accepted outgoing alternative.
export function targetDeals(roster: readonly FinderPlayer[], target: FinderTarget,
  quote: (id: string, target: FinderTarget) => FinderOffer[]): TargetDeal[] {
  return roster.flatMap(outgoing => {
    const offer = quote(outgoing.id, target).find(o => o.teamId === target.teamId && o.playerId === target.playerId);
    return offer ? [{ outgoing, offer }] : [];
  });
}

export function compareDeals(first: TargetDeal, second: TargetDeal, rank: TargetRank) {
  const a = first.offer, b = second.offer;
  const delta = rank === 'room' ? (b.finances?.mine.after.room ?? -Infinity) - (a.finances?.mine.after.room ?? -Infinity)
    : rank === 'lineup' ? lineupImpact(b) - lineupImpact(a)
    : rank === 'cost' ? (salaryDelta(first) ?? Infinity) - (salaryDelta(second) ?? Infinity) : 0;
  return delta || b.gain - a.gain || Number(a.sweeten) - Number(b.sweeten);
}

export function rankedDeals(deals: TargetDeal[], rank: TargetRank, keepPicks: boolean, protectCore: boolean) {
  return deals.filter(({ offer }) => (!keepPicks || !offer.sweeten)
    && (!protectCore || !offer.depth?.some(line => line.after.length < line.before.length)))
    .sort((a, b) => compareDeals(a, b, rank));
}

export type TargetQuotes = { row: TargetRow; deals: TargetDeal[] };

// Rank the best eligible package for each target, leaving unreachable
// targets visible at the end so changing a constraint can bring them back.
export function compareTargets(results: TargetQuotes[], rank: TargetRank, keep: boolean, cover: boolean) {
  return results.map(({ row, deals }) => {
    const options = rankedDeals(deals, rank, keep, cover);
    return { row, total: deals.length, count: options.length, best: options[0] };
  }).sort((a, b) => a.best && b.best ? compareDeals(a.best, b.best, rank) : Number(!!b.best) - Number(!!a.best));
}
