import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { competitionMinutes, competitionStarts } from '@/lib/clubManagerMinutes';
import { cn } from '@/lib/utils';
import { teamCompRecord, careerLeagueOf, goldenBootTable, playerOfSeasonRace, ballonDorWatch, leagueBoardsOf, leagueGoldenBootOf } from '@/lib/clubManager';
import type { CareerState, CMPlayer, CompBucket, CompStatLine } from '@/lib/clubManager';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';
import { LeagueGoldenBootLine, LeagueLeadersCard, type LeadersBoard } from '@/components/club-manager/LeagueLeadersCard';
import { CmHost } from '@/components/club-manager/CmCardLink';

/* Round 1601: the state a player card's trip leaves behind (see StatsScreen). */
let resume: { key: string; view: View; sortKey: SortKey; board: LeadersBoard | null; backTo: number | null } | null = null;
import { useRevealScroll } from '@/hooks/useRevealScroll';

interface StatsScreenProps {
  career: CareerState;
}

type View = 'all' | CompBucket;
type SortKey = 'starts' | 'minutes' | 'goals' | 'assists' | 'rating' | 'apps' | 'cards';

interface Line {
  p: CMPlayer;
  apps: number;
  minutes?: number | null;
  starts?: number | null;
  goals: number;
  assists: number;
  yellows: number;
  reds: number;
  ratingSum: number;
}

const VIEW_LABELS: { key: View; label: string }[] = [
  { key: 'all', label: 'All comps' },
  { key: 'league', label: 'League' },
  { key: 'cup', label: 'Cup' },
  { key: 'ucl', label: 'Champions League' },
  /* Round 1510: every one match cup (a super cup), shown once the club has played one this season. */
  { key: 'other', label: 'Super cups' },
  /* Round 1593: the Europa League, shown once the club has played a night of it this season. */
  { key: 'uel', label: 'Europa League' },
];

function lineFor(p: CMPlayer, view: View): Line {
  if (view === 'all') {
    return {
      p,
      apps: p.apps ?? 0,
      goals: p.seasonGoals,
      assists: p.seasonAssists,
      yellows: p.seasonYellows ?? 0,
      reds: p.seasonReds ?? 0,
      ratingSum: p.ratingSum ?? 0,
    };
  }
  const c: CompStatLine | undefined = p.comp?.[view];
  return {
    p,
    apps: c?.apps ?? 0,
    goals: c?.goals ?? 0,
    assists: c?.assists ?? 0,
    yellows: c?.yellows ?? 0,
    reds: c?.reds ?? 0,
    ratingSum: c?.ratingSum ?? 0,
  };
}

const avg = (l: Line): number => (l.apps > 0 ? l.ratingSum / l.apps : 0);

/**
 * Round 165, his CM-12: the award races. The golden boot board (AI scorers
 * tracked by the engine as their clubs' results simulate, my own men merged
 * from their real stat lines), the player of the season argument (one
 * formula for everyone), and the world's individual award watch. Made up
 * players are marked, exactly like everywhere else.
 */
