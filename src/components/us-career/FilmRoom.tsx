import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Lightbulb, LockKeyhole, Star, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { filmBook, type Read } from '@/lib/filmRoom/plays';
import { filmAnswers, filmPlays, filmThreshold, scoreFilm, type FilmAction, type FilmSession } from '@/lib/usCareerFilm';
import type { usCareerDevelopmentView } from '@/lib/usCareerDevelopment';
import type { UsCareerSport } from '@/lib/usCareerSport';

type View = NonNullable<ReturnType<typeof usCareerDevelopmentView>>;
interface Props {
  view: View;
  year: number;
  pos: string;
  sport: UsCareerSport['slug'];
  disabled: boolean;
  onAction: (action: FilmAction) => boolean;
}

function Breakdown({ play, answer }: { play: Read; answer: number }) {
  return <div className="space-y-2">
    <p className={cn('flex items-center gap-1.5 font-bold', answer === 0 ? 'text-primary' : 'text-amber-500')}>
      {answer === 0 ? <Check size={16} aria-hidden /> : <X size={16} aria-hidden />}
      {answer === 0 ? 'Correct read' : 'Missed read'}
    </p>
    {answer !== 0 && <p className="text-muted-foreground">Your choice · {play[answer + 2]}</p>}
    <p className="font-semibold">{play[2]}</p>
    <p className="leading-relaxed text-muted-foreground">{play[5]}</p>
  </div>;
}

function Review({ session, plays, book }: { session: FilmSession; plays: number[]; book: Read[] }) {
  return <details className="rounded-lg border bg-background px-3">
    <summary className="cursor-pointer py-3 font-semibold">{session.year} · {scoreFilm(session)}/{session.answers.length} correct
      {session.earned ? ' · +1 point' : session.answers.length < 3 ? ' · Incomplete' : ''}
    </summary>
    <ol className="divide-y">{session.answers.map((answer, index) => {
      const play = book[plays[index]];
      return <li className="space-y-2 py-3" key={plays[index]}>
        <p className="font-bold">{index + 1}. {play[0]}</p>
        <p>{play[1]}</p>
        <Breakdown play={play} answer={answer} />
      </li>;
    })}</ol>
  </details>;
}

export default function FilmRoom({ view, sport, pos, year, disabled, onAction }: Props) {
  const { sessions, mastered, unlocked, focus } = view.film;
  const last = sessions.at(-1);
  const session = last?.year === year ? last : undefined;
  const answers = session?.answers ?? [];
  const step = answers.length;
  const [next, setNext] = useState(0);
  const feedback = step > 0 && next < step;
  const finished = step === 3;
  const current = feedback ? step - 1 : step;
  const plays = filmPlays(sport, pos, year);
  const book = filmBook(sport, pos);
  const id = plays[current];
  const play = book[id];
  const correct = session ? scoreFilm(session) : 0;
  const prompt = useRef<HTMLHeadingElement>(null);
  const shouldFocus = useRef(false);
  useEffect(() => {
    if (shouldFocus.current) {
      prompt.current?.focus();
      shouldFocus.current = false;
    }
  }, [current, feedback]);

  if (!book.length) return null;
  return <section className="space-y-3 text-left text-xs" aria-label="Film room session">
    <p className="leading-relaxed text-muted-foreground">Read three situations before playing the season. Get at least two right to earn 1 development point. Your first answer counts and saves immediately.</p>
    {!finished && view.points === view.maxPoints && <p className="rounded-lg border border-amber-500/40 p-2">Your point bank is full. Spend a point before your last answer to make room for the reward.</p>}
    <div className="space-y-3 rounded-xl border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-1 font-bold">
        <span>{year} · {pos} · {finished ? 'Session complete' : 'Read ' + (current + 1) + ' of 3'}</span>
        <span className="text-primary">{correct} correct</span>
      </div>
      <div className="flex gap-1.5" aria-hidden>{plays.map((slot, i) => <span key={slot} className={cn('h-1.5 flex-1 rounded-full',
        answers[i] === 0 ? 'bg-primary' : i < step ? 'bg-amber-500' : 'bg-secondary')} />)}</div>
      <h3 ref={prompt} tabIndex={-1} className="scroll-mt-20 text-base font-bold focus:outline-none">{play[0]}</h3>
      <p className="text-sm leading-relaxed">{play[1]}</p>
      {feedback ? <>
        <div className="rounded-lg bg-secondary/60 p-3" aria-live="polite"><Breakdown play={play} answer={answers[current]} /></div>
        {finished ? <p role="status" className="font-semibold">
          {session?.earned ? 'Earned 1 development point.' : correct < 2 ? 'Two correct reads earn a point. Try again next season.' : 'Point bank full. No extra point awarded.'}
        </p> : <Button type="button" className="min-h-11 w-full" onClick={() => { shouldFocus.current = true; setNext(step); }}>
          Next read <ChevronRight aria-hidden />
        </Button>}
      </> : <div className="space-y-2" role="group" aria-label="Choose a play">
        {filmAnswers(sport, pos, year, id).map((answer, i) =>
          <button type="button" disabled={disabled} key={id + '-' + answer}
            className="flex min-h-12 w-full items-center gap-2 rounded-lg border bg-card p-2.5 text-left text-sm font-semibold hover:border-primary disabled:opacity-50"
            onClick={() => { shouldFocus.current = onAction({ type: 'read', step, year, play: id, answer }); }}>
            <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary/10 text-xs font-bold text-primary" aria-hidden>{'ABC'[i]}</span>
            {play[answer + 2]}
          </button>)}
      </div>}
    </div>
    <div className="space-y-2 rounded-xl border bg-primary/5 p-3">
      <h3 className="flex items-center gap-2 text-sm font-bold">
        {unlocked ? <Star aria-hidden size={16} className="text-primary" /> : <LockKeyhole aria-hidden size={16} />}
        Anticipation
      </h3>
      <p>{mastered.size} of 9 situations mastered · {unlocked ? 'Trait unlocked' : 'Unlock at ' + filmThreshold}</p>
      <div className="flex gap-1" aria-hidden>{book.map((item, slot) =>
        <span key={item[0]} className={cn('h-2 flex-1 rounded', mastered.has(slot) ? 'bg-primary' : 'bg-muted')} />)}</div>
      <p className="leading-relaxed text-muted-foreground">Each different situation counts once. The trait adds 2 percentage points to one skill’s effect before stat caps. You can move it before each season.</p>
      {unlocked && <div className="space-y-2" role="group" aria-label="Assign Anticipation">
        {view.branches.map(branch => <Button key={branch.id} variant={focus === branch.id ? 'default' : 'outline'}
          type="button" disabled={disabled} aria-pressed={focus === branch.id} className="h-auto min-h-11 w-full whitespace-normal"
          onClick={() => onAction({ type: 'focus', year, branch: branch.id === focus ? null : branch.id })}>
          {branch.id === focus && <Check size={16} aria-hidden />}{branch.title}
        </Button>)}
        <p role="status" className="flex gap-2"><Lightbulb className="shrink-0" size={15} aria-hidden />
          {focus ? 'Active this season. Select the same skill to remove the bonus.' : 'Choose a skill to activate the bonus.'}</p>
      </div>}
    </div>
    {sessions.length > 0 && <div className="space-y-2">
      <h3 className="font-bold">Review your reads</h3>
      {sessions.slice().reverse().map(s => <Review key={s.year} session={s} plays={filmPlays(sport, pos, s.year)} book={book} />)}
    </div>}
  </section>;
}
