import AcademyDesk from './AcademyDesk';
import SponsorDesk from './SponsorDesk';
import { lazy, Suspense } from 'react';
import { Activity, Dumbbell, Film, Star } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { UsCareerCore, UsCareerSport } from '@/lib/usCareerSport';
import { usCareerDevelopmentView, type UsDevelopmentAction, type UsDevelopmentLife } from '@/lib/usCareerDevelopment';

const FilmRoom = lazy(() => import('./FilmRoom'));

export default function UsCareerDevelopment({ career, sport, disabled, onAction }: {
  career: UsCareerCore;
  sport: UsCareerSport['slug'];
  disabled: boolean;
  onAction: (action: UsDevelopmentAction) => boolean;
}) {
  const view = usCareerDevelopmentView(career, sport);
  if (!view) return null;
  const lifeDisabled = disabled || career.retired || (career.suspendedSeasons ?? 0) > 0;

  return (
    <section aria-label="Player development" className="mt-4 rounded-xl border border-border bg-card px-3 text-left">
      <Accordion type="single" collapsible>
        <AccordionItem className="border-0" value="development">
          <AccordionTrigger className="min-h-12 gap-2 text-left text-sm font-black">
            <span className="flex flex-1 items-center gap-2">
              <Dumbbell className="h-4 w-4 text-primary" aria-hidden="true" />
              Player development
            </span>
            <span className="whitespace-nowrap text-xs font-semibold text-muted-foreground">
              {view.points} {view.points === 1 ? 'point' : 'points'}
            </span>
          </AccordionTrigger>
          <AccordionContent className="space-y-4">
            <div className="space-y-1 text-xs text-muted-foreground">
              <p>Earn 1 point per played season once you start developing. Bank up to {view.maxPoints} points.</p>
              <p>Each rank adds up to 3 skill rating points, capped at 99. Skill ratings affect the stats below. Camp still decides your role.</p>
              <p>Train two ranks to reach a trait. You can unlock one trait for 3 extra percentage points on that skill and up to 2 rating points in contested camps.</p>
              {view.campBonus > 0 && <p className="font-semibold text-foreground">Trait camp bonus +{view.campBonus} rating.</p>}
            </div>
            <ul className="grid gap-2 sm:grid-cols-2" aria-label="Position skills">
              {view.branches.map(branch => (
                <li key={branch.id} className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-black">{branch.title}</h3>
                    <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs font-semibold tabular-nums">{branch.rating} rating</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{branch.description}</p>
                  <p className="text-xs font-semibold tabular-nums">
                    Rank {branch.rank}/{branch.maxRank}{branch.boost > 0 ? ` · ${branch.boost}% effect before stat caps` : ''}
                  </p>
                  <p className="flex gap-1.5 text-xs">
                    <Star className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                    {branch.traitUnlocked ? `Trait unlocked: ${branch.trait}` : `Rank 3 trait: ${branch.trait}`}
                  </p>
                  {view.film.focus === branch.id && <p className="text-xs font-bold text-primary">Anticipation active</p>}
                  <div className="mt-auto">
                    {branch.nextCost !== null && (
                      <Button type="button" variant="outline" className="min-h-11 w-full whitespace-normal"
                        aria-label={`Train ${branch.title}`} disabled={disabled || !!branch.disabledReason}
                        onClick={() => onAction({ type: 'train', branch: branch.id })}>
                        Train for {branch.nextCost} {branch.nextCost === 1 ? 'point' : 'points'}
                      </Button>
                    )}
                    {branch.disabledReason && <p className="mt-1 text-xs text-muted-foreground">{branch.disabledReason}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-2">
              <h3 className="flex items-center gap-2 text-sm font-black">
                <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
                Life away from the game
              </h3>
              <p className="text-xs text-muted-foreground">Choose how to spend your time before camp. You can change this choice before playing.</p>
              <RadioGroup aria-label="Off-field plan" value={view.life ?? 'usual'} disabled={lifeDisabled} onValueChange={value =>
                onAction({ type: 'life', plan: value === 'usual' ? null : value as UsDevelopmentLife })}>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-2 py-1.5 text-xs">
                  <RadioGroupItem value="usual" aria-label="Keep your usual routine" />
                  <span className="font-semibold">Keep your usual routine</span>
                </label>
                {view.lifeChoices.map(choice => (
                  <label key={choice.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-2 py-1.5 text-xs">
                    <RadioGroupItem value={choice.id} aria-label={choice.title} />
                    <span className="space-y-0.5">
                      <span className="block font-semibold">{choice.title}</span>
                      <span className="block text-muted-foreground">{choice.description}</span>
                    </span>
                  </label>
                ))}
              </RadioGroup>
            </div>
            {view.last && (
              <div className="space-y-1 rounded-lg border border-border bg-background p-3">
                <h3 className="text-xs font-black">{view.last.year} development review</h3>
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {view.last.notes.map(note => <li key={note}>{note}</li>)}
                </ul>
              </div>
            )}
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="film" className="border-0 border-t">
          <AccordionTrigger className="min-h-12 gap-2 text-left text-sm font-black">
            <span className="flex flex-1 items-center gap-2"><Film aria-hidden className="size-4 text-primary" />Film room</span>
            <span className="text-xs text-muted-foreground">{view.film.sessions.find(s => s.year === career.year)?.answers.length ?? 0}/3 reads</span>
          </AccordionTrigger>
          <AccordionContent>
            <Suspense fallback={<p role="status">Opening film room…</p>}>
              <FilmRoom key={career.year} year={career.year} pos={career.pos} sport={sport} view={view} disabled={lifeDisabled} onAction={onAction} />
            </Suspense>
          </AccordionContent>
        </AccordionItem>
        <SponsorDesk career={career} sport={sport} disabled={lifeDisabled} onAction={onAction} />
        <AcademyDesk career={career} sport={sport} view={view} disabled={lifeDisabled} onAction={onAction} />
      </Accordion>
    </section>
  );
}
