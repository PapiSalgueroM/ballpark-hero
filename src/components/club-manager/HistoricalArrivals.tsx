import { useLayoutEffect, useRef, useState } from 'react';
import {
  benYedderStatus, callUpBenYedder10, historicalClass, moneyIn, setHistoricalIntake, signHistoricalGraduate, supportsHistoricalIntake,
  worldSeasonLabel, worldYear, type CareerState,
} from '@/lib/clubManager';
import { HISTORICAL_INTAKES } from '@/data/historicalIntakes';

type Props = {
  career: CareerState;
  onCommit: (make: (current: CareerState) => CareerState | null) => boolean;
  onSearch: (name: string) => void;
  jump?: number;
  served?: { current: number };
};

export function HistoricalArrivals(props: Props) {
  const status = benYedderStatus(props.career);
  return <>
    {status && <div className="rounded-lg border border-border p-3 text-sm" data-cm-toulouse-reserve={status}>
      <p className="font-semibold">Wissam Ben Yedder · ST</p>
      <p className="mt-1 text-muted-foreground">{status === 'selected'
        ? 'You can pick him now. He can move clubs from 15 October.'
        : status === 'waiting' ? 'Call him up from 21 August or leave him with the reserves until 15 October.'
        : 'Need another striker? Bring him in now or he’ll join on 15 October.'}</p>
      {status === 'available' && <button type="button" className="mt-2 min-h-11 rounded-md bg-primary px-3 font-semibold text-primary-foreground"
        onClick={() => props.onCommit(current => current === props.career ? callUpBenYedder10(current) : null)}>
        Call up Ben Yedder
      </button>}
    </div>}
    <IntakeDesk {...props} />
  </>;
}

function IntakeDesk({ career, onCommit, onSearch, jump, served }: Props) {
  const [prompt, setPrompt] = useState<{ source: CareerState; name?: string }>();
  const [failed, setFailed] = useState(false);
  const desk = useRef<HTMLDetailsElement>(null);
  useLayoutEffect(() => {
    if (!jump || !served || jump <= served.current || !desk.current) return;
    served.current = jump;
    desk.current.open = true;
    const label = desk.current.querySelector('summary');
    label?.focus({ preventScroll: true });
    label?.scrollIntoView?.({ block: 'center' });
  }, [jump, served]);
  if (!supportsHistoricalIntake(career) || worldYear(career) > HISTORICAL_INTAKES.at(-1)![0]) return null;
  const active = !!career.historicalIntake?.active;
  const entries = historicalClass(career);
  const eligible = entries.filter(row => row.owned && !row.joined);
  const pending = prompt?.source === career ? prompt : undefined;
  const target = pending?.name && eligible.find(row => row.name === pending.name);
  const money = moneyIn(career);
  function confirm() {
    if (!pending) return;
    const saved = onCommit(current => {
      if (current !== pending.source) return null;
      return pending.name ? signHistoricalGraduate(current, pending.name) : setHistoricalIntake(current, !active);
    });
    setFailed(!saved);
    if (saved) setPrompt(undefined);
  }
  function review(name?: string) {
    setFailed(false);
    setPrompt({ source: career, name });
  }
  const button = 'min-h-11 rounded-lg border border-border px-3 font-bold hover:border-primary';
  const confirmation = (<div className="w-full space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3">
          <p role="status">{target ? `Sign ${target.name} for three years at ${money(target.wage / 1000)} per week? There is no transfer fee.`
            : active ? 'Pause new arrivals? Players who already signed stay in this world.'
            : 'Add this season’s class and future arrivals to this save? Previous seasons stay as played. Pausing later keeps all signed players.'}</p>
          <div className="flex gap-2">
            <button type="button" className="min-h-11 flex-1 rounded-lg bg-primary px-3 font-bold text-primary-foreground"
              onClick={confirm}>{target ? 'Sign player' : active ? 'Pause arrivals' : 'Enable arrivals'}</button>
            <button type="button" className={button} onClick={() => { setPrompt(undefined); setFailed(false); }}>Cancel</button>
          </div>
          {failed && <p role="alert" className="text-destructive">Could not save the change. Check the current club slot and try again.</p>}
        </div>);
  return (
    <details ref={desk} data-historical-arrivals className="rounded-xl border border-border bg-card px-3 text-xs leading-relaxed">
      <summary className="cursor-pointer py-3.5 text-sm font-bold">
        Historical arrivals · {active ? worldSeasonLabel(career) : 'Off'}
        {active && !!eligible.length && <span className="text-primary"> · {eligible.length} to review</span>}
      </summary>
      <div className="space-y-3 pb-3">
        <p className="text-muted-foreground">
          Selected academy players arrive in their recorded senior season through 2023–24.
          Other clubs promote their players automatically. Choose who signs for your squad before the season ends.
          Ratings, development and wages are simulated.
        </p>
        {!entries.length && <p>No new arrivals in this archive for {worldSeasonLabel(career)}.</p>}
        {entries.length > 0 && <ul className="divide-y divide-border">
          {[...entries].sort((a, b) => Number(b.owned) - Number(a.owned)).map(row => (
            <li key={row.name} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="break-words text-sm font-bold">{row.name}</p>
                <p className="text-muted-foreground">{row.club} · {row.player.position} · Age {row.player.age} at arrival</p>
                {row.joined ? <p role="status" className="font-semibold text-primary">
                  {row.owner === career.clubName ? 'Owned by your club' : row.owner ? `Signed · ${row.owner}` : 'Left the club'}
                </p> : active && row.owned && <>
                  <p>{row.player.rating} OVR · {money(row.wage / 1000)} per week · 3 years</p>
                  {row.reason && <p className="text-amber-400">{row.reason}</p>}
                </>}
              </div>
              {row.joined && row.owner && row.owner !== career.clubName && <button type="button"
                aria-label={`Find ${row.name} in Transfers`} className={button} onClick={() => onSearch(row.name)}>Transfers</button>}
              {target && target.name === row.name ? confirmation : active && row.owned && !row.joined && <button type="button" className={button}
                aria-label={`Review ${row.name} contract`} disabled={!!row.reason} onClick={() => review(row.name)}>Review contract</button>}
            </li>
          ))}
        </ul>}
        {!target && (pending ? confirmation : <button type="button" className={button} onClick={() => review()}>
          {active ? 'Manage arrivals' : 'Set up historical arrivals'}
        </button>)}
      </div>
    </details>
  );
}
