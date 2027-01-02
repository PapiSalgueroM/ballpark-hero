import { useMemo, useState, useSyncExternalStore } from 'react';
import { Trophy } from 'lucide-react';
import { FlagImg } from '@/components/FlagImg';
import ShareButtons from '@/components/game/ShareButtons';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { SOCCER_CONQUEST_GAME } from '@/data/soccerConquest';
import { safeLocalStorage } from '@/lib/safeStorage';
import { fifaRankOf, NATION_CONFED } from '@/lib/soccerInternational';
import {
  CUP_KEY, CUP_NATIONS, CUP_PLANS, CUP_ROUNDS, MAX_ENERGY, cupBoard, cupMap,
  playCupRound, readCup, startCup, type CupRun,
} from '@/lib/soccerConquestCup';
import ConquestRegionMap from './ConquestRegionMap';

const changed = 'soccer-conquest-cup-changed';
const read = () => safeLocalStorage.getItem(CUP_KEY);
function subscribe(update: () => void) {
  const storage = (e: StorageEvent) => { if (e.key === CUP_KEY || !e.key) update(); };
  window.addEventListener('storage', storage);
  window.addEventListener(changed, update);
  return () => { window.removeEventListener('storage', storage); window.removeEventListener(changed, update); };
}
const button = 'min-h-11 rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-muted';
const primary = 'min-h-11 rounded-lg bg-primary px-3 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50';
const finish = ['Round of 16', 'Quarter-finalist', 'Semi-finalist', 'Runner-up', 'Champion'];

