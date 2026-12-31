import { ClubSelect } from './ClubSelect';
import { useState } from 'react';
import type { NationalProspect } from '@/lib/clubManagerNationalProspects';
import type { NationalPlayer } from '@/lib/clubManagerNationalXI';

export function NationalProspectCalls({ prospects, pool, keys, starters, outfieldFull: full, update }: {
  prospects: NationalProspect[];
  pool: NationalPlayer[];
  keys: string[];
  starters: string[];
  outfieldFull: boolean;
  update: (keys: string[]) => void;
}) {
  const [target, setTarget] = useState('');
  const [out, setOut] = useState('');
  const player = prospects.find(p => p.key === target) ?? prospects[0];
  if (!player) return null;
  const called = keys.includes(player.key);
  const reserves = pool.filter(p => keys.includes(p.key) && !starters.includes(p.key) && p.position !== 'GK')
    .sort((a, b) => Number(b.position === player.position) - Number(a.position === player.position) || a.rating - b.rating);
  const leaving = reserves.find(p => p.key === out);
  return (
    <details data-cm-national-prospects className="min-w-0 rounded-lg border border-border bg-background/50 px-2">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Dual-national prospects · {prospects.length}</summary>
      <div className="space-y-2 pb-2">
        <label className="block">Pick a prospect
          <ClubSelect aria-label="Dual-national prospect" value={player.key}
            onChange={e => { setTarget(e.target.value); setOut(''); }}>
            {prospects.map(p => <option key={p.key} value={p.key}>{p.name} · {p.position} · {p.rating}</option>)}
          </ClubSelect>
        </label>
        <p className="break-words font-semibold">{player.name} · {player.age} · {player.position} · {player.rating} OVR</p>
        <p>Generated player · Born in {player.origin.birth} · Parent from {player.origin.parent}. He’s held both nationalities since birth.</p>
        <p className="text-muted-foreground">In this career, his first competitive start locks in his choice. A call-up or a spot on the bench leaves both teams open.</p>
        {called ? <p role="status" className="font-semibold">In your squad. Save your call-ups to confirm.</p> : <>
          {full && <label className="block">Make room for {player.name}
            <ClubSelect value={leaving?.key ?? ''} onChange={e => setOut(e.target.value)}>
              <option value="">Choose a reserve</option>
              {reserves.map(p => <option key={p.key} value={p.key}>{p.name} · {p.position} · {p.rating}{p.generated && ' · Generated'}</option>)}
            </ClubSelect>
          </label>}
          <button type="button" disabled={full && !leaving} onClick={() => {
            if (full && !leaving) return;
            update(full ? keys.map(key => key === leaving?.key ? player.key : key) : [...keys, player.key]);
            setOut('');
          }} className="min-h-11 rounded-lg bg-primary px-3 font-bold text-primary-foreground disabled:opacity-50">Add to squad</button>
        </>}
      </div>
    </details>
  );
}
