import { useState } from 'react';
import { isAvailable, setPieceCandidates, type CareerState } from '@/lib/clubManager';
import { KICK_ROLES, kickLimit, type KickRole } from '@/lib/clubManagerKickOrders';
import { SET_PIECE_INFO } from '@/lib/clubManagerUiInfo';

const jobName = (role: KickRole) => role === 'longFreeKicks' ? 'Long free kicks' : SET_PIECE_INFO[role].label;

export type SaveKickOrder = (job: KickRole, ids: string[], expected: CareerState) => boolean;

export function KickOrderPanel({ career, saved, onSave }: {
  career: CareerState; saved: CareerState; onSave: SaveKickOrder;
}) {
  const [role, selectRole] = useState<KickRole>('longFreeKicks');
  const [failed, setFailed] = useState(false);
  const sp = career.setPieces;
  const long = role === 'longFreeKicks';
  const first = long ? null : sp?.[role];
  const ids = sp?.kickOrders?.[role] ?? [];
  const pool = setPieceCandidates(career, long ? 'freeKicks' : role);
  const primary = pool.find(p => p.id === first);
  const list = first ? [first, ...ids] : ids;
  const next = list.map(id => pool.find(p => p.id === id))
    .find(p => p && career.xiIds.includes(p.id) && isAvailable(p));
  function change(rank: number, id: string) {
    const order = [...ids];
    const swap = order.indexOf(id);
    if (!id) order.splice(rank, 1);
    else {
      if (swap !== -1) order[swap] = order[rank];
      order[rank] = id;
    }
    setFailed(!onSave(role, order, saved));
  }

  return <div className="mt-3 space-y-2 border-t border-border pt-3 text-xs" data-cm-kick-orders>
    <h3 className="font-bold">Long free kicks and backups</h3>
    <p className="text-muted-foreground">Pick who steps up if your first choice is off the pitch. Pick a name already on the list to swap places.</p>
    <select aria-label="Set piece to rank" value={role} onChange={e => { selectRole(e.target.value as KickRole); setFailed(false); }}
      className="block w-full min-h-11 rounded-lg border border-border bg-secondary px-2 text-sm font-semibold">
      {KICK_ROLES.map(key => <option value={key} key={key}>{jobName(key)}</option>)}
    </select>
    {!long && <p>First choice · {primary?.name ?? 'Auto pick'}</p>}
    {Array.from({ length: Math.min(ids.length + 1, kickLimit(role)) }, (_, i) => {
      const label = long && !i ? 'First choice' : 'Backup ' + (long ? i : i + 1);
      return <label key={i} className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-1">
        <span>{label}</span>
        <select aria-label={jobName(role) + ' ' + label} value={ids[i] ?? ''} onChange={e => change(i, e.target.value)}
          className="min-w-0 min-h-11 w-full rounded-lg border border-border bg-background px-1 text-sm">
          <option value="">{ids[i] ? 'Remove from order' : long && !i ? 'Use free kick taker' : 'Add backup'}</option>
          {pool.filter(p => p.id !== first && (ids[i] || !ids.includes(p.id))).map(p =>
            <option key={p.id} value={p.id}>{p.name} · {!isAvailable(p) ? 'Out' : career.xiIds.includes(p.id) ? 'XI' : 'Bench'}</option>)}
        </select>
      </label>;
    })}
    {failed && <p role="alert" className="text-destructive">Couldn't save that order. Check your save and try again.</p>}
    <p role="status" className="break-words font-semibold text-primary">
      {next ? 'In this lineup · ' + next.name : long ? 'Uses your regular free kick order' : 'Auto pick from the players on the pitch'}
    </p>
    {long && <p className="text-muted-foreground">These are direct shots from distance. If nobody on this list is playing, your regular free kick order takes over.</p>}
  </div>;
}
