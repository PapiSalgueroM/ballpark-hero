import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronDown, Users } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { money } from '@/lib/clubManager';
import { clubEditions, openingSnapshot, type OpeningSnapshot } from '@/lib/clubManagerClubEditions';
import { ensureEraRosters, latestSquads } from '@/lib/clubManagerEras';

type Edition = ReturnType<typeof clubEditions>[number];

function Snapshot({ data, rows }: { data: OpeningSnapshot; rows: number }) {
  const { players, partial, label, rule } = data;
  const shown = Math.min(rows, players.length);
  return (
    <section aria-label={label} style={{ gridRow: 'span ' + (6 + rows) }}
      className="grid grid-rows-subgrid min-w-0 rounded-xl border border-border bg-card p-2 sm:p-4">
      <h3 className="text-lg font-bold tabular-nums text-primary">{label}</h3>
      <div className="text-xs font-semibold">{data.league}</div>
      <div className="row-span-4 mt-2 grid grid-rows-subgrid gap-y-1 text-xs leading-5">
        <p>{players.length} {players.length === 1 ? 'player' : 'players'} on file{partial && <span className="block text-gold">Limited records</span>}</p>
        <p>Avg age {data.age.toFixed(1)}</p>
        <p>{rule.subs} league subs{rule.partial && ' (estimate)'}</p>
        <p>Champions League <b>{data.europeanPlace === null ? 'Unknown' : data.europeanPlace ? 'Yes' : 'No'}</b></p>
      </div>
      <ol className="mt-2 grid grid-rows-subgrid divide-y divide-border border-t border-border" style={{ gridRow: 'span ' + shown }}>
        {players.slice(0, rows).map((p, i) => (
          <li key={i} className="py-2">
            <div className="text-xs font-semibold [overflow-wrap:anywhere]">{p.name}</div>
            <div className="mt-1 flex flex-wrap justify-between gap-1 text-[11px] text-muted-foreground">
              <span>{p.position} · {p.age}</span>
              <b className="text-foreground">{p.rating} OVR</b>
            </div>
            {p.details && (
              <div className="mt-1 text-[11px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
                <p>{p.details.estimated ? 'Estimated value' : 'Value'} {money(p.details.value)}</p>
                {p.details.note && <p className="mt-1">{p.details.note}</p>}
                {p.details.parent && <p className="mt-1 text-primary">On loan from {p.details.parent}</p>}
              </div>
            )}
          </li>
        ))}
      </ol>
      {shown < rows && (
        <div style={{ gridRow: 'span ' + (rows - shown) }} className="border-t border-border">
          <p className="sticky top-0 py-3 text-xs leading-relaxed text-muted-foreground">
            That’s all we have for <strong className="block text-foreground">{label}</strong>
            {shown} {shown === 1 ? 'player' : 'players'} on file
          </p>
        </div>
      )}
    </section>
  );
}

