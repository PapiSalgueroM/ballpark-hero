/**
 * Round 1311: Club Manager's league leaders. Since Round 1229 the save keeps a league book (every rival
 * goal of the league season to a named man, with assists and clean sheets) and Round 1306 built its pure
 * reader. This card prints it on the Stats screen: three small tiles (Top scorers, Assists, Clean sheets)
 * that open with the league's top ten and a back button, an honest line when a league's squad data is
 * thin or the book started late, and a "?" with the rules and a worked example computed from the very
 * rule the book deals by (dealShares over leagueBookRules), never typed.
 *
 * Everything comes through the engine's one door, leagueBoardsOf, which reads and never writes. A board
 * open is drawn alone: StatsScreen hides everything else while `board` is set, and Back puts the tiles
 * back where they were.
 */
import { WorldCoachHonour } from '@/components/club-manager/WorldCoachHonour';
import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, HelpCircle, Search, X } from 'lucide-react';
import { clubPlayerSearch } from '@/lib/clubPlayerSearch';
import { cn } from '@/lib/utils';
import { REAL_LEAGUES, careerLeagueOf, leagueBoardsOf, leagueBookRules, leagueGoldenBootOf } from '@/lib/clubManager';
import type { CareerState, LeagueGoldenBoot, SeasonRecord } from '@/lib/clubManager';
import { AWARD_FLOOR, BOARD_ROWS, BOOK_FULL_SHARE, TEAMS_KEPT, bestOfMine, isLeagueGoldenBootDecision, leaders, leagueGoalRows, type BoardKind, type BoardMan, type LeagueGoalEntry } from '@/lib/clubManagerLeagueBoards';
import { dealShares, type BookMan } from '@/lib/clubManagerLeagueBook';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';
import { CmCardLink, mineCard } from '@/components/club-manager/CmCardLink';
import { ClubSeasonHonour, CupScorerHonour, LeagueCoachHonour, SeasonHonoursCard } from '@/components/club-manager/SeasonHonoursCard';
import { BallonDorShortlist } from '@/components/club-manager/BallonDorShortlist';

/** A board of the card: one of the three, or the past winners. */
export type LeadersBoard = BoardKind | 'past';

const KINDS: { kind: BoardKind; label: string; icon: string }[] = [
  { kind: 'goals', label: 'Top scorers', icon: '⚽' },
  { kind: 'assists', label: 'Assists', icon: '🅰️' },
  { kind: 'sheets', label: 'Clean sheets', icon: '🧤' },
];

/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const s = teen ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return `${n}${s}`;
}

/** The side of the worked example: roles and ratings only, never a real man. */
export const EXAMPLE_ELEVEN: readonly { role: string; man: BookMan }[] = [
  { role: 'striker', man: { n: 'striker', p: 'ST', r: 84 } },
  { role: 'winger', man: { n: 'winger', p: 'RW', r: 80 } },
  { role: 'number ten', man: { n: 'ten', p: 'CAM', r: 78 } },
  { role: 'central midfielder', man: { n: 'cm one', p: 'CM', r: 76 } },
  { role: 'central midfielder', man: { n: 'cm two', p: 'CM', r: 75 } },
  { role: 'holder', man: { n: 'holder', p: 'CDM', r: 74 } },
  { role: 'back four', man: { n: 'right back', p: 'RB', r: 75 } },
  { role: 'back four', man: { n: 'centre back one', p: 'CB', r: 74 } },
  { role: 'back four', man: { n: 'centre back two', p: 'CB', r: 74 } },
  { role: 'back four', man: { n: 'left back', p: 'LB', r: 73 } },
  { role: 'keeper', man: { n: 'keeper', p: 'GK', r: 72 } },
];

const per100 = (x: number): number => Math.round(x * 100);

