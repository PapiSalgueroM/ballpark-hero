import { useState } from 'react';
import { nflOpeningPickNote } from '@/lib/nflOpeningDraftRights';
import type { NflDraftRoom } from '@/lib/nflSevenRoundDraft';

const selectStyle = 'min-h-11 rounded-lg border border-border bg-background px-3 text-sm';

export function NflFullDraftResults({ room, teamName, openingRights }: { room: NflDraftRoom; teamName: (id: string) => string; openingRights?: boolean }) {
  const [round, setRound] = useState('all');
  const [position, setPosition] = useState('all');
  if (!Array.isArray(room.queue) || !Array.isArray(room.results)) return null;
  const rows = room.results.flatMap((result, index) => {
    const slot = room.queue[index];
    return result?.detail && slot?.pick ? [{ ...slot, detail: result.detail }] : [];
  });
  const roles = [...new Set(rows.map(row => row.detail.pos))].sort();
  const visible = rows.filter(row => (round === 'all' || row.round === Number(round)) && (position === 'all' || row.detail.pos === position));
  if (!rows.length) return null;

  return (
    <details className="rounded-xl border border-border bg-card px-3 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{room.season + 1} draft results · {rows.length} of {room.queue.length} picks</summary>
      <div className="space-y-3 pb-3">
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-2 text-xs font-semibold">Result round
            <select className={selectStyle} value={round} onChange={event => setRound(event.target.value)}>
              <option value="all">All rounds</option>
              {Array.from({ length: 7 }, (_, index) => index + 1).map(value => <option key={value} value={value}>Round {value}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold">Result position
            <select className={selectStyle} value={position} onChange={event => setPosition(event.target.value)}>
              <option value="all">All positions</option>
              {roles.map(role => <option key={role} value={role}>{role}</option>)}
            </select>
          </label>
        </div>
        {visible.length ? <ol aria-label="Draft selections" className="max-h-72 divide-y divide-border overflow-y-auto">
          {visible.map(row => <li key={row.overall} className="py-2">
            <p><strong>#{row.overall} {row.detail.playerName}</strong> · {row.detail.pos} · OVR {row.detail.grade}</p>
            <p className="text-xs text-muted-foreground">Round {row.round} · {teamName(row.pick.holder)}{row.pick.orig !== row.pick.holder ? ` via ${teamName(row.pick.orig)}` : ''}{openingRights && nflOpeningPickNote(row.pick) && <span title={nflOpeningPickNote(row.pick)}> · Provisional</span>}</p>
          </li>)}
        </ol> : <p role="status" className="text-muted-foreground">No selections match those filters.</p>}
      </div>
    </details>
  );
}
