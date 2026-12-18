import { salarySchedule, type FinderDepthSlots, type FinderPlayer } from './tradeFinder';

export const commitment = (p: FinderPlayer) => salarySchedule(p.salary, p.years, p.fifthYearOption?.salary);
export function onBooks(player: FinderPlayer, years: number) {
  return (commitment(player)?.amounts.length ?? 0) > years;
}

const rating = (players: FinderPlayer[]) => players.reduce((n, p) => n + p.ovr, 0);

// Compare the same active roster on both sides of the swap. Do not treat an
// unknown contract as expiring and never project a draft pick as a starter.
export function projectSwap(mine: readonly FinderPlayer[], outgoing: FinderPlayer, incoming: FinderPlayer,
  slots: FinderDepthSlots, season: number) {
  const positions = [...new Set([incoming.pos, outgoing.pos])];
  const players = mine.filter(p => positions.includes(p.pos));
  const added = commitment(incoming), removed = commitment(outgoing);
  if (!added || !removed || !players.some(p => p.id === outgoing.id) || players.some(p => !commitment(p))) return undefined;
  return [1, 2].map(years => {
    const retained = players.filter(p => onBooks(p, years));
    const swapped = retained.filter(p => p.id !== outgoing.id);
    if (onBooks(incoming, years)) swapped.push(incoming);
    const lines = positions.map(position => {
      const count = slots[position] ?? 1;
      const core = (list: FinderPlayer[]) => list.filter(p => p.pos === position).sort((a,b) => b.ovr - a.ovr).slice(0, count);
      const before = core(retained), after = core(swapped);
      return { position, before, after, count, change: rating(after) - rating(before) };
    });
    return {
      season: season + years, lines,
      core: lines.reduce((sum, line) => sum + line.change, 0),
      gaps: lines.filter(l => l.after.length < l.before.length).map(l => l.position),
      payroll: Math.round(((added.amounts[years] ?? 0) - (removed.amounts[years] ?? 0)) * 100) / 100,
    };
  });
}

export type TradeProjection = ReturnType<typeof projectSwap>;