/** The worked example's numbers, in a hundred of the side's goals, from the rule the book deals by. */
export function exampleNumbers(): { men: { name: string; role: string; n: number; setPieces: number }[]; backFour: number; ownGoals: number; pen: number; fk: number; assistInTen: number } {
  const rules = leagueBookRules();
  const { men, ownGoals } = dealShares(EXAMPLE_ELEVEN.map(e => e.man), rules);
  const roleOf = new Map(EXAMPLE_ELEVEN.map(e => [e.man.n, e.role]));
  const rows = men.map(m => ({ name: m.man.n, role: roleOf.get(m.man.n) ?? '', n: per100(m.share), setPieces: per100(m.setPieces) }));
  const backFour = per100(men.filter(m => roleOf.get(m.man.n) === 'back four').reduce((s, m) => s + m.share, 0));
  return { men: rows.filter(r => r.role !== 'back four'), backFour, ownGoals: per100(ownGoals), pen: per100(rules.pen), fk: per100(rules.fk), assistInTen: Math.round(rules.assist * 10) };
}

/** The "?" of the card: how the boards are counted, and one worked example. */
function LeadersRules() {
  const ex = useMemo(() => exampleNumbers(), []);
  const ratings = (role: string) => EXAMPLE_ELEVEN.filter(e => e.role === role).map(e => e.man.r);
  const backs = ratings('back four');
  const mids = ratings('central midfielder');
  const parts = ex.men.map((m, i) => {
    const taker = m.setPieces > 0 ? ` (${m.setPieces} of them from the spot or a free kick, as the taker)` : '';
    const who = m.role === 'central midfielder' && ex.men.findIndex(o => o.role === m.role) !== i ? 'the other central midfielder' : `the ${m.role}`;
    return `${who} ${m.n}${taker}`;
  });
  return (
    <div data-cm-leaders-rules className="rounded-lg bg-muted p-3 space-y-2 text-[11px] leading-relaxed text-foreground">
      <p>Every goal another club in your league scores goes to one of its eleven, shared out by position and rating, the same rule your own squad's goals follow. A penalty ({ex.pen} goals in 100) or a direct free kick ({ex.fk} in 100) goes to the side's taker, its most dangerous outfield man. About {ex.ownGoals} goals in 100 are own goals and count for nobody, and {ex.assistInTen} open play goals in 10 have an assist.</p>
      <p data-cm-leaders-example>Worked example: a side with a striker on {ratings('striker')[0]}, a winger on {ratings('winger')[0]}, a number ten on {ratings('number ten')[0]}, central midfielders on {mids.join(' and ')}, a holder on {ratings('holder')[0]} and a back four on {Math.min(...backs)} to {Math.max(...backs)}. Of every 100 goals it scores, {parts.join(', ')}, and the back four {ex.backFour} between them. About {ex.ownGoals} are own goals.</p>
      <p>Your own players are counted off their own league lines. A man you sign in mid season starts from nought here, and what he scored for his old club stays in that club's total. If a player leaves, the numbers he earned for your club stay with that club. Separate club rows can appear when the records cannot link the two spells.</p>
      <p>The Clean sheets board is the keepers': one for every league match his side keeps everybody out.</p>
      <p data-cm-leaders-awards>The league Golden Boot is provisional until the season ends. Only league goals count. When the full counts are known, a goals tie follows the board order by assists, then by name, club and position. The award stays unconfirmed if missing goals could change the winner. A confirmed winner can have an <strong>at least</strong> tally when the records prove who won but leave their final total open.</p>
      <p>Most assists, most clean sheets and the team of the season need a book of the whole season with at least {AWARD_FLOOR} in 100 of the other clubs' goals on record. The team uses a 4-4-2 picked on goals and assists, with clean sheets for the keeper.</p>
      <p>Where the data on a squad is thin, the goals of the places it does not cover count for the club and no name. A save that had no book when its season began starts one at its next league match, and the boards count from that round for everybody.</p>
    </div>
  );
}

const nameClass = (m: BoardMan) => cn('font-bold', m.mine ? 'text-primary' : 'text-foreground');

const stepButton = 'inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-3 rounded-lg border border-border text-xs disabled:opacity-40';

const bootReasons: Record<Extract<LeagueGoldenBoot, { status: 'unconfirmed' }>['reason'], string> = {
  'incomplete-book': 'The league scorer records do not cover the full season.',
  unreconciled: 'The scorer records do not match the league results.',
  'possible-challenger': 'Goals without a player credit could change who wins.',
  'season-incomplete': 'Some league fixtures are still unplayed.',
};