function AwardRacesCard({ career }: { career: CareerState }) {
  /* Round 1311: the league book's door asked once for the three readers below. */
  const boards = useMemo(() => leagueBoardsOf(career), [career]);
  const boot = useMemo(() => leagueGoldenBootOf(career, boards), [career, boards]);
  const poty = useMemo(() => playerOfSeasonRace(career, 3, boards), [career, boards]);
  const watch = useMemo(() => ballonDorWatch(career, 4, boards), [career, boards]);
  const anyGoals = useMemo(() => goldenBootTable(career, 1, boards).some(e => e.goals > 0), [career, boards]);
  return (
    <div className="bg-card border border-border rounded-2xl p-3 space-y-2">
      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">🏅 Award races</div>
      <LeagueGoldenBootLine boot={boot} />
      {boards && <p data-cm-boot-race-note className="text-[9px] text-muted-foreground">The Top scorers board above shows the recorded league counts.</p>}
      {!anyGoals && <p className="text-xs text-muted-foreground">The player of the season watch starts with the first league goals.</p>}
      {anyGoals && poty.length > 0 && poty[0].goals > 0 && (
        <div>
          <div className="text-[9px] text-muted-foreground uppercase tracking-wider mb-1">🎖️ Player of the season watch</div>
          {poty.map(e => (
            <div key={`${e.name}-${e.club}`} className="flex items-center gap-1.5 text-xs py-0.5">
              <span className={cn('truncate', e.mine ? 'text-primary font-bold' : 'text-foreground')}>{e.name}</span>
              {e.gen && <MadeUpTag />}
              <span className="text-[10px] text-muted-foreground truncate">{e.club}</span>
              <span className="ml-auto text-[10px] text-muted-foreground shrink-0">{e.goals} gls · form score {e.score.toFixed(1)}</span>
            </div>
          ))}
          <p className="text-[8px] text-muted-foreground mt-0.5">One formula for everyone: goals plus a lift for playing high in the table.</p>
        </div>
      )}
      {watch.length > 0 && (
        <div>
          <div className="text-[9px] text-muted-foreground uppercase tracking-wider mb-1">🌍 Ballon d'Or watch</div>
          {watch.map(e => (
            <div key={`${e.name}-${e.club}`} className="flex items-center gap-1.5 text-xs py-0.5">
              <span className={cn('truncate', e.mine ? 'text-primary font-bold' : 'text-foreground')}>{e.name}</span>
              {e.gen && <MadeUpTag />}
              <span className="text-[10px] text-muted-foreground truncate">{e.club} · {e.note}</span>
            </div>
          ))}
          <p className="text-[8px] text-muted-foreground mt-0.5">Based on recorded goals, assists and clean sheets. Completed league titles and Champions League runs can lift a close finish.</p>
        </div>
      )}
    </div>
  );
}

/**
 * Round 164, his CM-11 word for word: "team and player stats: per competition
 * and total goals, assists, cards, average game score". One screen: the
 * club's record by competition off the fixture log, the season's leaders,
 * and every player's full line, sortable, filterable by competition. The
 * numbers are the same objects the engine credits at full time, never a
 * second bookkeeping.
 */
