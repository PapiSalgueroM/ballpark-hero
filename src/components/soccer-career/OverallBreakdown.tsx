import { useState } from 'react';
import { attrTreeFor } from '@/lib/soccerCareerAttributes';
import { keeperWeights } from '@/lib/soccerCareerOverall';
import { readOvr, readSeasonRatingPath } from '@/lib/careerSeasonRatings';
import {
  applyTrainingResult, calcOverall, previewQueuedSkills, trainingAvailable, trainingStatFor,
  type CareerState, type TrainingDrill,
} from '@/lib/soccerCareerEngine';

const drills: TrainingDrill[] = ['shooting', 'dribbling', 'pace', 'passing'];
const signed = (n: number) => n > 0 ? `+${n}` : String(n);

/** Model only the drill award and queue, with no development or random draws. */
export function OverallBreakdown({ career, onTrain }: {
  career: CareerState;
  onTrain: (origin: HTMLButtonElement) => void;
}) {
  const [drill, setDrill] = useState<TrainingDrill>('shooting');
  const [score, setScore] = useState(80);
  const { position, overall } = career;
  const skills = calcOverall(career, position);
  const last = career.seasons.at(-1);
  const path = readSeasonRatingPath(last?.ratingPath);
  const rehab = last?.rehabOverall;
  const available = trainingAvailable(career);
  const bank = previewQueuedSkills(career);
  const result = available ? previewQueuedSkills(applyTrainingResult(career, drill, score)) : bank;
  const base = calcOverall(bank, position);
  const projection = calcOverall(result, position);
  const { stat, label } = trainingStatFor(position, drill);
  return (
    <section aria-label="Overall breakdown" className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4 text-sm tabular-nums">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold">How your OVR works</h2>
        <strong className="text-primary">{position} · {skills} from skills</strong>
      </div>
      {skills !== overall && (
        <p className="rounded-xl bg-amber-500/10 p-3 text-sm">
          This save shows {overall}. The current formula gives {skills} from your skills.
          Opening this panel leaves both unchanged. A skill change or season update can recalculate your OVR.
        </p>
      )}
      <p className="text-xs text-muted-foreground">{position === 'GK'
        ? 'Each skill counts by the percentage shown. Reflexes carry the most weight.'
        : 'All six skills count equally. Reflexes only count for keepers.'} The total rounds to the nearest point.</p>
      <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
        {attrTreeFor(position).map(({ key, label: name }) => (
          <div key={key}>
            <div className="flex justify-between gap-1 text-xs">
              <span>{name}{position === 'GK' && <span className="text-muted-foreground"> · {keeperWeights[key]}%</span>}</span>
              <strong>{career[key]}{bank[key] !== career[key] && <span className="text-primary"> ({signed(bank[key] - career[key])} queued)</span>}</strong>
            </div>
            <div className="mt-1 h-1 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${career[key]}%` }} /></div>
          </div>
        ))}
      </div>
      {path && <div>
        <h3 className="mb-1 text-xs font-semibold">{last?.year} season · {signed(path[4] - path[0])} OVR</h3>
        <ol className="grid grid-cols-5 gap-1 rounded-xl bg-muted/50 py-2 text-center">
          {path.map((n, i) => <li key={i}>
            <span className="block text-[11px] text-muted-foreground">{['Start', '25%', '50%', '75%', 'End'][i]}</span>
            <strong>{n}</strong>
          </li>)}
        </ol>
      </div>}
      {Array.isArray(rehab) && rehab.length === 2 && readOvr(rehab[0]) && readOvr(rehab[1]) &&
        <p className="text-xs">{last?.year} rehabilitation · {rehab[0]} to {rehab[1]} OVR</p>}
      {!career.retired && <div className="space-y-2 border-t border-border pt-3">
        <h3 className="font-semibold">Training preview</h3>
        <p className="text-xs text-muted-foreground">Queued changes apply at your next senior growth step. This preview leaves out aging, form and injuries.</p>
        {available ? <>
          <label className="block text-xs font-medium">Skill to train
            <select className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-base" value={drill}
              onChange={event => setDrill(event.currentTarget.value as TrainingDrill)}>
              {drills.map(key => <option key={key} value={key}>{trainingStatFor(position, key).label}</option>)}
            </select>
          </label>
          <div role="group" aria-label="Practice score" className="grid grid-cols-3 gap-2">
            {[0, 50, 80].map((n, index) => <button key={n} type="button" aria-pressed={score === n} onClick={() => setScore(n)}
              className="min-h-11 rounded-xl border border-border text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary">
              {['0 to 49', '50 to 79', '80+'][index]}
            </button>)}
          </div>
          <div role="status" className="rounded-xl bg-muted/50 p-2.5">
            <div className="flex flex-wrap justify-between gap-1 font-bold">
              <span>{label} {bank[stat]} → {result[stat]}</span>
              <span className="text-primary">OVR {base} → {projection}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{score < 50 ? 'Reach 50 to earn a skill point.'
              : result[stat] === bank[stat] ? 'Already at the cap. Try another skill.'
              : base === projection ? 'Your skill improves, but the rounded overall stays the same.'
              : 'This drill would raise your overall before natural growth.'}</p>
          </div>
        </> : <p>Session used · {base} OVR with queued changes.</p>}
        <button type="button" onClick={event => onTrain(event.currentTarget)}
          className="min-h-11 w-full rounded-xl bg-primary px-3 font-bold text-primary-foreground">
          {available ? 'Choose a drill at training' : 'Practice without a boost'}
        </button>
      </div>}
    </section>
  );
}
