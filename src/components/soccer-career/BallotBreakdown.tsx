import { useState } from 'react';
import ReportQuestion from '@/components/game/ReportQuestion';
import { REPORT_KINDS_SITEWIDE } from '@/components/game/reportKinds';
import { ballotComparison, scoringGap } from '@/lib/soccerBallotComparison';
import { calcBdorPoints } from '@/lib/soccerBallonVote';
import type { BallonDorResult } from '@/lib/soccerCareerEngine';

function ExtraStat({ label, value, max, change }: { label: string; value: number; max: number; change: (n: number) => void }) {
  return <label className="flex items-center gap-3">
    <span className="w-24 shrink-0 font-semibold tabular-nums">{label} +{value}</span>
    <input className="h-11 min-w-0 flex-1 accent-primary" type="range" min="0" max={max} step="1" value={value}
      aria-label={label} onChange={e => change(e.target.valueAsNumber)} />
  </label>;
}

export function BallotBreakdown({ night, against }: { night: BallonDorResult; against: number }) {
  const [goals, setGoals] = useState(0);
  const [assists, setAssists] = useState(0);
  const ballot = ballotComparison(night, against);
  if (!ballot) return null;
  const { you, rival } = ballot;
  const needed = scoringGap(you, rival.points);
  const total = calcBdorPoints(you.goals + goals, you.assists + assists, you.trophies, you.rolePoints);
  const gap = total - rival.points;
  const button = 'min-h-11 rounded-lg border border-border bg-background px-3 py-2 font-semibold hover:bg-secondary';
  return <div className="space-y-3">
    <details className="rounded-xl border border-border bg-background/50 px-3">
      <summary className="cursor-pointer py-3 font-semibold leading-5">What would it take to beat #{against}?</summary>
      <div className="space-y-2 pb-3">
        <p className="text-muted-foreground leading-relaxed">Try extra club goals and assists. This comparison keeps the position score and trophies fixed, excludes voting bonuses and leaves your career unchanged.</p>
        <div role="status" aria-atomic="true" className="rounded-lg bg-muted/50 p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-1 font-semibold">
            <span>Projected points</span>
            <span className="text-base tabular-nums">{total} vs {rival.points}</span>
          </div>
          <p className="mt-1">{gap === 0 ? 'Tied. The listed rival keeps the higher place.'
            : gap > 0 ? 'Ahead by ' + gap : 'Behind by ' + -gap}</p>
          {you.goals + goals + (you.assists + assists) / 2 < you.rolePoints &&
            <p className="mt-1 text-muted-foreground">Your position score still beats your attacking score. Only the higher one counts.</p>}
        </div>
        <ExtraStat label="Extra goals" value={goals} max={Math.max(20, needed.goals)} change={setGoals} />
        <ExtraStat label="Extra assists" value={assists} max={Math.max(20, needed.assists)} change={setAssists} />
        <div className="flex flex-wrap gap-2">
          {needed.goals > 0 && <>
            <button type="button" className={button} onClick={() => { setGoals(needed.goals); setAssists(0); }}>
              Try +{needed.goals} {needed.goals === 1 ? 'goal' : 'goals'}
            </button>
            <button type="button" className={button} onClick={() => { setGoals(0); setAssists(needed.assists); }}>
              Try +{needed.assists} {needed.assists === 1 ? 'assist' : 'assists'}
            </button>
          </>}
          <button type="button" className={button} onClick={() => { setGoals(0); setAssists(0); }}>Reset projection</button>
        </div>
      </div>
    </details>
    <div className="space-y-2 border-t border-border pt-3 [&>button]:min-h-11">
      <p className="leading-relaxed text-muted-foreground">Question this result? With game details on, your report includes both recorded scores, stats and honours. Names and projections stay private.</p>
      <ReportQuestion gameType="soccer-career" kinds={REPORT_KINDS_SITEWIDE} gameContext={{ ballot }} />
    </div>
  </div>;
}
