import type { FinderDepthSlots, FinderPlayer } from './tradeFinder';
import type { TargetRow } from './tradeTargets';

type Core = Map<string, FinderPlayer[]>;
function lineup(players: readonly FinderPlayer[]) {
  const groups: Core = new Map();
  for (const player of players) {
    if (player.out) continue;
    if (!groups.has(player.pos)) groups.set(player.pos, []);
    groups.get(player.pos)!.push(player);
  }
  for (const group of groups.values()) group.sort((a,b) => b.ovr - a.ovr);
  return groups;
}

// Work from each position's last starter and first reserve. Removing a
// starter promotes that reserve before an incoming player competes for a spot.
function impact(groups: Core, slots: FinderDepthSlots, send: FinderPlayer, take: FinderPlayer) {
  const source = groups.get(send.pos) ?? [];
  const n = slots[send.pos] ?? 1;
  const starter = !send.out && source.slice(0,n).some(p => p.id === send.id);
  const reserve = source[n]?.ovr ?? 0;
  const floor = take.pos === send.pos && starter ? reserve
    : groups.get(take.pos)?.[(slots[take.pos] ?? 1) - 1]?.ovr ?? 0;
  const loss = starter ? send.ovr - reserve : 0;
  const gain = take.out ? 0 : Math.max(0, take.ovr - floor);
  return { delta: gain - loss, gain, loss, gap: starter && !reserve && (take.pos !== send.pos || !!take.out) };
}

export function otherCore(players: readonly FinderPlayer[], slots: FinderDepthSlots, send: FinderPlayer, take: FinderPlayer) {
  return impact(lineup(players), slots, send, take);
}

export type Fit = { row: TargetRow; send: FinderPlayer; ours: number; theirs: number };
export type PartnerOrder = 'balanced' | 'young' | 'salary';
export function partnerSearch(mine: readonly FinderPlayer[], eligible: FinderPlayer[], rows: TargetRow[], slots: FinderDepthSlots,
  position: string, mode: PartnerOrder, strict: boolean) {
  const ours = lineup(mine);
  const rosters = new Map<string, FinderPlayer[]>();
  for (const { teamId, player } of rows) {
    if (!rosters.has(teamId)) rosters.set(teamId, []);
    rosters.get(teamId)!.push(player);
  }
  const rivals = new Map([...rosters].map(([id, players]) => [id, lineup(players)]));
  const fits: Fit[] = [];
  for (const row of rows) {
    const target = row.player;
    if (target.out || (position && target.pos !== position)) continue;
    const theirs = rivals.get(row.teamId)!;
    for (const send of eligible) {
      if (send.out || send.pos === target.pos) continue;
      const a = impact(ours, slots, send, target);
      if (a.gap || a.delta <= 0) continue;
      const b = impact(theirs, slots, target, send);
      if (b.gap || b.delta < 0 || (strict && !b.delta)) continue;
      fits.push({ row, send, ours: a.delta, theirs: b.delta });
    }
  }
  const saving = (x: Fit) => x.send.salary - x.row.player.salary;
  const balanced = (x: Fit) => Math.min(x.ours, x.theirs);
  return fits.sort((a,b) => (mode === 'young' ? a.row.player.age - b.row.player.age :
    mode === 'salary' ? saving(b) - saving(a) : 0) || balanced(b) - balanced(a)
    || b.ours - a.ours || b.theirs - a.theirs || saving(b) - saving(a));
}