export function StatsScreen({ career }: StatsScreenProps) {
  /* Round 1601: a player card opened from a board leaves this screen as it stood, and the screen takes it back
     on its next mount, once, for the same save at the same week (the hold below; cleared in a mount effect). */
  const saveKey = `${career.clubName}|${career.season}|${career.week}`;
  const held = resume && resume.key === saveKey ? resume : null;
  const [view, setView] = useState<View>(() => held?.view ?? 'all');
  const [sortKey, setSortKey] = useState<SortKey>(() => held?.sortKey ?? 'goals');
  /* Round 1311: one league leaders board open at a time, drawn alone. Opening one remembers where the
     page stood; Back puts it there again, so the tiles are where they were and the page never jumps. */
  const [board, setBoard] = useState<LeadersBoard | null>(() => held?.board ?? null);
  const backTo = useRef<number | null>(held?.backTo ?? null);
  const statsRef = useRef<HTMLDivElement>(null);
  const returnToScorers = useRef(false);
  useLayoutEffect(() => { resume = null; }, []);
  const hold = () => { resume = { key: saveKey, view, sortKey, board, backTo: backTo.current }; };
  const boardRef = useRevealScroll<HTMLDivElement>(`board:${board ?? ''}`, { skipFirst: true });
  const onBoard = (next: LeadersBoard | null) => {
    if (next !== null && board === null && typeof window !== 'undefined') backTo.current = window.scrollY;
    if (board === 'goals' && next === null) returnToScorers.current = true;
    setBoard(next);
  };
  useLayoutEffect(() => {
    if (board === 'goals') boardRef.current?.focus({ preventScroll: true });
    if (board !== null) return;
    if (backTo.current !== null && typeof window !== 'undefined') {
      window.scrollTo(0, backTo.current);
      backTo.current = null;
    }
    if (returnToScorers.current) {
      returnToScorers.current = false;
      statsRef.current?.querySelector<HTMLButtonElement>('[data-cm-leaders-tile="goals"]')?.focus({ preventScroll: true });
    }
  }, [board, boardRef]);

  const cupName = careerLeagueOf(career).cupName;
  const team = useMemo(() => teamCompRecord(career, cupName), [career, cupName]);
  const inEurope = team.ucl.p > 0 || career.uclGroup != null || !!career.uclKoRound;
  const superCups = team.other.p > 0;
  const europaLeague = team.uel.p > 0;

  const lines = useMemo(() => {
    const built = career.squad.map(p => {
      const line = lineFor(p, view);
      if (career.competitionStarts) line.starts = competitionStarts(p, view);
      if (career.competitionMinutes) line.minutes = competitionMinutes(p, view);
      return line;
    }).filter(l => l.apps > 0 || view === 'all');
    const key = (l: Line): number =>
      sortKey === 'goals' ? l.goals
      : sortKey === 'assists' ? l.assists
      : sortKey === 'starts' ? l.starts ?? -1
      : sortKey === 'minutes' ? l.minutes ?? -1
      : sortKey === 'apps' ? l.apps
      : sortKey === 'cards' ? l.yellows + l.reds * 2
      : avg(l);
    return built.sort((a, b) => key(b) - key(a) || b.goals - a.goals || a.p.name.localeCompare(b.p.name));
  }, [career.squad, career.competitionMinutes, career.competitionStarts, view, sortKey]);

  const played = lines.filter(l => l.apps > 0);
  const topScorer = [...played].sort((a, b) => b.goals - a.goals)[0];
  const topAssister = [...played].sort((a, b) => b.assists - a.assists)[0];
  const bestRated = played.filter(l => l.apps >= 3).sort((a, b) => avg(b) - avg(a))[0];
  const mostBooked = [...played].sort((a, b) => (b.yellows + b.reds * 2) - (a.yellows + a.reds * 2))[0];

  /* An old save only splits matches played since the splits existed. Say so
     rather than letting a half empty Europe tab read like a bug. */
  const splitsPartial = career.squad.some(p => {
    const total = (p.comp?.league?.apps ?? 0) + (p.comp?.cup?.apps ?? 0) + (p.comp?.ucl?.apps ?? 0) + (p.comp?.other?.apps ?? 0) + (p.comp?.uel?.apps ?? 0);
    return (p.apps ?? 0) > total;
  });

  const teamLine = team[view];
  const competitionName = view === 'cup' ? cupName : view === 'all' ? 'all competitions' : VIEW_LABELS.find(tab => tab.key === view)!.label;
  const headerBtn = (k: SortKey, label: string) => (
    <button
      onClick={() => setSortKey(k)}
      className={cn('text-center font-bold uppercase tracking-wide', sortKey === k ? 'text-primary' : 'text-muted-foreground hover:text-foreground')}
    >
      {label}
    </button>
  );

  /* Round 1311: a board open is the whole screen under the hub's back button: nothing stacks under it. */
  if (board !== null) {
    return (
      <CmHost hold={hold}>
        <div ref={boardRef} data-cm-stats-board tabIndex={board === 'goals' ? -1 : undefined}
          role={board === 'goals' ? 'region' : undefined} aria-label={board === 'goals' ? 'Top scorers' : undefined}>
          <LeagueLeadersCard career={career} board={board} onBoard={onBoard} />
        </div>
      </CmHost>
    );
  }

  return (
    <div ref={statsRef} className="space-y-2">
      {/* Competition filter */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {/* Round 832: a league with no domestic cup has no cup tab. */}
        {VIEW_LABELS.filter(v => (v.key !== 'ucl' || inEurope) && (v.key !== 'cup' || cupName !== null) && (v.key !== 'other' || superCups) && (v.key !== 'uel' || europaLeague)).map(v => (
          <button
            key={v.key}
            onClick={() => setView(v.key)}
            className={cn(
              'shrink-0 px-2.5 py-1 rounded-full border text-[10px] font-bold transition-all',
              view === v.key
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card border-border text-muted-foreground hover:border-primary',
            )}
          >
            {v.key === 'cup' ? cupName : v.label}
          </button>
        ))}
      </div>

      {/* Round 1311: the league leaders, above the award races, on the views a league board belongs to. */}
      {(view === 'all' || view === 'league') && <LeagueLeadersCard career={career} board={null} onBoard={onBoard} />}

      {/* Round 165: the award races, on the All comps view where they live. */}
      {view === 'all' && <AwardRacesCard career={career} />}

      {/* Team record in this view */}
      <div className="bg-card border border-border rounded-2xl p-3">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">
          📊 {career.clubName} · {competitionName}
        </div>
        {teamLine.p === 0 ? (
          <p className="text-xs text-muted-foreground">No matches in this competition yet this season.</p>
        ) : (
          <div className="grid grid-cols-5 gap-2 text-center">
            <div><div className="text-sm font-bold font-display text-foreground">{teamLine.p}</div><div className="text-[9px] text-muted-foreground">Played</div></div>
            <div><div className="text-sm font-bold font-display text-emerald-400">{teamLine.w}W {teamLine.d}D {teamLine.l}L</div><div className="text-[9px] text-muted-foreground">Record</div></div>
            <div><div className="text-sm font-bold font-display text-foreground">{teamLine.gf}</div><div className="text-[9px] text-muted-foreground">Scored</div></div>
            <div><div className="text-sm font-bold font-display text-foreground">{teamLine.ga}</div><div className="text-[9px] text-muted-foreground">Conceded</div></div>
            <div><div className={cn('text-sm font-bold font-display', teamLine.gf - teamLine.ga > 0 ? 'text-emerald-400' : teamLine.gf - teamLine.ga < 0 ? 'text-red-400' : 'text-foreground')}>{teamLine.gf - teamLine.ga > 0 ? '+' : ''}{teamLine.gf - teamLine.ga}</div><div className="text-[9px] text-muted-foreground">Diff</div></div>
          </div>
        )}
      </div>

      {/* Leaders */}
      {played.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {topScorer && topScorer.goals > 0 && (
            <div role="group" aria-label={`Squad top scorer in ${competitionName}`} className="bg-card border border-border rounded-xl p-2">
              <div className="text-[9px] text-muted-foreground uppercase tracking-wider">⚽ Squad top scorer</div>
              <div className="text-xs font-bold text-foreground truncate">{topScorer.p.name}</div>
              <div className="text-[10px] text-muted-foreground">{topScorer.goals} goal{topScorer.goals === 1 ? '' : 's'}</div>
            </div>
          )}
          {topAssister && topAssister.assists > 0 && (
            <div className="bg-card border border-border rounded-xl p-2">
              <div className="text-[9px] text-muted-foreground uppercase tracking-wider">🅰️ Most assists</div>
              <div className="text-xs font-bold text-foreground truncate">{topAssister.p.name}</div>
              <div className="text-[10px] text-muted-foreground">{topAssister.assists} assist{topAssister.assists === 1 ? '' : 's'}</div>
            </div>
          )}
          {bestRated && (
            <div className="bg-card border border-border rounded-xl p-2">
              <div className="text-[9px] text-muted-foreground uppercase tracking-wider">⭐ Best rated</div>
              <div className="text-xs font-bold text-foreground truncate">{bestRated.p.name}</div>
              <div className="text-[10px] text-muted-foreground">{avg(bestRated).toFixed(2)} avg, {bestRated.apps} apps</div>
            </div>
          )}
          {mostBooked && mostBooked.yellows + mostBooked.reds > 0 && (
            <div className="bg-card border border-border rounded-xl p-2">
              <div className="text-[9px] text-muted-foreground uppercase tracking-wider">🟨 Most carded</div>
              <div className="text-xs font-bold text-foreground truncate">{mostBooked.p.name}</div>
              <div className="text-[10px] text-muted-foreground">{mostBooked.yellows}Y {mostBooked.reds}R</div>
            </div>
          )}
        </div>
      )}

      {/* Full table */}
      <div className="bg-card border border-border rounded-2xl p-3">
        <div className={cn('flex items-center justify-between gap-2 mb-1.5', career.competitionStarts && 'flex-wrap')}>
          <div className={cn('text-[10px] text-muted-foreground uppercase tracking-wider', career.competitionStarts && 'basis-full')}>Every player · tap a column to sort</div>
          {career.competitionStarts && (
            <button type="button" aria-pressed={sortKey === 'starts'} onClick={() => setSortKey('starts')}
              className={cn('min-h-11 grow rounded-lg border px-2 text-xs font-bold', sortKey === 'starts' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border')}>
              Sort by starts
            </button>
          )}
          {career.competitionMinutes && (
            <button type="button" aria-pressed={sortKey === 'minutes'} onClick={() => setSortKey('minutes')}
              className={cn('min-h-11 shrink-0 rounded-lg border px-3 text-xs font-bold', career.competitionStarts && 'grow', sortKey === 'minutes' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border')}>
              Sort by minutes
            </button>
          )}
        </div>
        {career.competitionMinutes && <p className="mb-2 text-[11px] text-muted-foreground">Extra time counts. Stoppage time doesn’t.</p>}
        <div className="grid grid-cols-[1fr_2rem_1.6rem_1.6rem_1.6rem_1.6rem_2.4rem] gap-x-1 text-[10px] pb-1 border-b border-border/60">
          <span className="text-muted-foreground uppercase tracking-wide">Player</span>
          {headerBtn('apps', 'Apps')}
          {headerBtn('goals', 'G')}
          {headerBtn('assists', 'A')}
          {headerBtn('cards', 'Y/R')}
          <span className="text-center font-bold uppercase tracking-wide text-muted-foreground">CS</span>
          {headerBtn('rating', 'Avg')}
        </div>
        {lines.map(l => (
          <div key={l.p.id} className="grid grid-cols-[1fr_2rem_1.6rem_1.6rem_1.6rem_1.6rem_2.4rem] gap-x-1 items-center text-xs py-1 border-b border-border/30 last:border-0">
            <span className={cn('min-w-0 text-foreground', career.competitionMinutes ? 'break-words' : 'truncate')}>
              {l.p.name} <span className="text-[9px] text-muted-foreground">{l.p.position}</span>
            </span>
            <span className="text-center text-muted-foreground">{l.apps}</span>
            <span className={cn('text-center', l.goals > 0 ? 'text-foreground font-semibold' : 'text-muted-foreground')}>{l.goals}</span>
            <span className={cn('text-center', l.assists > 0 ? 'text-foreground font-semibold' : 'text-muted-foreground')}>{l.assists}</span>
            <span className="text-center text-muted-foreground">{l.yellows}{l.reds > 0 ? `/${l.reds}` : ''}</span>
            <span className="text-center text-muted-foreground">{view === 'all' ? (l.p.cleanSheets ?? 0) : '·'}</span>
            <span className={cn('text-right font-bold', avg(l) >= 7.2 ? 'text-emerald-400' : avg(l) > 0 ? 'text-foreground' : 'text-muted-foreground')}>
              {l.apps > 0 ? avg(l).toFixed(2) : '·'}
            </span>
            {(l.minutes !== undefined || l.starts !== undefined) && (
              <span className="col-span-full flex flex-wrap gap-x-2 text-[11px] font-medium text-muted-foreground tabular-nums">
                {l.minutes !== undefined && (
                  <span data-cm-minutes={l.p.id}>{l.minutes === null ? 'No time data' : `${l.minutes} min`}</span>
                )}
                {l.starts !== undefined && l.apps > 0 && (
                  <span data-cm-starts={l.p.id}>
                    {l.starts === null ? 'Starts unavailable' : `${l.starts} ${l.starts === 1 ? 'start' : 'starts'} · ${l.apps - l.starts} off the bench`}
                  </span>
                )}
              </span>
            )}
          </div>
        ))}
      </div>

      {splitsPartial && view !== 'all' && (
        <p className="text-[9px] text-muted-foreground px-1">
          Competition splits count from this update forward. The All comps view has the full season.
        </p>
      )}
    </div>
  );
}

export default StatsScreen;
