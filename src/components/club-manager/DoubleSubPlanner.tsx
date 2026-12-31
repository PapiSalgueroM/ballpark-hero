import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeftRight, ChevronDown } from 'lucide-react';
import { benchFor, isBreakChange, sharesStop, type CareerState, type CMPlayer, type LiveChange } from '@/lib/clubManager';

type Props = {
  career: CareerState;
  firstOff: CMPlayer;
  others: CMPlayer[];
  bench: CMPlayer[];
  minute: number;
  plus?: number;
  stops: number | null;
  onConfirm: (change: Extract<LiveChange, { kind: 'doubleSub' }>) => void;
  children: ReactNode;
};

function Pick({ label, players, value, choose }: {
  label: string;
  players: CMPlayer[];
  value: string;
  choose: (id: string) => void;
}) {
  const selected = players.find(p => p.id === value);
  return (
    <label className="block min-w-0 text-xs text-muted-foreground">
      {label}
      <span className="relative mt-1 block">
        <select aria-label={label} value={value} onChange={e => choose(e.target.value)}
          className="block h-11 w-full min-w-0 appearance-none truncate rounded-lg border border-border bg-secondary pl-2 pr-7 text-base text-foreground sm:text-sm">
          <option value="">Pick a player</option>
          {players.map(p => <option key={p.id} value={p.id}>{p.position} · {p.name} · {p.rating} OVR · {Math.round(p.fitness)} fit</option>)}
        </select>
        {/* WebKit clips the last digits of long option labels. Keep the native
            picker and give the two numbers their own space when it is closed. */}
        {selected && (
          <span aria-hidden className="pointer-events-none absolute inset-px flex items-center gap-2 rounded-[7px] bg-secondary pl-2 pr-7 text-foreground">
            <span className="min-w-0 flex-1 truncate text-sm">{selected.position} · {selected.name}</span>
            <span data-cm-double-ratings="" className="shrink-0 text-xs tabular-nums">{selected.rating} OVR · {Math.round(selected.fitness)} fit</span>
          </span>
        )}
        <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground" />
      </span>
    </label>
  );
}

// Keep drafts local to this player and clock. Leaving the sheet always discards the draft.
export function DoubleSubPlanner({ career, firstOff, others, bench, minute, plus, stops, onConfirm, children }: Props) {
  const [editing, setEditing] = useState(false);
  const [first, setFirst] = useState('');
  const [out, setOut] = useState('');
  const [second, setSecond] = useState('');
  const [lostChoice, setLostChoice] = useState(false);
  const live = career.live;
  const available = !!live && others.length > 0 && bench.length >= 2 && !live.penaltyCalls;
  const complete = !!(first && out && second);
  const lostFirst = !!first && !bench.some(p => p.id === first);
  const lostOut = !!out && !others.some(p => p.id === out);
  const lostSecond = !!second && !bench.some(p => p.id === second);
  // A native select hides a missing option but keeps its ID in React.
  // Clear only the stale choice so a later refresh cannot silently restore it.
  useEffect(() => {
    if (!editing) return;
    if (available && !lostFirst && !lostOut && !lostSecond) {
      if (complete) setLostChoice(false);
      return;
    }
    if (!available || lostFirst) setFirst('');
    if (!available || lostOut) setOut('');
    if (!available || lostSecond) setSecond('');
    setLostChoice(true);
  }, [editing, available, complete, lostFirst, lostOut, lostSecond]);

  const cancel = () => {
    setFirst(''); setOut(''); setSecond(''); setEditing(false); setLostChoice(false);
  };
  if (!live || live.penaltyCalls) return <>{children}</>;
  if (!available) return <>
    {editing && <div className="mt-2 text-sm">
      <p role="alert">You can’t make two changes now. Your lineup stays the same.</p>
      <button type="button" className="min-h-11 px-3 font-semibold" onClick={cancel}>Cancel</button>
    </div>}
    {children}
  </>;
  if (!editing) return <>
    <button type="button" onClick={() => setEditing(true)}
      className="mt-2 w-full min-h-[44px] flex gap-2 items-center justify-center rounded-lg border border-primary/40 text-primary text-sm font-semibold hover:bg-primary/10">
      <ArrowLeftRight className="h-4 w-4" /> Plan double sub
    </button>
    {children}
  </>;

  const secondBench = benchFor(career, out).filter(p => p.id !== first && bench.some(b => b.id === p.id));
  const firstIn = bench.find(p => p.id === first);
  const secondOff = others.find(p => p.id === out);
  const secondIn = secondBench.find(p => p.id === second);
  const ready = firstIn && secondOff && secondIn;
  const cost = stops === null ? 'No stoppage limit.' : isBreakChange(live, minute, plus, career) ? 'Free at the break.'
    : sharesStop(live, minute, plus) ? 'Uses the current stop.' : 'Uses one stop.';
  return (
    <div className="mt-2 space-y-2" data-cm-double-sub="">
      <p className="text-xs font-medium text-primary">Two subs together. {cost}</p>
      {lostChoice && !ready && (
        <p role="alert" className="text-sm text-foreground">A player is no longer available. Pick another to finish the double sub.</p>
      )}
      <Pick label={`On for ${firstOff.name}`} players={bench} value={first} choose={id => {
        setFirst(id);
        if (id === second) setSecond('');
      }} />
      <Pick label="Second player off" players={others} value={out} choose={setOut} />
      <Pick label="Second player on" players={secondBench} value={second} choose={setSecond} />
      <div aria-live="polite" className="text-xs break-words space-y-1">
        {ready && <>
          <p>{firstOff.name} → {firstIn.name}</p>
          <p>{secondOff.name} → {secondIn.name}</p>
        </>}
      </div>
      <div className="flex gap-2 text-sm font-semibold">
        <button type="button" className="min-h-[44px] rounded-lg border border-border px-3" onClick={cancel}>Cancel</button>
        <button type="button" disabled={!ready}
          className="min-h-[44px] flex-1 rounded-lg bg-primary text-primary-foreground disabled:opacity-50"
          onClick={() => onConfirm({
            kind: 'doubleSub', first: { outId: firstOff.id, inId: first }, second: { outId: out, inId: second },
          })}>Confirm both</button>
      </div>
    </div>
  );
}
