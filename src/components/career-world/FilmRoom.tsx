import { useState } from 'react';
import { CheckCircle2, Clapperboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { filmClip, mastered } from '@/lib/careerWorld/film';
import { endOfSeason } from '@/lib/careerWorld/engine';
import { panel, subtle, title, type Screen } from './shared';

export function FilmRoom({ f, w, send }: Screen) {
  const [index, setIndex] = useState(w.film?.at(-1)?.skill ?? 0);
  const clip = filmClip(w, index);
  const attempt = w.film?.find(r => r.skill === index);
  const earned = mastered(w, index);
  const count = f.skills.filter((_, i) => mastered(w, i)).length;
  const today = w.film?.some(r => r.season === w.season && r.round === w.events.length);
  const closed = w.live || w.retired || endOfSeason(f, w);
  function answer(value: number) {
    send({ type: 'study', season: w.season, round: w.events.length, skill: index, answer: value });
  }
  return <section className={panel + ' space-y-3'} aria-label="Film room">
    <h3 className={title + ' flex items-center gap-2'}><Clapperboard className="text-primary" size={20} /> Film room · {count}/3</h3>
    <p className={subtle}>Study one situation per event. A correct first call earns 20 XP. You can review a miss at a later event to earn the skill bonus.</p>
    <div className="grid gap-2 sm:grid-cols-3">
      {f.skills.map((skill, i) => <Button type="button" key={skill} className="h-auto min-h-11 whitespace-normal"
        aria-pressed={i === index} variant={i === index ? 'default' : 'outline'} onClick={() => setIndex(i)}>
        {mastered(w, i) && <CheckCircle2 aria-label="Mastered" />}{skill}</Button>)}
    </div>
    <div className="space-y-2 rounded-xl border bg-background/60 p-3 text-sm">
      <p className="font-semibold text-primary">{f[w.job]} · {f.plans[w.job][index].name}</p>
      <p>{clip.situation}</p>
      <div aria-live="polite">
        {attempt && <>
          <p className="font-semibold">{attempt.answer === clip.correct ? 'Correct · +20 XP' : 'First call missed'} · Season {attempt.season}, event {attempt.round + 1}</p>
          <p>Best call · {clip.answers[clip.correct]}</p><p className={subtle}>{clip.reason}</p>
        </>}
        {earned ? <p className="mt-2 font-semibold text-primary">Unlocked · +3 {f.skills[index]} whenever you open with {f.plans[w.job][index].name}, up to 99.</p>
          : closed ? <p className={subtle}>Study between events during the season.</p>
          : today ? <p className={subtle}>Play an event before your next session.</p>
          : attempt ? <Button variant="secondary" className="mt-2 min-h-11" onClick={() => answer(clip.correct)}>Review and unlock · No XP</Button>
          : <div className="grid gap-2 sm:grid-cols-2">{clip.answers.map((option, i) =>
            <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal" key={option}
              onClick={() => answer(i)}>{option}</Button>)}</div>}
      </div>
    </div>
    {!earned && <p className={subtle}>Unlock +3 {f.skills[index]} when you open with {f.plans[w.job][index].name}. Your first call saves immediately.</p>}
  </section>;
}
