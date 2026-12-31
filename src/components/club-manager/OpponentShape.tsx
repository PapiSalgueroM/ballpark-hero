import { useState } from 'react';
import { FORMATIONS, type LiveMatch } from '@/lib/clubManager';

type Sheet = Pick<LiveMatch, 'oppXi' | 'oppFormationIndex'>;

// Starting positions only. Never rebuild this view from today's roster,
// a completed half's future changes or the motion engine's fallback dots.
export function recordedShape(sheet?: Sheet | null) {
  const xi = sheet?.oppXi, index = sheet?.oppFormationIndex;
  if (index === undefined || !Number.isSafeInteger(index) || !FORMATIONS[index]
    || !Array.isArray(xi) || xi.length !== 11) return null;
  const identities = new Set<string>();
  for (const p of xi) {
    if (typeof p?.n !== 'string' || !p.n.trim() || !p.p || !Number.isFinite(p.r)) return null;
    identities.add(p.key || p.n);
  }
  return identities.size === 11 ? { xi, formation: FORMATIONS[index] } : null;
}

export function OpponentShape({ club, sheet, expanded }: { club: string; sheet: Sheet; expanded?: boolean }) {
  const [slot, select] = useState(0);
  const saved = recordedShape(sheet);
  if (!saved) return (
    <p data-cm-shape-missing className="my-2 text-xs text-muted-foreground break-words">
      {club}’s starting shape wasn’t recorded.
    </p>
  );
  const { xi, formation } = saved;
  const current = xi[slot];
  const heading = <span className="font-bold text-foreground">{club} · {formation.name}</span>;
  const board = (
    <div data-cm-shape={formation.name} className="my-2 min-w-0">
      <p className="mb-2 text-[11px] text-muted-foreground">At kick-off · Tap a position to see who started there.</p>
      <div className="mx-auto max-w-[310px] relative overflow-hidden rounded-xl border border-emerald-300/30 bg-emerald-950 text-white"
        style={{ backgroundImage: 'repeating-linear-gradient(0deg, transparent 0 10%, #ffffff08 10% 20%)' }}>
        <svg aria-hidden="true" viewBox="0 0 100 105" preserveAspectRatio="none" className="absolute inset-0 h-full w-full fill-none stroke-emerald-100/30" strokeWidth=".5">
          <path d="M3 3H97V102H3Z M3 52.5H97 M22 3V19H78V3 M22 102V86H78V102 M37 3V9H63V3 M37 102V96H63V102"/>
          <circle cx="50" cy="52.5" r="10"/>
        </svg>
        <div role="group" aria-label={club + ' starting positions'} className="relative w-full aspect-square min-h-[280px]">
          {formation.slots.map(({ label, x, y }, i) => (
            <button key={i} type="button" aria-label={label + ' · ' + xi[i].n + ' · ' + xi[i].r + ' OVR'}
              data-cm-start-slot={i} aria-pressed={slot === i} onClick={() => select(i)}
              style={{ left: x + '%', top: y + '%', width: 'min(14%, 44px)', height: 'min(12%, 44px)' }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
              <span className={'grid place-items-center rounded-full w-full max-w-8 aspect-square font-bold text-[10px] shadow-sm ' +
                (slot === i ? 'bg-amber-300 text-emerald-950 ring-2 ring-white' : 'bg-slate-50 text-slate-950')}>{label}</span>
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" data-cm-start-player className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-secondary px-3 py-2 text-xs">
        <span className="min-w-0 break-words">
          <b className="block text-foreground">{current.n}</b>
          <span className="text-muted-foreground">{current.p}{formation.slots[slot].label !== current.p && ' at ' + formation.slots[slot].label}
            {current.g && ' · simulated'}</span>
        </span>
        <span className="shrink-0 font-bold tabular-nums text-foreground">{current.r} OVR</span>
      </div>
    </div>
  );
  return expanded ? <div className="text-xs break-words">{heading}{board}</div> : (
    <details className="mt-3 rounded-xl border border-border bg-card px-3 text-xs" data-cm-starting-shape>
      <summary className="min-h-11 cursor-pointer break-words py-3 text-muted-foreground">
        Starting XI · {heading}
      </summary>
      {board}
    </details>
  );
}
