import { useEffect, useRef } from 'react';
import type { PlayoffLeg } from '@/lib/soccerCareerTwoLegMatch';
import type { DomesticView, DomesticAction } from '@/lib/soccerCareerDomesticFinal';
import { Button } from '@/components/ui/button';
import { LiveLeagueMatch } from './LiveLeagueMatch';
import { ShootoutLog } from '@/components/soccer/ShootoutLog';

type Controls = { club: string; disabled: boolean; onAction: (action: DomesticAction) => void };
const button = 'h-auto min-h-11 w-full whitespace-normal px-2 py-2 text-sm';

export function DomesticFinalOffer({ cup, fixture, disabled, onAction, championship, copa }: Omit<Controls, 'club'> & {
  cup: string; fixture: string;
  copa?: { year: number; opponent: string; date: string };
  championship?: { game: { opponent: string }; date: string; venue: string };
}) {
  return <section className="space-y-2 rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm" data-cup-offer>
    <h3 className="font-bold">You’re in the {cup} final</h3>
    {copa && <div data-copa-offer="">
      <p className="font-semibold">Against {copa.opponent}</p>
      <p>{copa.year === 2019
        ? 'The real 2019/20 final was delayed until 3 Apr 2021. Play it here to close out 2019/20. Next season has its own cup.'
        : <>The real final was on {copa.date}. Play your version here after the league.</>}</p>
    </div>}
    {championship && <div data-european-final-offer="" className="space-y-1">
      <p className="font-semibold">Against {championship.game.opponent}</p>
      <p>{championship.date} · {championship.venue}</p>
    </div>}
    <p>You start. Make the calls on the pitch. If it’s level after 90, you get extra time and then penalties.</p>
    <Button type="button" className={button} disabled={disabled} onClick={() => onAction({ kind: 'cup-start', fixture })}>Play the {cup} final</Button>
    <p className="text-xs text-muted-foreground">Once you kick off, your result counts. Choose Finish season below to sim the cup instead.</p>
  </section>;
}

function Kicks({ view, club, disabled, onAction }: Controls & { view: DomesticView & { playoff?: PlayoffLeg } }) {
  const title = useRef<HTMLHeadingElement>(null);
  const { hint, keeper, result } = view.duel!;
  const { opponent, fixture } = view.match;
  const finished = !!result;
  useEffect(() => { title.current?.focus(); }, [finished]);
  const won = result && result.score[0] > result.score[1];
  return <section data-final-shootout aria-label={view.playoff && !view.playoff.copa ? 'Playoff shootout' : 'Cup shootout'} className="space-y-2 rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm">
    <h3 ref={title} tabIndex={-1} className="font-bold outline-none" aria-live="polite">{result
      ? (won ? 'You win' : opponent + ' win') + ' on penalties · ' + result.score.join('-')
      : keeper ? 'Their first penalty' : 'Your team’s first penalty'}</h3>
    {result ? <>
      <p>You {keeper ? 'went' : 'aimed'} {view.aim}. The {keeper ? 'taker went' : 'keeper went'} {result.other}. {result.scored ? 'Goal!' : 'No goal.'}</p>
      <ShootoutLog result={result} keeper={keeper} club={club} opponent={opponent} />
      <Button className={button} disabled={disabled} onClick={() => onAction({ kind: 'cup-confirm', fixture })}>Confirm result</Button>
    </> : <>
      <p>{keeper ? 'Their taker usually aims ' : 'The keeper leans '}{hint}. {keeper ? 'Which way will you go?' : 'Where will you aim?'}</p>
      <div className="grid grid-cols-3 gap-1">
        {(['left', 'centre', 'right'] as const).map(aim =>
          <Button key={aim} className={button} disabled={disabled} variant="outline" onClick={() => onAction({ kind: 'cup-kick', fixture, aim })}>
            {aim[0].toUpperCase() + aim.slice(1)}
          </Button>)}
      </div>
      <p className="text-xs text-muted-foreground">The rest of the shootout plays out after your call. Five kicks each, then sudden death if it’s level.</p>
    </>}
  </section>;
}

export function DomesticFinalMatch({ view, ground, paused, onPause, ...controls }: Controls & {
  view: DomesticView & { playoff?: PlayoffLeg }; ground?: string;
  paused?: boolean; onPause?: (minute: number, paused: boolean) => void;
}) {
  const { match, cup, extra, extraNeeded, duel } = view;
  return <LiveLeagueMatch key={match.fixture + (extra ? '-extra' : '')} match={match}
    club={controls.club} disabled={controls.disabled} keyMoment={() => null}
    paused={paused} onPause={onPause}
    final={{ cup, ground, playoff: view.playoff, extra, extraNeeded, shots: view.shots, shootout: duel && <Kicks view={view} {...controls} /> }}
    onAction={action => {
      if (action.kind === 'match-call') controls.onAction({ ...action, kind: 'cup-call' });
      if (action.kind === 'whistle') controls.onAction({ kind: extraNeeded ? 'cup-extra' : 'cup-confirm', fixture: match.fixture });
    }} />;
}
