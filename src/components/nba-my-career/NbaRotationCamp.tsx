import { useLayoutEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { NbaCampSpot, NbaRotationCampView } from '@/lib/nbaRotationCamp';
import { RotationCampCoverage } from './RotationCampCoverage';

const button = 'min-h-11 rounded-lg border border-border px-3 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50';
const primary = button + ' bg-primary text-primary-foreground';
const spots: Record<NbaCampSpot, [string, number, number]> = {
  top: ['Top of the key', 50, 84], 'left-wing': ['Left wing', 16, 65], 'right-wing': ['Right wing', 84, 65],
  'left-corner': ['Left corner', 10, 15], 'right-corner': ['Right corner', 90, 15],
  'left-block': ['Left block', 31, 34], 'right-block': ['Right block', 69, 34], nail: ['Free throw line', 50, 54], rim: ['Rim', 50, 14],
};
const role = (value: string | null) => value === 'starter' ? 'Starter' : 'Backup';
type CampAction = { kind: 'open' | 'finish' } | { kind: 'choose'; index: number; id: string };

function Rules() {
  return <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
    <p>Read four possessions from your position. Pick a spot on the court, then lock in your move. Each committed read stays in this career.</p>
    <p>Within four rating points of the incumbent, three or four good reads win the starting spot. Two leave it to the usual camp battle. One or fewer put you on the bench. Outside that range, the normal camp decides.</p>
    <p><strong className="text-foreground">Example.</strong> If the help defender leaves the corner to cover a drive, look for the pass to the open shooter. The next possession may call for a cut or a defensive rotation.</p>
  </div>;
}

export function RotationCampReceipt({ view, season }: { view: NbaRotationCampView; season?: boolean }) {
  return <div data-rotation-camp-receipt="" data-rotation-camp-season={season ? '' : undefined} className="space-y-1.5 rounded-xl border border-border bg-card p-3 text-left text-sm">
    <h3 className="font-bold">Rotation camp</h3>
    <p>{view.status === 'simmed' ? 'You left all four reads to the usual camp battle.' :
      `${view.correct} of 4 good reads. ${view.status === 'forfeit' ? 'The remaining reads counted as misses.' : 'All four reads recorded.'}`}</p>
    {view.roleAfter && <p className="font-semibold">{role(view.roleBefore)} before camp · {role(view.roleAfter)} {season ? 'after camp' : 'when the season starts'}</p>}
    <p className="text-xs text-muted-foreground">Your rating {view.rating} · incumbent {view.incumbent}. {view.roleAfter === view.ordinaryRole
      ? 'The usual camp battle gives the same role.' : `Your reads changed the usual ${view.ordinaryRole} decision.`}</p>
    {view.history.length > 0 && <details>
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Review your reads</summary>
      <ol className="space-y-2 pl-5 text-muted-foreground list-decimal">{view.history.map((h, i) =>
        <li key={i}><strong className="text-foreground">{h.title}</strong> · {h.choice}. {h.correct ? 'Good read.' : 'Missed read.'} {h.feedback}</li>)}</ol>
    </details>}
  </div>;
}

export function NbaRotationCamp({ view, position, year, disabled, onAction, onBack, onPlay, onRetry }: {
  view: NbaRotationCampView | null;
  position: string;
  year: number;
  disabled: boolean;
  onAction: (action: CampAction) => void;
  onBack: () => void;
  onPlay: () => void;
  onRetry?: () => void;
}) {
  const [help, setHelp] = useState(false);
  const [selected, setSelected] = useState<{ index: number; id: string } | null>(null);
  const [ending, setEnding] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = view?.status === 'playing', scene = active ? view.scene : null;
  const chosen = view && selected?.index === view.index ? selected.id : null;
  const last = view?.history[view.history.length - 1];
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, [view?.index, view?.status, help]);

  return <Dialog open onOpenChange={open => { if (!open) onBack(); }}>
    <DialogContent data-rotation-camp-dialog="" onOpenAutoFocus={event => { event.preventDefault(); heading.current?.focus({ preventScroll: true }); }}
      onCloseAutoFocus={event => event.preventDefault()}
      className="max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-md gap-2 overflow-y-auto rounded-xl p-3 sm:p-4 motion-reduce:animate-none [&>button:last-child]:hidden">
      <div className="flex items-center justify-between gap-2">
        <button type="button" data-rotation-camp-back="" className={button} onClick={onBack}>Back to career</button>
        {view && <button type="button" data-rotation-camp-help="" className={button+' min-w-11'} aria-label="Rotation camp rules" aria-expanded={help} onClick={() => setHelp(!help)}>?</button>}
      </div>
      <DialogTitle ref={heading} tabIndex={-1} className="text-lg font-bold">{help ? 'Rotation camp rules' : scene ? scene.title : 'Rotation camp'}</DialogTitle>
      <DialogDescription>{year} · {position}{active ? ` · Possession ${view.index + 1} of 4` : ''}</DialogDescription>
      {onRetry && <div className="rounded-lg border border-destructive/50 p-2 text-sm" role="alert">
        Your last move could not be saved. <button type="button" className={button} onClick={onRetry}>Retry save</button>
      </div>}
      {help ? <><Rules /><button type="button" className={button} onClick={() => setHelp(false)}>Return to camp</button></> :
        !view ? <><Rules /><button type="button" data-rotation-camp-start="" className={primary} disabled={disabled} onClick={() => onAction({ kind: 'open' })}>Start rotation camp</button></> :
        scene ? <>
          <p className="text-xs text-muted-foreground">Your rating {view.rating} · incumbent {view.incumbent}. {view.close ? 'The starting spot is in play.' : 'The usual camp battle decides this matchup.'}</p>
          <p className="text-sm"><strong>{scene.side === 'offense' ? 'Offense' : 'Defense'} · {spots[scene.start][0]}.</strong> {scene.cue}</p>
          <div role="group" aria-label="Choose a spot on the court" data-rotation-camp-court={scene.id} data-game-play-area=""
            className="relative h-40 overflow-hidden rounded-xl border-2 border-amber-200/60 bg-amber-950 text-white">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-[8%] -top-[55%] h-[135%] rounded-b-full border-2 border-amber-100/50" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-[33%] top-0 h-[55%] rounded-b-xl border border-amber-100/70" />
            <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-2 w-6 -translate-x-1/2 rounded-b-full border-2 border-orange-400" />
            <RotationCampCoverage read={scene.readId} />
            {scene.choices.map((c, i) => <button key={c.id} type="button" disabled={disabled || ending} data-rotation-camp-choice={c.id}
              className={'absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ' +
                (chosen === c.id ? 'border-white bg-white text-amber-950' : 'border-amber-100 bg-amber-900 text-white')}
              style={{ left: spots[c.spot][1] + '%', top: spots[c.spot][2] + '%' }} aria-pressed={chosen === c.id}
              aria-label={`${String.fromCharCode(65+i)}. ${c.label}. ${spots[c.spot][0]}`} onClick={() => setSelected({ index: view.index, id: c.id })}>{String.fromCharCode(65+i)}</button>)}
          </div>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span>🏀 Ball</span><span>○ Attacker</span><span>✕ Defender</span></p>
          <div className="grid gap-1">{scene.choices.map((c, i) =>
            <button key={c.id} type="button" disabled={disabled || ending} aria-pressed={chosen === c.id} className={button+' text-left '+(chosen===c.id ? 'border-primary bg-primary/10' : '')}
              onClick={() => setSelected({ index: view.index, id: c.id })}><span className="mr-2 font-bold text-primary">{String.fromCharCode(65+i)}</span>{c.label} <span className="text-xs text-muted-foreground">· {spots[c.spot][0]}</span></button>)}</div>
          {last && <p className="text-xs text-muted-foreground">{last.correct ? 'Good last read.' : 'Last read missed.'} {last.feedback}</p>}
          <button type="button" data-rotation-camp-commit="" className={primary} disabled={disabled || !chosen || ending}
            onClick={() => { if (chosen) onAction({ kind: 'choose', index: view.index, id: chosen }); }}>Lock in move</button>
          {ending ? <div className="space-y-2 rounded-lg border border-border p-2 text-sm">
            <p>{view.index ? 'Ending camp records each remaining possession as a miss.' : 'Leave this decision to the normal camp battle. You can still play the season.'}</p>
            <div className="grid grid-cols-2 gap-2"><button type="button" className={button} onClick={() => setEnding(false)}>Keep playing</button>
              <button type="button" data-rotation-camp-finish="" className={button} disabled={disabled} onClick={() => onAction({kind:'finish'})}>Finish camp</button></div>
          </div> : <button type="button" data-rotation-camp-sim="" className={button} disabled={disabled} onClick={() => setEnding(true)}>{view.index ? 'End camp early' : 'Use the normal camp battle'}</button>}
        </> : <><RotationCampReceipt view={view} /><button type="button" data-rotation-camp-play="" className={primary} disabled={disabled} onClick={onPlay}>Play the {year} season</button></>}
    </DialogContent>
  </Dialog>;
}