function Compare({ club, current, others, edited, onUse }: {
  club: string; current: Edition; others: Edition[]; edited: (id: string) => boolean;
  onUse: (edition: Edition) => void;
}) {
  const [id, select] = useState(others[0].id);
  const [retry, setRetry] = useState(0);
  const [result, show] = useState<{ id: string; data: OpeningSnapshot | null } | null>(null);
  const [expanded, expand] = useState(false);
  const base = useMemo(() => openingSnapshot(current, latestSquads(current.id)), [current]);
  const target = others.find(e => e.id === id)!;
  const other = result?.id === id ? result : null;
  const secondDivision = [current, target].some(e => e.leagueId === 'zweite' + e.startYear);
  // Share the row heights across editions, even with a long name on only one side.
  const rows = expanded ? Math.max(base?.players.length ?? 0, other?.data?.players.length ?? 0) : 3;

  useEffect(() => {
    let active = true;
    ensureEraRosters(target.id).then(() => {
      if (active) show({ id: target.id, data: openingSnapshot(target, latestSquads(target.id)) });
    }).catch(() => { if (active) show({ id: target.id, data: null }); });
    return () => { active = false; };
  }, [target, retry]);

  return (
    <>
      <header className="pr-9">
        <DialogTitle className="text-xl">{club}</DialogTitle>
        <DialogDescription className="mt-1 text-xs">
          {secondDivision ? 'Some 2. Bundesliga positions are estimates. Ratings can vary by save.'
            : 'Compare opening squads. Only seasons with a roster on file are listed.'}
        </DialogDescription>
      </header>
      <div className="grid min-h-0 gap-3 overflow-y-auto overscroll-contain">
        <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          {current.label} vs
          <select aria-label="Compare with season" value={id} onChange={e => {
            const choice = others.find(o => o.id === e.target.value);
            if (choice) { select(choice.id); expand(false); }
          }}
            className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground">
            {others.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
        {!other ? <p role="status">Loading {target.label}...</p> : !other.data || !base ? (
          <div role="alert" className="text-sm">
            Couldn’t load both squads.
            <button type="button" className="ml-2 min-h-10 text-primary underline"
              onClick={() => { show(null); setRetry(r => r + 1); }}>Try again</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-2">
              <Snapshot data={base} rows={rows} />
              <Snapshot data={other.data} rows={rows} />
            </div>
            <button type="button" aria-expanded={expanded} onClick={() => expand(v => !v)}
              className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border text-sm font-semibold">
              {expanded ? 'Show top three' : 'See both squads'} <ChevronDown aria-hidden className={expanded ? 'size-4 rotate-180' : 'size-4'} />
            </button>
            {edited(current.id) || edited(target.id)
              ? <p className="text-xs">Pick the season from the start screen to keep your league edits.</p>
              : <button type="button" onClick={() => onUse(target)}
                  className="min-h-11 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground">
                  Select {target.label} instead
                </button>}
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ages are from January. OVR is the game rating. These lists leave out generated players and league edits.
            </p>
          </>
        )}
      </div>
    </>
  );
}

export function ClubEraComparison({ club, eraId, edited, onSelect }: {
  club: string; eraId: string; edited: (id: string) => boolean; onSelect: (edition: Edition) => void;
}) {
  const [open, setOpen] = useState(false);
  const options = useMemo(() => clubEditions(club, true), [club]);
  const current = options.find(e => e.id === eraId);
  const others = options.filter(e => e.id !== eraId);
  if (!current) return null;
  // Some clubs appear in just one season. Keep their loan and value
  // details available before the manager accepts the job.
  if (!others.length) {
    const data = openingSnapshot(current, latestSquads(current.id));
    if (!data) return null;
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-primary underline underline-offset-4">
          <Users aria-hidden className="size-3 shrink-0" /> View squad
        </DialogTrigger>
        <DialogContent className="max-h-[85dvh] w-[94vw] max-w-sm grid-rows-[auto_minmax(0,1fr)] gap-3 overflow-hidden rounded-xl p-3 sm:p-5">
          <header className="pr-9">
            <DialogTitle className="text-xl">{club}</DialogTitle>
            <DialogDescription className="mt-1 text-xs">
              Opening squad before league edits or generated players. Ages are from January.
            </DialogDescription>
          </header>
          <div className="grid min-h-0 grid-cols-1 overflow-y-auto overscroll-contain">
            <Snapshot data={data} rows={data.players.length} />
          </div>
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-primary underline underline-offset-4">
        <ArrowLeftRight aria-hidden className="size-3 shrink-0" /> Compare eras
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] w-[94vw] max-w-xl grid-rows-[auto_minmax(0,1fr)] gap-3 overflow-hidden rounded-xl p-3 sm:p-5">
        <Compare club={club} current={current} others={others} edited={edited}
          onUse={edition => { setOpen(false); onSelect(edition); }} />
      </DialogContent>
    </Dialog>
  );
}
