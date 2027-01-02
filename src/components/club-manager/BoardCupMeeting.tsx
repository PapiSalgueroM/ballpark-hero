import { useState } from 'react';
import { cupBoardMeeting, replyToCupExit, type CareerState } from '@/lib/clubManager';
import { cupPlans, readCupReply, type CupTarget } from '@/lib/clubManagerCupReply';

export type CupCommit = (make: (current: CareerState) => CareerState | null) => boolean;

export default function BoardCupMeeting({ career, commit }: { career: CareerState; commit: CupCommit }) {
  const [draft, select] = useState<{ career: CareerState; target: CupTarget }>();
  const [error, setError] = useState(false);
  const record = readCupReply(career);
  const meeting = cupBoardMeeting(career);
  const chosen = draft?.career === career ? cupPlans.find(p => p.target === draft.target) : undefined;
  const card = 'mb-4 space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-left text-xs leading-relaxed break-words';
  if (record) {
    const { reply, points, plan, swing } = record;
    const remaining = 3 - reply.results.length;
    return (
      <section data-cm-cup-review className={card} aria-label="Board promise">
        <h3 className="font-bold text-sm">Board promise {swing ? swing > 0 ? 'kept' : 'missed' : 'in progress'}</h3>
        <p>{plan.label} · Cup exit against {reply.opponent}</p>
        <p className="font-semibold">{points} pts · Target {plan.target} pts · {reply.results.length}/3 league games</p>
        {!!reply.results.length && <p>{reply.results.map(x => x === 'W' ? 'Win' : x === 'D' ? 'Draw' : 'Loss').join(' · ')}</p>}
        <p className="text-muted-foreground">{swing
          ? `Confidence modifier ${swing > 0 ? '+' : ''}${swing}. The cup grade stands.`
          : `${remaining} league ${remaining === 1 ? 'game' : 'games'} left. Confidence +${plan.gain} if you deliver, -${plan.loss} if you miss.`}</p>
      </section>
    );
  }
  if (!meeting) return null;
  return (
    <section data-cm-cup-review className={card} aria-label="Reply to the board">
      <h3 className="font-bold text-sm">The board wants a response</h3>
      <div>
        <p>{meeting.game.comp}</p>
        <p className="font-semibold">{career.clubName} {meeting.score} {meeting.opponent}{meeting.aggregate && ' on aggregate'}{meeting.awayGoals && ' · Lost on away goals'}{meeting.pens && ' · Lost on penalties'}</p>
        <p>Missed target · {meeting.label}</p>
      </div>
      <p>Promise a points total for your next three league games. The cup grade stays. You can skip this meeting by playing your next league game.</p>
      <p className="font-semibold">Board confidence · {Math.round(career.boardConfidence)}/100</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {cupPlans.map(p => (
          <button key={p.target} type="button" aria-pressed={chosen?.target === p.target}
            onClick={() => { setError(false); select({ career, target: p.target }); }}
            className="min-h-11 rounded-lg border border-border bg-card p-2.5 text-left aria-pressed:border-primary aria-pressed:bg-primary/10 hover:border-primary">
            <span className="block font-bold">{p.label} · {p.target} pts</span>
            <span className="block py-1">“{p.reply}”</span>
            <span className="text-muted-foreground">Confidence +{p.gain} if kept, -{p.loss} if missed</span>
          </button>
        ))}
      </div>
      {chosen && (
        <div className="space-y-2">
          <p aria-live="polite">Promise at least {chosen.target} points? You can’t change your answer.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="min-h-11 rounded-lg px-3 font-bold bg-primary text-primary-foreground"
              onClick={() => {
                const saved = commit(current => current === career ? replyToCupExit(current, chosen.target) : null);
                setError(!saved);
                if (saved) select(undefined);
              }}>Make promise</button>
            <button type="button" className="min-h-11 rounded-lg px-3 border border-border"
              onClick={() => { setError(false); select(undefined); }}>Cancel</button>
          </div>
          {error && <p role="alert">Couldn’t save your reply. Check your save before trying again.</p>}
        </div>
      )}
    </section>
  );
}
