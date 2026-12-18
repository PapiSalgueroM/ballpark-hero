import { lineupImpact, type FinderOffer, type FinderPlayer, type FinderTarget } from './tradeFinder';

export type TargetRow = { teamId: string; player: FinderPlayer };
export type TargetDeal = { outgoing: FinderPlayer; offer: FinderOffer };
export type TargetRank = 'value' | 'lineup' | 'room';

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

export function rankedDeals(deals: TargetDeal[], rank: TargetRank, keepPicks: boolean, protectCore: boolean) {
  return deals.filter(({ offer }) => (!keepPicks || !offer.sweeten)
    && (!protectCore || !offer.depth?.some(line => line.after.length < line.before.length)))
    .sort(({ offer: a }, { offer: b }) => {
      const delta = rank === 'room' ? (b.finances?.mine.after.room ?? 0) - (a.finances?.mine.after.room ?? 0)
        : rank === 'lineup' ? lineupImpact(b) - lineupImpact(a) : 0;
      return delta || b.gain - a.gain || Number(a.sweeten) - Number(b.sweeten);
    });
}
