import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import { CalendarDays } from 'lucide-react';
import { careerLeagueOf, careerRoundPairs, fixtureFor } from '@/lib/clubManager';
import type { CareerState, CalendarEntry } from '@/lib/clubManager';

/** Round 73: the season at a glance. Recent results plus what's coming. */
export function CalendarCard({ career, onQuickSim }: { career: CareerState; onQuickSim?: (n: number) => void }) {
  const [expanded, setExpanded] = useState(false);

  const played = career.resultLog ?? [];
  // Round 93: expanded shows every result so far, not just the last three.
  const recent = expanded ? [...played].reverse() : played.slice(-3);

  const upcoming = useMemo(() => {
    const league = careerLeagueOf(career);
    const out: { label: string; detail: string }[] = [];
    // Round 93: expanded shows the WHOLE rest of the season, not a 14 game window.
    for (let w = career.week; w < career.calendar.length && (expanded || out.length < 5); w++) {
      const entry: CalendarEntry = career.calendar[w];
      if (entry.type === 'window') {
        out.push(entry.marketClose
          ? { label: '🔒 Deadline day', detail: entry.marketClose === 'summer' ? '31 Aug' : '31 Jan' }
          : { label: '❄️ January window', detail: 'Do your business' });
      } else if (entry.type === 'league') {
        out.push({ label: `${league.name} R${entry.round + 1}`, detail: leagueOpponentFor(career, entry.round) });
      } else if (entry.type === 'cup' && entry.cupRound) {
        if (career.cupRound !== 'out' && career.cupRound !== 'won') {
          const opp = career.cupDraw[entry.cupRound];
          out.push({
            label: `🏅 ${league.cupName} ${entry.cupRound === 'F' ? 'Final' : entry.cupRound}`,
            detail: opp ?? 'Draw to come',
          });
        }
      } else if (entry.type === 'uclGroup' && career.uclGroup && career.uclKoRound === null) {
        out.push({ label: `⭐ UCL Group MD${entry.round + 1}`, detail: career.uclGroup.opponents[entry.round % 3] ?? '' });
      } else if (entry.type === 'uclKo' && entry.uclRound && career.uclKoRound === entry.uclRound) {
        out.push({
          label: `⭐ UCL ${entry.uclRound === 'F' ? 'Final' : entry.uclRound}`,
          detail: career.uclDraw[entry.uclRound] ?? 'Draw to come',
        });
      } else if (entry.type === 'promotion') {
        const match = fixtureFor(career, entry);
        if (match) out.push({ label: match.compLabel.replace('Championship playoff ', 'Playoff '), detail: match.opponent });
      } else if (entry.type === 'uclNight') {
        const fx = fixtureFor(career, entry);
        if (fx) out.push({ label: `⭐ ${fx.compLabel.replace('Champions League · ', 'UCL ')}`, detail: fx.opponent });
      } else if (entry.type === 'uel') {
        /* Round 1593: my Europa League night, once its opponent is known (a knockout night after its draw). */
        const fx = fixtureFor(career, entry);
        if (fx) out.push({ label: `🟠 ${fx.compLabel.replace('Europa League · ', 'UEL ')}`, detail: fx.opponent });
      }
    }
    return out;
  }, [career, expanded]);

  return (
    <div className="bg-card border border-border rounded-xl p-3">
      <div className="flex items-center justify-between mb-1.5">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider flex items-center gap-1">
          <CalendarDays className="w-3 h-3" /> Season calendar
        </div>
        <button
          onClick={() => setExpanded(e => !e)}
          className="text-[10px] text-muted-foreground hover:text-primary transition-colors"
        >
          {expanded ? 'Less' : 'More'}
        </button>
      </div>

      {recent.length > 0 && (
        <div className={cn("mb-1.5 space-y-0.5", expanded && "max-h-56 overflow-y-auto pr-1")}>
          {recent.map((r, i) => (
            <div key={i} className="flex items-center gap-2 text-[11px]">
              <span className={cn(
                'w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center shrink-0',
                r.res === 'W' ? 'bg-emerald-500/20 text-emerald-400' : r.res === 'D' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400',
              )}>
                {r.res}
              </span>
              <span className="text-foreground font-semibold">{r.score}</span>
              <span className="text-muted-foreground truncate">{r.home === false ? 'at' : 'vs'} {r.opp}</span>
              <span className="text-[9px] text-muted-foreground/70 ml-auto shrink-0 truncate max-w-[90px]">{r.comp.split('·')[0]}</span>
            </div>
          ))}
        </div>
      )}

      <div className={cn("space-y-0.5 border-t border-border/40 pt-1.5", expanded && "max-h-72 overflow-y-auto pr-1")}>
        {upcoming.map((u, i) => (
          <div key={i} className="flex items-center gap-2 text-[11px]">
            <span className={cn('shrink-0', i === 0 ? 'text-primary font-bold' : 'text-muted-foreground')}>{u.label}</span>
            <span className="text-foreground truncate ml-auto">{u.detail}</span>
          </div>
        ))}
        {upcoming.length === 0 && <p className="text-[11px] text-muted-foreground">Season complete.</p>}
      </div>

      {/* Round 93: fast forward. Play a run of fixtures without stopping at
          every match screen. It still halts for the transfer window and the
          end of the season, because those actually need you. */}
      {onQuickSim && upcoming.length > 0 && (
        <div className="mt-2 flex items-center gap-1.5 border-t border-border/40 pt-2">
          <span className="text-[10px] text-muted-foreground shrink-0">Fast forward</span>
          {[3, 5, 10].map(n => (
            <button
              key={n}
              onClick={() => onQuickSim(n)}
              className="flex-1 rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-bold text-foreground hover:border-primary/60 transition-colors"
            >
              {n} games
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** My league opponent for a given round, home/away tagged. */
function leagueOpponentFor(career: CareerState, round: number): string {
  /* Round 617: this used to carry its own copy of the circle method, written
     when the engine's pairing function was private, and the copy kept the old
     venue rule. The engine exports roundPairs now and the save says which
     rule it plays, so there is one list and this card cannot disagree with
     it. The bye ghost never comes out in a pair, so a round without my club
     is a bye week. */
  for (const [h, a] of careerRoundPairs(career, round)) {
    if (h === career.clubName) return `${a} (H)`;
    if (a === career.clubName) return `${h} (A)`;
  }
  return 'Bye week';
}

export default CalendarCard;