export function SoccerConquestCup() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const run = useMemo(() => readCup(raw), [raw]);
  const board = useMemo(() => run && cupBoard(run), [run]);
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [nation, setNation] = useState('');
  const write = (next: CupRun | null) => {
    // A stale click must never replace a round another tab has already played.
    if (next && read() === raw) safeLocalStorage.setItem(CUP_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(changed));
    setChoosing(false);
  };
  const name = (id: string) => run!.field.find(t => t.id === id)!.name;
  const trophies = Object.keys(run?.best ?? {}).filter(n => run!.best[n] === 4);
  const mine = board?.rounds.flat().filter(g => g.home === run?.team || g.away === run?.team) ?? [];
  const last = mine[mine.length - 1];

  return <Dialog open={open} onOpenChange={next => { setOpen(next); setChoosing(false); }}>
    <DialogTrigger asChild>
      <button className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/5 p-3 text-left hover:bg-primary/10">
        <Trophy className="h-5 w-5 text-primary" aria-hidden />
        <span>
          <span className="block text-sm font-bold">{board?.champion ? 'Review' : run ? 'Resume' : 'Play'} International Cup</span>
          <span className="block text-xs text-muted-foreground">
            {run ? name(run.team) + ' · ' + (board?.champion ? finish[board.wins] : CUP_ROUNDS[run.plans.length]) : 'Manage your country in a 16-team knockout'}
          </span>
        </span>
      </button>
    </DialogTrigger>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-1rem)] grid-cols-1 max-w-lg overflow-y-auto rounded-xl p-4 sm:p-6">
      <DialogHeader>
        <DialogTitle>International Cup</DialogTitle>
        <DialogDescription>Win four matches to take all 16 territories. This simulated cup saves on this device, separately from your club and daily score.</DialogDescription>
      </DialogHeader>
      {!run || !board || choosing ? <>
        {!run && raw && <p role="alert" className="text-sm">The cup save could not be read. Starting a new cup will replace it.</p>}
        <label className="grid gap-2 text-sm font-semibold">Choose your country
          <select className="w-full min-w-0 rounded-lg border border-border bg-background p-3 text-base" value={nation}
            onChange={e => setNation(e.target.value)}>
            <option value="">Select a national team</option>
            {CUP_NATIONS.map(n => <option key={n} value={n}>{n} · #{fifaRankOf(n)}</option>)}
          </select>
        </label>
        <p className="text-xs text-muted-foreground">Men's national teams from the October 2026 ranking snapshot. Higher-ranked opponents are usually harder to beat.</p>
        {nation && <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <FlagImg name={nation} showLabel /> · {NATION_CONFED[nation]} · Rank {fifaRankOf(nation)}
        </p>}
        <button className={primary} disabled={!nation} onClick={() => {
          const seed = Math.floor(Math.random() * 0x100000000);
          write(startCup(nation, seed === run?.seed ? (seed + 1) >>> 0 : seed, run?.best));
        }}>{nation ? 'Manage ' + nation : 'Choose a team to start'}</button>
        {run && <button className={button} onClick={() => setChoosing(false)}>Back to results</button>}
      </> : <>
        <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm" aria-live="polite">
          <div className="flex items-center justify-between gap-2 font-bold">
            <FlagImg name={name(run.team)} size={24} showLabel />
            <span>{board.champion ? finish[board.wins] : CUP_ROUNDS[run.plans.length]}</span>
          </div>
          {last && <p className="mt-2">
            {last.winner === run.team ? 'Won' : 'Lost'} {last.home === run.team ? last.homeScore : last.awayScore} to {last.home === run.team ? last.awayScore : last.homeScore}
            {last.overtime ? ' on penalties' : ''} against {name(last.home === run.team ? last.away : last.home)}.
            {' '}{CUP_PLANS.find(p => p.id === run.plans[run.plans.length - 1])!.label} left {board.energy} energy.
          </p>}
          {board.champion ? <>
            <p className="mt-2 font-bold">🏆 {name(board.champion)} conquered all 16 territories.</p>
            <p>{board.wins} {board.wins === 1 ? 'win' : 'wins'} · Peak empire {board.peak}/16 · Best with {name(run.team)} {finish[run.best[name(run.team)] ?? board.wins]}</p>
          </> : <p className="mt-2">{board.held.length} {board.held.length === 1 ? 'territory' : 'territories'} held · {board.energy}/{MAX_ENERGY} energy</p>}
        </div>

        {board.opponent && <MatchPlan key={run.seed + '-' + run.plans.length}
          opponent={name(board.opponent)} rank={board.opponent.slice(1)} options={board.options}
          onPlay={plan => write(playCupRound(run, plan))} />}

        {board.champion && <>
          <ShareButtons gameName="Soccer Conquest International Cup" gamePath={SOCCER_CONQUEST_GAME.path}
            score={name(run.team) + ' · ' + finish[board.wins] + ' · ' + board.peak + '/16 peak territories'} />
          <button className={primary} onClick={() => write({ ...run, plans: [] })}>Replay this draw</button>
          <button className={button} onClick={() => { setNation(name(run.team)); setChoosing(true); }}>New draw or country</button>
        </>}

        <section className="min-w-0 space-y-2">
          <h3 className="text-sm font-bold">Territories in draw order</h3>
          <p className="text-xs text-muted-foreground">Tap any territory for its owner. R marks a team's starting rank. Each winner takes every tile their opponent held.</p>
          <ConquestRegionMap key={run.seed} sport={cupMap(run.field)} owners={board.owners} highlightTeam={run.team} showLegend={false} />
        </section>

        <section aria-label="Cup bracket" className="space-y-2 text-sm">
          {board.fixtures.length > 0 && <details>
            <summary className="cursor-pointer py-2 font-bold">{CUP_ROUNDS[run.plans.length]} fixtures</summary>
            {board.fixtures.map(g => <p key={g.home}>{name(g.home)} vs {name(g.away)}</p>)}
          </details>}
          {board.rounds.map((games, i) => <details key={i} open={i === board.rounds.length - 1}>
            <summary className="cursor-pointer py-2 font-bold">{CUP_ROUNDS[i]} results</summary>
            <ul className="divide-y divide-border">
              {games.map(g => <li key={g.home} className="py-2">
                <div>{name(g.home)} {g.homeScore} : {g.awayScore} {name(g.away)}</div>
                <p className="text-xs text-muted-foreground">{name(g.winner)} won{g.overtime ? ' on penalties' : ''} and took {g.flipped.map(name).join(', ')}.</p>
              </li>)}
            </ul>
          </details>)}
        </section>
      </>}
      <p className="text-xs text-muted-foreground">🏆 Cup collection · {trophies.length}/{CUP_NATIONS.length} countries
        {trophies.length > 0 ? ' · ' + trophies.join(', ') : '. Earn a trophy for each country you lead to the title.'}</p>
      <button className={button} onClick={() => setOpen(false)}>Back to Soccer Conquest</button>
    </DialogContent>
  </Dialog>;
}

function MatchPlan({ opponent, rank, options, onPlay }: {
  opponent: string;
  rank: string;
  options: NonNullable<ReturnType<typeof cupBoard>>['options'];
  onPlay: (plan: CupRun['plans'][number]) => void;
}) {
  const [plan, setPlan] = useState<CupRun['plans'][number] | null>(null);
  return <fieldset className="grid min-w-0 gap-2">
    <legend className="mb-2 text-sm font-bold">Next up · <FlagImg name={opponent} showLabel /> · Rank {rank}</legend>
    <p className="text-xs text-muted-foreground">Spend energy for better odds or rotate to recover one, up to three. Defeat ends your run. Level scores go to penalties.</p>
    {options.map(p => <button key={p.id} disabled={p.after < 0} aria-pressed={plan === p.id}
      className={button + ' flex flex-wrap items-center justify-between gap-1 aria-pressed:border-primary aria-pressed:bg-primary/10 disabled:opacity-60'}
      onClick={() => setPlan(p.id)}>
      <span>{p.label}</span>
      <span className="text-xs">{p.after < 0 ? 'Needs ' + (-p.energy) + ' energy' :
        Math.round(p.chance * 100) + '% win · ' + p.after + ' energy left'}</span>
    </button>)}
    <button className={primary} disabled={!plan} onClick={() => { if (plan) onPlay(plan); }}>Play match</button>
  </fieldset>;
}