const bootLabels: Record<LeagueGoldenBoot['status'], string> = {
  provisional: 'Provisional league Golden Boot leader',
  confirmed: 'League Golden Boot winner',
  unconfirmed: 'League Golden Boot unconfirmed',
  'no-goals': 'No league Golden Boot this season',
};

export function LeagueGoldenBootLine({ boot, edition }: { boot: LeagueGoldenBoot; edition?: string }) {
  if (boot?.status !== 'provisional' && !isLeagueGoldenBootDecision(boot)) boot = { status: 'unconfirmed', reason: 'unreconciled' };
  const leader = boot.status === 'provisional' && boot.leader && boot.leader[2] > 0 ? boot.leader : undefined;
  const row = boot.status === 'confirmed' ? boot.winner : leader;
  const label = boot.status === 'provisional' && !leader ? 'League Golden Boot race' : bootLabels[boot.status];
  const countPrefix = boot.status === 'confirmed' && !boot.exact ? 'at least ' : boot.status === 'provisional' && boot.estimated ? 'Estimated ' : '';
  return (
    <section aria-label={edition ? `League Golden Boot in ${edition}` : 'League Golden Boot'} data-cm-league-golden-boot={boot.status}
      data-cm-league-golden-boot-reason={boot.status === 'unconfirmed' ? boot.reason : undefined}
      className="space-y-0.5 text-left">
      {edition && <p className="break-words text-xs text-muted-foreground">{edition}</p>}
      <p className="text-xs font-bold text-foreground">👟 {label}</p>
      {row && (
        <p className="break-words text-xs text-foreground">
          <strong className={(row[3] & 2) !== 0 ? 'text-primary' : undefined}>{row[0]}</strong>
          {(row[3] & 1) !== 0 && <MadeUpTag className="ml-1" />}
          {' · '}{row[1]}{' · '}{countPrefix}{row[2]} league {row[2] === 1 ? 'goal' : 'goals'}
        </p>
      )}
      {boot.status === 'provisional' && !row && <p className="text-xs text-muted-foreground">No league scoring leader is recorded yet.</p>}
      {boot.status === 'unconfirmed' && <p className="text-xs text-muted-foreground">{bootReasons[boot.reason]}</p>}
      {boot.status === 'no-goals' && <p className="text-xs text-muted-foreground">No league goals were credited to a player.</p>}
    </section>
  );
}

