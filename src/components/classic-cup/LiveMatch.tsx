import { useState } from 'react';
import { ArrowRight, Shield, Target, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { clock, type Campaign, type Sheet, type gameReport } from '@/lib/classicCup/game';
import { archiveScore } from '@/lib/classicCup/years';
import { roles, skills, traits } from '@/lib/classicCup/scenarios';
import { Roles, small, subtitle, surface } from './MatchDay';

type Report = ReturnType<typeof gameReport>;
const home = [[18,78],[64,24],[57,58],[57,98],[64,132],[113,75],[136,40],[136,116],[187,27],[214,78],[187,129]];
const away = [[302,78],[252,22],[239,53],[239,103],[252,134],[195,49],[181,87],[195,110],[161,19],[104,60],[102,105]];

function Pitch({ r }: { r: Report }) {
  const [x,y] = r.next.lane;
  return <svg viewBox="0 0 320 156" className="w-full rounded-lg bg-emerald-900" role="img"
    aria-label="Illustrative pitch. Your side in white attacks to the right. The ball is marked in gold.">
    {Array.from({length: 6}, (_, i) => <rect key={i} x={i * 52 + 4} y={4} width="26" height="148" fill="#10b981" opacity=".11" />)}
    <g fill="none" stroke="white" opacity=".55">
      <path d="M4 4H316V152H4Z M160 4V152 M4 36H50V120H4 M316 36H270V120H316 M4 59H20V97H4 M316 59H300V97H316 M50 61Q69 78 50 95 M270 61Q251 78 270 95"/>
      <circle cx="160" cy="78" r="23"/>
    </g>
    {[home,away].map((team,i) => <g key={i} fill={i ? '#fb7185' : 'white'} stroke="#052e25" strokeWidth="1.4">
      {team.map(([cx,cy], j) => <circle key={j} cx={cx} cy={cy} r="4.5" />)}
    </g>)}
    <g transform={'translate(' + x * 3.2 + ' ' + y * 1.56 + ')'}>
      <circle r="13" fill="#fde047" opacity=".3" />
      <circle r="6" fill="#fde047" stroke="#451a03" strokeWidth="2" />
    </g>
  </svg>;
}

function Scoreboard({ r }: { r: Report }) {
  const minute = r.complete ? 'Full time' : r.interval ? 'Half time' : clock[r.log.length] + '′';
  return <div className="overflow-hidden rounded-2xl bg-slate-950 p-4 text-center text-white">
    <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">{r.match.stage} · {minute}</p>
    <div className="my-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 font-display text-base font-bold sm:text-xl">
      <span className="min-w-0 break-words">{r.match.side}</span>
      <span className="rounded-lg bg-white/10 px-3 py-1 text-3xl tabular-nums">{r.ours} – {r.theirs}</span>
      <span className="min-w-0 break-words">{r.match.opponent}</span>
    </div>
    {r.decider && <p className="mb-2 text-sm text-amber-300">{r.decider.join('–')} on simulated penalties</p>}
    {!r.complete && !r.interval && <><Pitch r={r} /><p className="my-2 text-xs text-slate-300">You attack right in white · Ball in gold</p></>}
    <div className="flex gap-1" aria-label={r.reads + ' correct reads in ' + r.log.length + ' decisions'}>
      {clock.map((t,i) => <div key={t} className={'h-1 grow rounded ' + (!r.log[i] ? 'bg-white/20' : r.log[i].matched ? 'bg-emerald-300' : 'bg-amber-400')} />)}
    </div>
    <div className="mt-3 flex flex-wrap justify-around gap-2 text-xs font-semibold">
      <span>Energy {r.energy}%</span><span>Reads {r.reads}/{r.log.length}</span>
      <span>Momentum {r.momentum > 0 && '+'}{r.momentum}</span>
    </div>
  </div>;
}

function Log({ r }: { r: Report }) {
  return <ol className="divide-y">
    {r.log.slice().reverse().map(play => <li key={play.minute} className="flex gap-3 py-3 text-sm">
      <b className="text-primary">{play.minute}′</b>
      <div className="grow"><b>{play.title}</b><p className={small}>{play.detail}</p></div>
      <span className="shrink-0 font-bold">{play.ours}–{play.theirs}</span>
    </li>)}
  </ol>;
}

export function Scorecard({ c, r }: { c: Campaign; r: Report }) {
  return <section className={surface}>
    <Scoreboard r={r} />
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-display text-xl font-bold">{['Loss', 'Draw', 'Win'][r.result]} · {r.grade.toFixed(1)}/10</h2>
      <p className={small}>Historical score {archiveScore(r.match)}</p>
    </div>
    <p className={small}>{c.job === 'athlete' ? r.goals + ' goals · ' + r.assists + ' assists · ' : ''}
      {r.stops} stops · {r.result} pts earned · {r.target} historical pts</p>
    <Log r={r} />
  </section>;
}

export function LiveMatch({ c, r, play }: { c: Campaign; r: Report; play: (sheet: Sheet) => void }) {
  const sheet = c.games[c.games.length - 1];
  const [adjustment, change] = useState(sheet.role);
  const latest = r.log[r.log.length - 1];
  const role = sheet.adjustment ?? sheet.role;
  return <div className="grid items-start gap-3 lg:grid-cols-2">
    <div className="space-y-3">
      <Scoreboard r={r} />
      {latest && <p role="status" className="rounded-xl border bg-secondary/50 p-3 text-sm"><b>{latest.minute}′ </b>{latest.detail}</p>}
    </div>
    <section className={surface + ' space-y-3'}>
      {r.interval ? <>
        <h2 className="font-display text-2xl font-bold">Halftime talk</h2>
        <p className={small}>You’ve recovered up to 22 energy. {r.ours > r.theirs ? 'Protect the lead or chase a cushion?' :
          r.ours < r.theirs ? 'Push forward or build a way back through midfield?' : 'It’s level. Where will you look for an edge?'}</p>
        <Roles c={c} selected={adjustment} change={change} />
        <Button className="min-h-11 w-full" onClick={() => play({ ...sheet, adjustment })}>Start second half <ArrowRight /></Button>
      </> : <>
        <p className={subtitle}>{roles[c.job][role]} · Decision {r.log.length + 1} of {clock.length}</p>
        <h2 className="text-lg font-bold leading-snug">{r.next.prompt}</h2>
        {r.options.map(o => <button key={o.call} type="button" className="block w-full rounded-xl border p-3 text-left transition-colors hover:border-primary hover:bg-primary/5"
          onClick={() => play({ ...sheet, calls: [...sheet.calls, o.call] })}>
          <span className="block text-xs font-semibold text-primary">{skills[c.job][o.call]} {r.levels[o.call].rating}
            {r.levels[o.call].trait && ' · ' + traits[c.job][o.call]}{o.call === role && ' · Role bonus'}</span>
          <strong className="my-1 block text-sm">{o.title}</strong>
          <span className="flex flex-wrap items-center gap-1.5 text-xs">
            <Target size={14} />Score {o.attack}% <Shield size={14} />Concede {o.concede}% <Zap size={14} />−{o.drain} energy
          </span>
        </button>)}
        <p className={small}>Both sides can score in each spell. Read the situation well to gain momentum. Below 52 energy, fatigue slows you down.</p>
      </>}
      {latest && <details><summary className="cursor-pointer py-2 text-sm font-bold">Match log</summary><Log r={r} /></details>}
    </section>
  </div>;
}
