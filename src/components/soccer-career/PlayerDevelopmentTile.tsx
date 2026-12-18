import { Check, GitBranch, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import {
  DEVELOPMENT_BRANCHES, DEVELOPMENT_METRIC_LABELS, DEVELOPMENT_SCHEDULES, developmentBranches,
  developmentProgress, developmentScheduleOf, developmentTrait, planDevelopmentSchedule, readCareerDevelopment,
  selectSignatureMove, signatureMoves, trainDevelopmentBranch, type DevelopmentBranch, type DevelopmentSchedule,
} from '@/lib/soccerCareerDevelopment';

const schedules = ['extra', 'regular', 'personal'] as const;
const signed = (value: number) => value > 0 ? `+${value}` : String(value);

function traitLabel(position: string, branch: DevelopmentBranch, rank: number, schedule: DevelopmentSchedule) {
  const trait = developmentTrait(position, branch, rank, schedule);
  const metric = trait.metric === 'cleanSheets' ? 'simulated clean-sheet rate' : DEVELOPMENT_METRIC_LABELS[trait.metric];
  return `+${trait.percent}% ${metric}${trait.rating ? ` · +${trait.rating} season rating` : ''}`;
}

export function PlayerDevelopmentTile({ career, onCareer }: { career: CareerState; onCareer: (fn: (prev: CareerState) => CareerState) => void }) {
  const branches = developmentBranches(career.position);
  const held = readCareerDevelopment(career);
  const rank = held?.milestones.length ?? 0;
  const schedule = developmentScheduleOf(career);
  const year = career.seasons.at(-1)?.year ?? 0;
  const progress = developmentProgress(career, held?.branch ?? 'specialist');
  const hasPartner = (career.hasRelationship || career.family?.isMarried) && career.phone?.threads?.some(thread => thread?.c === 'partner');

  return <Dialog>
    <DialogTrigger asChild>
      <button type="button" data-player-development
        className="flex min-h-[64px] w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left hover:border-primary/60">
        <GitBranch className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-sm font-semibold">Player development</span>
          <span className="block text-xs text-muted-foreground">{held ? `${branches[held.branch].titles[rank - 1]} · ${DEVELOPMENT_SCHEDULES[schedule].label}`
            : progress.canClaim ? 'Your first specialism is ready to choose' : `${Math.min(15, progress.apps)}/15 senior club appearances to unlock a specialism`}</span>
        </span>
      </button>
    </DialogTrigger>
    <DialogContent className="max-h-[88dvh] gap-4 overflow-y-auto sm:max-w-2xl [&>button:last-child]:min-h-11 [&>button:last-child]:min-w-11">
      <DialogHeader className="pr-9 text-left">
        <DialogTitle>Player development</DialogTitle>
        <DialogDescription>Choose one {career.position} branch for your career. Your specialism follows you when you move clubs.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        {DEVELOPMENT_BRANCHES.map(branch => {
          const definition = branches[branch];
          const progress = developmentProgress(career, branch);
          const active = held?.branch === branch;
          const next = (active ? rank : 0) + 1;
          const unavailable = !!held && !active;
          const claimedThisYear = !!held && active && held.milestones[rank - 1] >= year;
          const ready = progress.canClaim;
          const requirements = [
            `${Math.min(15, progress.apps)}/15 senior club appearances`,
            `${Math.min(2, progress.regularSeasons)}/2 seasons with at least 20 club appearances`,
            `${Math.min(3, progress.regularSeasons)}/3 seasons with at least 20 club appearances and ${Math.min(progress.best, progress.target)}/${progress.target} ${DEVELOPMENT_METRIC_LABELS[definition.metric]} in one of them`,
          ];
          return <section key={branch} aria-label={branch === 'specialist' ? 'Specialist branch' : 'Team play branch'}
            className={`min-w-0 rounded-xl border p-3 ${active ? 'border-primary/60 bg-primary/5' : 'border-border bg-card'}`}>
            <h3 className="mb-2 text-sm font-bold">{branch === 'specialist' ? 'Specialist' : 'Team play'}</h3>
            <ol className="space-y-2">
              {definition.titles.map((title, index) => {
                const unlocked = active && index < rank;
                const Icon = unlocked ? Check : Lock;
                return <li key={title} className="flex gap-2 border-t border-border pt-2">
                  <Icon aria-hidden="true" className={`mt-1 size-4 shrink-0 ${unlocked ? 'text-primary' : 'text-muted-foreground'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{title}{unlocked && <span className="sr-only"> unlocked</span>}</p>
                    <p className="text-xs text-muted-foreground">{traitLabel(career.position, branch, index + 1, 'regular')}</p>
                    {!unlocked && <p className="mt-0.5 text-xs text-muted-foreground">{requirements[index]}</p>}
                    {index + 1 === next && !unavailable && (
                      <Button className="mt-2 min-h-11 w-full whitespace-normal" disabled={!ready}
                        onClick={() => onCareer(current => current === career ? trainDevelopmentBranch(current, branch) : current)}>
                        {active ? `Unlock ${title}` : `Choose ${title}`}
                      </Button>
                    )}
                  </div>
                </li>;
              })}
            </ol>
            {claimedThisYear && rank < 3 && <p className="mt-2 text-xs text-muted-foreground">Play another senior season before claiming the next rank.</p>}
            {unavailable && <p className="mt-2 text-xs text-muted-foreground">You chose the other branch.</p>}
          </section>;
        })}
      </div>
      {held && <section className="space-y-2 border-t pt-3" aria-label="Signature moves">
        <h3 className="text-sm font-bold">Signature moves</h3>
        <p className="text-xs text-muted-foreground">Equip one for the next season. Earn 1 mastery for playing, another at 20 appearances and another at 35. Ranks rise at 2 and 6 mastery. Select again to unequip.</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {signatureMoves(career).map(m => <button key={m.slot} type="button" aria-pressed={m.selected}
            className={'space-y-1.5 rounded-xl border p-3 text-left text-xs ' + (m.selected ? 'border-primary bg-primary/10' : 'bg-card hover:border-primary')}
            onClick={() => onCareer(current => current === career ? selectSignatureMove(current, m.slot) : current)}>
            <span className="block text-xs font-semibold text-primary">{m.selected && 'Equipped · '}Rank {m.rank}</span>
            <b className="block">{m.name}</b>
            <span className="flex gap-1" aria-hidden>{[1,2,3,4,5,6].map(n => <span key={n} className={'h-1 grow rounded-full ' + (m.xp >= n ? 'bg-primary' : 'bg-muted-foreground/30')} />)}</span>
            <span className="block text-muted-foreground">{m.xp} mastery</span>
            {m.percent > 0 && <span className="block">+{m.percent}% {m.metric === 'cleanSheets' ? 'simulated clean-sheet rate' : m.metric}</span>}
            {m.rating > 0 && <span className="block">+{m.rating.toFixed(2)} season rating</span>}
            {m.injury !== 0 && <span className="block">{signed(Math.round(m.injury * 100))} percentage {Math.abs(m.injury) === 0.01 ? 'point' : 'points'} of injury risk</span>}
          </button>)}
        </div>
      </section>}
      {held && <section className="space-y-2 border-t border-border pt-3" aria-label="Season schedule">
        <h3 className="text-sm font-bold">Next season’s schedule</h3>
        <p className="text-xs text-muted-foreground">Your schedule lasts one season. Morale affects the following season’s form.{hasPartner && ' Your partner’s phone relationship is also affected.'}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {schedules.map(id => {
            const change = DEVELOPMENT_SCHEDULES[id];
            return <Button key={id} type="button" variant={id === schedule ? 'secondary' : 'outline'} aria-pressed={id === schedule}
              className="h-auto min-h-14 w-full flex-col items-start gap-1 whitespace-normal px-3 py-2 text-left"
              onClick={() => onCareer(current => current === career ? planDevelopmentSchedule(current, id) : current)}>
              <span className="font-semibold">{change.label}</span>
              <span className="text-xs font-normal text-muted-foreground">{traitLabel(career.position, held.branch, rank, id)}</span>
              {change.injury > 0 && <span className="text-xs font-normal text-muted-foreground">+3 percentage points of injury risk</span>}
              {change.morale !== 0 && <span className="text-xs font-normal text-muted-foreground">{signed(change.morale)} morale{hasPartner ? ` · ${signed(change.partner)} partner trust` : ''}</span>}
            </Button>;
          })}
        </div>
      </section>}
    </DialogContent>
  </Dialog>;
}

export function PlayerDevelopmentResult({ season, position }: { season: SeasonRecord; position: string }) {
  const result = season.development;
  if (!result || !DEVELOPMENT_BRANCHES.includes(result.branch) || !Number.isInteger(result.rank) || result.rank < 1 || result.rank > 3
    || !schedules.includes(result.schedule) || !Number.isFinite(result.morale) || !Number.isFinite(result.partnerTrust)) return null;
  const title = developmentBranches(position)[result.branch].titles[result.rank - 1];
  return <div className="rounded-xl border border-border bg-muted/20 p-3 text-sm" data-player-development-result>
    {result.move && <p className="font-semibold text-primary">Signature move · Rank {result.move.rank} · +{result.move.xp} mastery</p>}
    <p className="font-semibold">{title} · {DEVELOPMENT_SCHEDULES[result.schedule].label}</p>
    <p className="text-xs text-muted-foreground">{traitLabel(position, result.branch, result.rank, result.schedule)}
      {result.morale !== 0 && ` · ${signed(result.morale)} morale`}{result.partnerTrust !== 0 && ` · ${signed(result.partnerTrust)} partner trust`}</p>
  </div>;
}