/** Round 1311: the past winners, one season at a time, newest first, read from the save's own records. */
function PastWinners({ career, onBack }: { career: CareerState; onBack: () => void }) {
  const seasons = useMemo(() => {
    type UnreviewedBoot = NonNullable<CareerState['unreviewedLeagueGoldenBoot']>[number];
    type AwardRecord = Pick<SeasonRecord, 'season' | 'club'> & Partial<SeasonRecord> & {
      domesticAwardClub?: string; uclAwardClub?: string; unreviewedBoots?: UnreviewedBoot[];
    };
    const reviewed = career.history.filter(h => h.awards || h.leagueGoldenBoot || h.ballonDor || h.leagueCoachAward || h.worldCoachAward || h.clubSeasonAward
      || h.uclScorerAward?.length || h.uelScorerAward?.length || h.domesticScorerAward?.winners?.length);
    const records = new Map<number, AwardRecord>(reviewed.map(rec => [rec.season, rec]));
    for (const receipt of Array.isArray(career.unreviewedLeagueGoldenBoot) ? career.unreviewedLeagueGoldenBoot : []) {
      if (!receipt || !Number.isSafeInteger(receipt.season) || typeof receipt.club !== 'string' || typeof receipt.leagueId !== 'string') continue;
      const { season, club, leagueId } = receipt;
      const rec = records.get(season) ?? { season, club };
      if ((rec.leagueGoldenBoot && rec.leagueId === leagueId) || rec.unreviewedBoots?.some(boot => boot.leagueId === leagueId)) continue;
      records.set(season, { ...rec, unreviewedBoots: [...(rec.unreviewedBoots ?? []), receipt] });
    }
    for (const { season, club, award } of Array.isArray(career.unreviewedDomesticScorerAwards) ? career.unreviewedDomesticScorerAwards : []) {
      const rec = records.get(season) ?? { season, club };
      if (!rec.domesticScorerAward) records.set(season, { ...rec, domesticScorerAward: award, domesticAwardClub: club });
    }
    for (const { season, club, winners } of Array.isArray(career.unreviewedUclScorerAwards) ? career.unreviewedUclScorerAwards : []) {
      const rec = records.get(season) ?? { season, club };
      if (!rec.uclScorerAward?.length) records.set(season, { ...rec, uclScorerAward: winners, uclAwardClub: club });
    }
    for (const { season, club, winners } of Array.isArray(career.unreviewedUelScorerAwards) ? career.unreviewedUelScorerAwards : []) {
      const rec = records.get(season) ?? { season, club };
      if (!rec.uelScorerAward?.length) records.set(season, { ...rec, uelScorerAward: winners, uelScorerClub: club });
    }
    return [...records.values()].sort((a, b) => b.season - a.season);
  }, [career.history, career.unreviewedLeagueGoldenBoot, career.unreviewedDomesticScorerAwards, career.unreviewedUclScorerAwards, career.unreviewedUelScorerAwards]);
  const [at, setAt] = useState(0);
  const i = Math.min(at, Math.max(0, seasons.length - 1));
  const rec = seasons[i];
  const aw = rec?.awards;
  /* The record keeps the league it was played in (review-read m11): a manager who went up, down or to a
     new job can tell whose winners these are. A record without one prints as before. */
  const leagueName = rec?.leagueId ? REAL_LEAGUES.find(l => l.id === rec.leagueId)?.name ?? null : null;
  return (
    <div data-cm-leaders data-cm-board="past" className="bg-card border border-border rounded-2xl p-3 space-y-2">
      <button type="button" onClick={onBack} data-cm-leaders-back
        className="inline-flex items-center gap-1 min-h-[44px] min-w-[44px] pr-2 text-xs text-muted-foreground hover:text-foreground">
        <ChevronLeft className="w-3.5 h-3.5" /> Stats
      </button>
      <div className="text-sm font-bold text-foreground">🏅 Past winners</div>
      {!rec
        ? <p className="text-xs text-muted-foreground">No season awards are saved yet.</p>
        : (
          <div data-cm-past-season={rec.season} className="space-y-1">
            <div className="text-xs text-muted-foreground">Season {rec.season} · {rec.club}{leagueName && <span data-cm-past-league> · {leagueName}</span>}</div>
            {rec.leagueGoldenBoot && <LeagueGoldenBootLine boot={rec.leagueGoldenBoot} />}
            {rec.unreviewedBoots?.map(({ club, leagueId, award }) => {
              const league = REAL_LEAGUES.find(l => l.id === leagueId);
              return <LeagueGoldenBootLine key={leagueId} boot={award} edition={league ? `${league.name} · ${club}` : club} />;
            })}
            {aw && <SeasonHonoursCard awards={rec.leagueGoldenBoot ? { ...aw, boot: undefined } : aw}
              recent={career.history.filter(h => h.awards && h.season > rec.season).length < TEAMS_KEPT} />}
            <CupScorerHonour award={rec.uclScorerAward} myClub={rec.uclAwardClub ?? rec.club} competition="Champions League" scope="ucl" />
            <CupScorerHonour award={rec.uelScorerAward} myClub={rec.uelScorerClub ?? rec.club} competition="Europa League" scope="uel" />
            {rec.domesticScorerAward && <CupScorerHonour award={rec.domesticScorerAward.winners} myClub={rec.domesticAwardClub ?? rec.club}
              competition={rec.domesticScorerAward.competition} scope="cup" />}
            {aw && aw.cov < BOOK_FULL_SHARE && <p className="text-[9px] text-yellow-500/80">The data covered only part of that league: {aw.cov} in 100 of the other clubs' goals had a name on them.</p>}
            {rec.ballonDor && <p className="text-sm">Ballon d'Or: <strong>{rec.ballonDor.name}</strong> ({rec.ballonDor.club})</p>}
            {!!rec.ballonDorShortlist?.length && <BallonDorShortlist key={rec.season} rows={rec.ballonDorShortlist} />}
            {rec.ballonDor && !rec.ballonDorShortlist?.length && (
              <p className="text-xs text-muted-foreground">Shortlists are kept for the five most recent seasons.</p>
            )}
            {rec.worldCoachAward && <WorldCoachHonour award={rec.worldCoachAward} />}
            {rec.leagueCoachAward && <LeagueCoachHonour award={rec.leagueCoachAward} />}
            {rec.clubSeasonAward && <ClubSeasonHonour key={`club-${rec.season}`} award={rec.clubSeasonAward} />}
          </div>
        )}
      {seasons.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button type="button" data-cm-past-step="newer" disabled={i === 0} onClick={() => setAt(i - 1)} className={stepButton}>
            <ChevronLeft className="w-3.5 h-3.5" /> Newer
          </button>
          <span data-cm-past-count className="text-[10px] text-muted-foreground">{i + 1} of {seasons.length}</span>
          <button type="button" data-cm-past-step="older" disabled={i === seasons.length - 1} onClick={() => setAt(i + 1)} className={stepButton}>
            Older <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

interface CardProps {
  career: CareerState;
  board: LeadersBoard | null;
  onBoard: (board: LeadersBoard | null) => void;
}

/** Round 1311: the league leaders, tiles or one board. */
export function LeagueLeadersCard({ career, board, onBoard }: CardProps) {
  const [help, setHelp] = useState(false);
  const [goalView, setGoalView] = useState<'league' | 'squad'>('league');
  const [goalPage, setGoalPage] = useState(0);
  const [goalQuery, setGoalQuery] = useState('');
  const searchField = useRef<HTMLInputElement>(null);
  const filterGoals = (query: string) => {
    setGoalQuery(query);
    setGoalPage(0);
  };
  const changeGoalView = (next: typeof goalView) => {
    if (next === goalView) return;
    setGoalView(next);
    setGoalPage(0);
  };
  const lb = useMemo(() => leagueBoardsOf(career), [career]);
  const goalRows = useMemo(() => lb && board === 'goals' ? leagueGoalRows(lb.input) : null, [lb, board]);
  // Keep each official place and squad ID. Filtering before ranking would
  // give every exact name search the Golden Boot leader's place.
  const matches = useMemo(() => {
    if (!goalRows) return null;
    const lookup = clubPlayerSearch(goalQuery);
    if (!lookup.active) return null;
    const match = ({ man }: LeagueGoalEntry) => lookup.matches(man.name, man.club);
    const squad = goalRows.squad.filter(match);
    return { league: goalRows.league.filter(match), squad, unranked: squad.filter(row => row.place === null).length };
  }, [goalRows, goalQuery]);
  const boot = useMemo(() => board === 'goals' ? leagueGoldenBootOf(career, lb) : undefined, [career, lb, board]);
  const tops = useMemo(() => (lb ? Object.fromEntries(KINDS.map(k => [k.kind, leaders(lb.input, k.kind)])) as Record<BoardKind, BoardMan[]> : null), [lb]);
  const leagueName = careerLeagueOf(career).name;
  const leagueLeft = career.calendar.slice(career.week).some(e => e.type === 'league');
  const header = (
    <div className="flex items-center justify-between gap-2">
      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">🏆 League leaders · {leagueName}</div>
      <button type="button" aria-label="How the league leaders work" aria-expanded={help} onClick={() => setHelp(!help)} data-cm-leaders-help
        className="shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-border text-muted-foreground hover:text-foreground">
        <HelpCircle className="w-4 h-4" />
      </button>
    </div>
  );
  const lines = lb && (
    <>
      {lb.from !== null && <p data-cm-leaders-late className="text-[10px] text-muted-foreground">Counting from round {lb.from + 1}. Everything before that is off these boards, your players too.</p>}
      {lb.share < BOOK_FULL_SHARE && <p data-cm-leaders-thin className="text-[9px] text-yellow-500/80">The data covers only part of this league: {lb.share} in 100 of the other clubs' goals have a name on them. The rest count for the club and nobody else.</p>}
    </>
  );
  const card = 'bg-card border border-border rounded-2xl p-3 space-y-2';
  const closeBoard = () => {
    if (board === 'goals') {
      setGoalView('league');
      filterGoals('');
    }
    onBoard(null);
  };
  /* A board asked for on a save whose book went away underneath it still offers the way back. */
  const backRow = board !== null && (
    <button type="button" onClick={closeBoard} data-cm-leaders-back
      className="inline-flex items-center gap-1 min-h-[44px] min-w-[44px] pr-2 text-xs text-muted-foreground hover:text-foreground">
      <ChevronLeft className="w-3.5 h-3.5" /> Stats
    </button>
  );
  /* E. The past winners, whatever this season's book holds. */
  if (board === 'past') return <PastWinners career={career} onBack={() => onBoard(null)} />;
  const hasPast = (Array.isArray(career.unreviewedDomesticScorerAwards) && career.unreviewedDomesticScorerAwards.length > 0)
    || (Array.isArray(career.unreviewedUclScorerAwards) && career.unreviewedUclScorerAwards.length > 0)
    || (Array.isArray(career.unreviewedUelScorerAwards) && career.unreviewedUelScorerAwards.length > 0)
    || (Array.isArray(career.unreviewedLeagueGoldenBoot) && career.unreviewedLeagueGoldenBoot.length > 0)
    || career.history.some(h => h.awards || h.leagueGoldenBoot || h.ballonDor || h.leagueCoachAward || h.worldCoachAward || h.uclScorerAward?.length || h.uelScorerAward?.length
      || h.domesticScorerAward?.winners?.length);
  const pastTile = hasPast && (
    <button type="button" data-cm-leaders-tile="past" onClick={() => onBoard('past')}
      className="min-h-[44px] w-full rounded-xl border border-border bg-background/40 px-2.5 py-2 text-left hover:border-primary">
      <div className="text-[9px] text-muted-foreground uppercase tracking-wider">🏅 Past winners</div>
      <div className="text-xs text-muted-foreground">Each season's winners, and the team of the season for the last five</div>
    </button>
  );
  /* A. No book this season (or one the next match week will replace). */
  if (!lb || !tops) {
    return (
      <div data-cm-leaders data-cm-leaders-empty="nobook" className={card}>
        {backRow}
        {header}
        {help && <LeadersRules />}
        {boot && <LeagueGoldenBootLine boot={boot} />}
        <p className="text-xs text-muted-foreground">{leagueLeft
          ? 'No league book for this season yet. It starts with your next league match and counts from there.'
          : 'No league book for this season, and no league match is left. A new book opens next season.'}</p>
        {pastTile}
      </div>
    );
  }
  const noLeaders = KINDS.every(k => tops[k.kind].length === 0);
  /* One board, drawn alone, with a back button. */
  const open = KINDS.find(k => k.kind === board);
  if (open && (!noLeaders || goalRows)) {
    const squadView = goalRows !== null && goalView === 'squad';
    const scorerList = (matches ?? goalRows)?.[goalView];
    const goalCount = scorerList?.length ?? 0;
    const lastPage = Math.max(0, Math.ceil(goalCount / BOARD_ROWS) - 1);
    const page = Math.min(goalPage, lastPage);
    const start = page * BOARD_ROWS;
    const rows: LeagueGoalEntry[] = scorerList
      ? scorerList.slice(start, start + BOARD_ROWS)
      : tops[open.kind].map((man, i) => ({ man, place: i + 1 }));
    const best = matches || squadView || (goalRows && page !== 0) || rows.some(({ man }) => man.mine) ? null : bestOfMine(lb.input, open.kind);
    const squadById = new Map(career.squad.map(p => [p.id, p]));
    const squadNames = goalRows ? new Set(career.squad.map(p => p.name)) : null;
    return (
      <div data-cm-leaders data-cm-board={open.kind} data-cm-goal-view={goalRows ? goalView : undefined} className={card}>
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={closeBoard} data-cm-leaders-back
            className="inline-flex items-center gap-1 min-h-[44px] min-w-[44px] pr-2 text-xs text-muted-foreground hover:text-foreground">
            <ChevronLeft className="w-3.5 h-3.5" /> Stats
          </button>
          <button type="button" aria-label="How the league leaders work" aria-expanded={help} onClick={() => setHelp(!help)} data-cm-leaders-help
            className="shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-border text-muted-foreground hover:text-foreground">
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
        <div>
          <div className="text-sm font-bold text-foreground">{open.icon} {open.label}</div>
          <div className="text-[10px] text-muted-foreground">{leagueName}</div>
        </div>
        {help && <LeadersRules />}
        {boot && <LeagueGoldenBootLine boot={boot} />}
        {goalRows && (
          <>
            <p className="text-xs text-muted-foreground">Cup and European goals do not count toward league rank.</p>
            <div role="group" aria-label="Scorer view" className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={!squadView} onClick={() => changeGoalView('league')}
                className={cn(stepButton, !squadView && 'border-primary text-primary')}>League table</button>
              <button type="button" aria-pressed={squadView} onClick={() => changeGoalView('squad')}
                className={cn(stepButton, squadView && 'border-primary text-primary')}>My squad</button>
            </div>
            <div className="flex min-h-11 items-center rounded-xl border border-border bg-background pl-3 focus-within:border-primary">
              <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input ref={searchField} type="search" aria-label="Find a player or club" placeholder="Find a player or club"
                value={goalQuery} onChange={event => filterGoals(event.currentTarget.value)}
                className="min-h-11 min-w-0 flex-1 bg-transparent px-2 text-base outline-none [&::-webkit-search-cancel-button]:hidden" />
              {goalQuery && <button type="button" aria-label="Clear scorer search"
                onClick={() => { filterGoals(''); searchField.current?.focus(); }}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-foreground">
                <X aria-hidden="true" className="h-4 w-4" />
              </button>}
            </div>
            {matches && <>
              <p role="status" className="text-xs text-muted-foreground">
                {goalCount ? `${goalCount} ${goalCount === 1 ? 'match' : 'matches'} · Original league ranks shown`
                  : squadView ? 'No matching players in your current squad.' : 'No matching scorers in the recorded league games.'}
              </p>
              {!squadView && matches.unranked > 0 && <button type="button"
                onClick={() => { changeGoalView('squad'); searchField.current?.focus(); }}
                className="min-h-11 w-full rounded-xl bg-primary/10 px-3 py-2 text-left text-sm text-primary">
                {matches.unranked === 1 ? '1 matching squad player has' : `${matches.unranked} matching squad players have`} no ranked goals. View squad totals
              </button>}
            </>}
            {lastPage > 0 && (
              <div role="group" aria-label="Scorer pages" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                <button type="button" onClick={() => setGoalPage(page - 1)} disabled={page === 0} className={stepButton}>
                  <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /> Earlier
                </button>
                <span role="status" className="text-center text-xs text-muted-foreground">Showing {start + 1} to {start + rows.length} of {goalCount}</span>
                <button type="button" onClick={() => setGoalPage(page + 1)} disabled={page === lastPage} className={stepButton}>
                  Next <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            )}
          </>
        )}
        {rows.length === 0
          ? !matches && <p className="text-xs text-muted-foreground">{squadView ? 'No squad players are on record.' : 'Nobody on this board yet.'}</p>
          : <ol start={goalRows && !squadView ? start + 1 : undefined} className="space-y-0.5">
            {rows.map(({ man: m, place, squadPlayerId }) => {
              const player = squadPlayerId ? squadById.get(squadPlayerId) : undefined;
              const fullLeague = player?.comp?.league?.goals;
              const allGoals = player?.seasonGoals;
              const showFullLeague = squadView && lb.from !== null && fullLeague !== undefined && fullLeague !== m.n;
              const otherGoals = player && (squadView || matches) ? ([
                ['cup', 'Cup'], ['ucl', 'Champions League'], ['uel', 'Europa League'], ['other', 'Other'],
              ] as const).flatMap(([key, name]) => {
                const n = player.comp?.[key]?.goals;
                return n && n > 0 ? [`${name} ${n}`] : [];
              }) : [];
              const mine = player ? { k: 'mine' as const, id: player.id } : goalRows ? null : mineCard(career.squad, m.name, m.pos);
              const rival = squadNames?.has(m.name) ? null : { k: 'man' as const, name: m.name, pos: m.pos, club: m.club };
              const playerCard = m.departed ? null : m.mine ? mine : rival;
              return (
                <li key={squadPlayerId ?? `${m.name}|${m.club}|${m.pos}|${place}`} value={place ?? undefined} data-cm-board-row data-mine={m.mine ? '' : undefined}
                  className={cn('flex items-center gap-2 text-xs py-1 border-b border-border/30 last:border-0', m.mine && 'bg-primary/5 rounded')}>
                  <CmCardLink card={playerCard} className="flex w-full min-w-0 min-h-[44px] items-center gap-2 text-left">
                    <span data-cm-board-place className={cn('shrink-0 text-muted-foreground font-bold', squadView ? 'w-14' : 'min-w-5')}>{place ?? 'Unranked'}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1">
                        <span data-cm-board-name className={cn(nameClass(m), 'min-w-0 [overflow-wrap:anywhere]')}>{m.name}</span>
                        {m.gen && <MadeUpTag />}
                      </span>
                      <span data-cm-board-club className="block truncate text-[10px] text-muted-foreground">{m.club}</span>
                      {showFullLeague && (
                        <span className="block text-[10px] text-muted-foreground">{fullLeague} league {fullLeague === 1 ? 'goal' : 'goals'} this season</span>
                      )}
                      {showFullLeague && fullLeague > m.n && (
                        <span className="block text-[11px] text-muted-foreground">{fullLeague - m.n} before tracking began</span>
                      )}
                      {(squadView || matches) && allGoals !== undefined && allGoals !== (fullLeague ?? m.n) && (
                        <span className="block text-[10px] text-muted-foreground">{allGoals} in all competitions</span>
                      )}
                      {otherGoals.length > 0 && <span className="block text-[11px] text-muted-foreground">{otherGoals.join(' · ')}</span>}
                      {squadView && fullLeague === undefined && <span className="block text-[11px] text-muted-foreground">No league line recorded</span>}
                    </span>
                    <span className="shrink-0 text-right font-bold text-foreground">
                      <span data-cm-board-n>{m.n}</span>
                      {squadView && (m.n === 1 ? ' league goal' : ' league goals')}
                      {showFullLeague && <span className="block text-[10px] font-normal text-muted-foreground">on this board</span>}
                    </span>
                  </CmCardLink>
                </li>
              );
            })}
          </ol>}
        {best && <p data-cm-leaders-best className="text-[10px] text-muted-foreground">Your best: {ordinal(best.place)}, <span className={nameClass(best.man)}>{best.man.name}</span>, {best.man.n}</p>}
        {open.kind === 'sheets' && lb.keepers.have < lb.keepers.of && <p data-cm-leaders-keepers className="text-[10px] text-muted-foreground">Keepers of {lb.keepers.have} of the {lb.keepers.of} other clubs are on record.</p>}
        {lines}
      </div>
    );
  }
  /* Even before the first scorer, the goals board can show the squad's league lines. */
  return (
    <div data-cm-leaders data-cm-leaders-empty={noLeaders ? 'nogoals' : undefined} className={card}>
      {backRow}
      {header}
      {help && <LeadersRules />}
      {noLeaders && <p className="text-xs text-muted-foreground">The boards fill up with the first league goals.</p>}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
        {KINDS.filter(k => !noLeaders || k.kind === 'goals').map(k => {
          const top = tops[k.kind][0];
          return (
            <button key={k.kind} type="button" data-cm-leaders-tile={k.kind} onClick={() => onBoard(k.kind)}
              className="min-h-[44px] w-full rounded-xl border border-border bg-background/40 px-2.5 py-2 text-left hover:border-primary">
              <div className="text-[9px] text-muted-foreground uppercase tracking-wider">{k.icon} {k.label}</div>
              {top
                ? <div className="flex items-center gap-1.5 text-xs">
                  <span className={cn(nameClass(top), 'min-w-0 break-words')}>{top.name}</span>
                  {top.gen && <MadeUpTag />}
                  <span className="text-[10px] text-muted-foreground truncate min-w-0">{top.club}</span>
                  <span className="ml-auto shrink-0 font-bold text-foreground">{top.n}</span>
                </div>
                : <div className="text-xs text-muted-foreground">Nobody yet</div>}
            </button>
          );
        })}
        {pastTile}
      </div>
      {lines}
    </div>
  );
}

export default LeagueLeadersCard;
