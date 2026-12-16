/* Round 1048: the US careers' Season Center, the lazy entry a board loads
   only when a person presses "📺 Week by week" (or opens a season he already
   played). It is the mirror of soccer's binding of the shared viewer
   (src/components/soccer-career/SoccerSeasonCentre.tsx): the same Season
   Centre, the same core, a US sport's own words and numbers.

   It reads the career it is handed and writes nothing: the season shown is
   derived from the saved line by src/lib/season (the core, the US binding
   and the sport's number file, which this file loads through the board's
   own descriptor, so no sport is imported here). A season it cannot lay out
   game by game, or a year whose real length is not the one the view is
   built for, gets one honest tile instead of a guess. Its own error boundary
   keeps a render error inside the overlay; the host wraps the lazy mount in
   a second one, because a boundary inside this chunk cannot catch the chunk
   failing to load. */
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { UsCareerCore, UsCareerSeason, UsCareerSport } from '@/lib/usCareerSport';
import { deriveSeason, type DerivedGame, type DerivedSeason } from '@/lib/season/core';
import { buildUsSeason, usPlayoffPath, usSeasonKey, type UsPlayoffPath, type UsRow, type UsSeasonSource, type UsSeasonCtx } from '@/lib/season/us';
import { SeasonCentre, type CentreModel } from '@/components/season-centre/SeasonCentre';
import { CentreTile } from '@/components/season-centre/CentreTile';
import { MiniBasketballCourt } from '@/components/us-career/season/MiniBasketballCourt';
import MlbPlayoffReplay from '@/components/us-career/season/MlbPlayoffReplay';
import { buildMlbPlayoffReplay } from '@/lib/season/mlbPlayoffReplay';
import { readUsSeasonRating } from '@/lib/usInSeasonRating';
import type { ClockStageAt } from '@/components/season-centre/MatchClock';

export interface UsSeasonCentreProps {
  sport: UsCareerSport;
  career: UsCareerCore;
  row: UsCareerSeason;
  playoffsOnly?: boolean;
  onClose: () => void;
}

const EXIT = 'Back to your season';
const TITLE = 'Season Center';
const CANNOT = 'This season cannot be shown game by game.';

/** "beat the Denver Nuggets 4-2", "lost to another team". */
export function pathStepText(step: UsPlayoffPath['steps'][number], unnamed: string): string {
  const who = step.opp === unnamed ? unnamed : `the ${step.opp}`;
  return `${step.won ? 'beat' : 'lost to'} ${who}${step.score ? ` ${step.score}` : ''}`;
}

/** The viewer's model for one derived US season. */
export function buildUsModel(sport: UsCareerSport, bind: UsSeasonSource, career: UsCareerCore, row: UsRow, ctx: UsSeasonCtx, s: DerivedSeason, key: string, savedReplay = false): CentreModel {
  const view = bind.view;
  const pos = ctx.pos;
  const named = !!ctx.shape;
  const homes = s.games.filter(g => g.home).length;
  const w = s.games.filter(g => g.us > g.them).length;
  const l = s.games.filter(g => g.us < g.them).length;
  const t = s.games.length - w - l;
  const record = t > 0 ? `${w}-${l}-${t}` : `${w}-${l}`;
  const at = career.seasons.findIndex(x => x.year === row.year && x.team === row.team && x.games === row.games);
  const prev = at > 0 ? career.seasons[at - 1] : null;
  const review = sport.reviewStats(row, pos);
  const title = bind.results.length > 0 && row.teamResult === bind.results[bind.results.length - 1];
  const path = 'prepare' in bind ? null : usPlayoffPath(bind, row, ctx, key);
  const noPath = !path && view.noPathNote ? view.noPathNote(row) : null;
  /* Round 1147: the NFL saves its playoff line as a sentence ("512 yds, 4 TD, 1 INT"), printed as it is, and one game is "1 game" */
  const savedNflLine = bind.slug === 'nfl' && typeof row.poLine === 'string' && row.poLine.trim()
    && !review.postseason.some(stat => stat.label === 'Appearances' && stat.numeric?.raw === 0)
    ? row.poLine : null;
  const pathStats = savedNflLine ? review.postseason.filter(stat => stat.label === 'Team games' || stat.label === 'Appearances') : review.postseason;
  const post = pathStats.filter(x => x.value !== 'Not recorded')
    .map(x => {
      if (x.label === 'Performance' || x.label === 'Postseason') return x.value;
      const unit = view.postLabels?.[x.label] ?? x.label.toLowerCase();
      const singular = x.value === '1' && ['Games', 'Team games', 'Appearances'].includes(x.label);
      return `${x.value} ${singular ? unit.slice(0, -1) : unit}`;
    });
  if (savedNflLine) post.push(savedNflLine);
  /* the scoreboard and the phone's game log read the game's own ids in a named season */
  const idOf = new Map<string, string>();
  if (named) ctx.order.forEach((id, slot) => idOf.set(s.labels[slot]?.name ?? id, id));
  const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  const savedRating = readUsSeasonRating(row.seasonRating);
  const development = savedRating?.checkpoints[3][0] === s.games.length ? savedRating : null;
  const help = view.help(named, named ? ctx.names[1] : undefined, pos);
  const pitcher = bind.slug === 'mlb' && (pos === 'SP' || pos === 'RP');
  const quarterbackRushing = bind.slug === 'nfl' && pos === 'QB' && (typeof row.rushYds === 'number' || typeof row.rushTd === 'number');
  const reviewStats = pitcher ? review.regular.filter(stat => stat.numeric !== undefined) : review.regular.slice(0, quarterbackRushing ? 5 : 3);
  return {
    season: s,
    words: view.words,
    names: s.labels.map(lb => lb.name),
    occasion: {},
    header: { club: ctx.teamLabel, seasonLabel: bind.seasonLabel(row.year), league: bind.league, loanFrom: null },
    frameLine: `${s.games.length} games · ${homes} home, ${s.games.length - homes} away · ${savedReplay ? 'saved simulated fixtures and results' : bind.slug === 'nhl'
      ? named ? 'verified league matchups, simulated schedule and results' : 'simulated schedule and results'
      : named ? "the league's schedule formula, this career's own draw" : "this career's own draw"}`,
    lastSeason: prev ? `Last season: ${prev.teamResult === 'SUSPENDED' ? 'suspended' : prev.teamResult}` : null,
    resultsWhy: named ? null : bind.slug === 'nhl'
      ? 'This saved season uses unnamed opponents.'
      : "Opponents are not named this season: the game does not hold that season's divisions and schedule.",
    derbyBefore: { w: 0, d: 0, l: 0 },
    review: {
      tiles: [[pitcher ? review.gamesLabel : bind.slug === 'nhl' && pos === 'G' ? 'Starts' : 'Games', String(row.games)], ...reviewStats.map((x): [string, string] => [view.tileLabels[x.label] ?? x.label, view.tileText ? view.tileText(x.label, x.value) : x.value])],
      finishLine: `${record} · ${row.teamResult}`,
      championLine: null,
      /* no trophy emoji here: the title card draws its own */
      trophies: [...(title ? [`${bind.league} champions`] : []), ...(Array.isArray(row.awards) ? row.awards : [])],
      title,
      /* Round 1212: a season with no path may say why, in the sport's own words (baseball: a year before today's rounds) */
      notes: noPath ? [noPath] : [],
      path: path ? {
        head: 'Playoffs',
        steps: path.steps.map(st => ({ label: st.round, text: pathStepText(st, view.words.unnamed), won: st.won })),
        line: post.length ? `Your playoffs: ${post.join(', ')}` : null,
      } : undefined,
    },
    sport: {
      clock: {
        length: view.clock.length, label: view.clock.label, words: (e, us, them) => view.eventWords(e, us, them, pos),
        start: view.clock.start, end: view.clock.end, endShort: view.clock.endShort, labelClass: view.clock.labelClass,
        short: named ? name => idOf.get(name) ?? name : undefined,
      },
      fixed: { badge: '', poster: '', recordSoFar: '', recordPlayed: '' },
      missed: view.missed,
      lineOf: g => ({ bits: view.lineOf(g, pos), alarm: null }),
      markOf: g => view.markOf(g, pos),
      markChip: g => view.markChip(g, pos),
      markText: g => view.markText(g, pos),
      soFar: so => view.soFar(so, pos),
      half: so => view.half(so, pos, row),
      bucket: () => '',
      ...(development ? { developmentOverall: (round: number, settled: boolean) => {
        const completed = settled ? round : round - 1;
        let overall = development.opening;
        for (const [game, ovr] of development.checkpoints) {
          if (game > completed) break;
          overall = ovr;
        }
        return overall;
      } } : {}),
      ...(bind.slug === 'nba' ? { pitch: (g: DerivedGame, at: ClockStageAt) => <MiniBasketballCourt game={g} at={at} usName={ctx.teamLabel} themName={s.labels[g.opp]?.name ?? view.words.unnamed} /> } : {}),
    },
    copy: view.copy,
    helpKey: `seasonCentre:help:${bind.slug}`,
    groups: named ? [{ label: view.groupWords?.[0] ?? 'Division', slots: range(ctx.divSlots) }, { label: view.groupWords?.[1] ?? 'Conference', slots: range(ctx.confSlots) }] : undefined,
    ...(savedReplay && bind.slug === 'nfl' && named ? { recordedOpponents: true } : {}),
    /* the worked example names a team of THIS season that is not his (his first division rival), or nobody */
    help: development ? {
      ...help,
      intro: [...help.intro, 'Season OVR follows your saved development checkpoints. A change shows at full time and in that game’s report.'],
      examples: [...help.examples, { head: 'Reading a change in OVR', body: 'If you start a game at 72 OVR and its saved checkpoint takes you to 73, the game shows 73 at full time and says you went up one.' }],
    } : help,
    momentKey: `centre|${key}`,
  };
}

class CentreBoundary extends Component<{ onClose: () => void; children: ReactNode }, { failed: boolean; tries: number }> {
  state = { failed: false, tries: 0 };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return <div key={this.state.tries} className="contents">{this.props.children}</div>;
    return (
      <CentreTile
        title={TITLE}
        text="Something went wrong drawing this season. Your career is safe."
        exitLabel={EXIT}
        onClose={this.props.onClose}
        onRetry={() => this.setState(st => ({ failed: false, tries: st.tries + 1 }))}
      />
    );
  }
}

function CentreBody({ sport, career, row, playoffsOnly, onClose }: UsSeasonCentreProps) {
  const [bind, setBind] = useState<UsSeasonSource | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [part, setPart] = useState<'regular' | 'playoffs'>('regular');
  const replayOpener = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    let live = true;
    setFailed(false);
    const load = sport.loadSeasonCentre;
    if (!load) { setFailed(true); return undefined; }
    load().then(b => { if (live) setBind(b); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [sport, tries]);
  const saved = useMemo(() => (
    bind && !playoffsOnly && !('prepare' in bind) ? bind.readSavedSeason?.(row as UsRow, career.worldId) : undefined
  ), [bind, row, career.worldId, playoffsOnly]);
  const built = useMemo(() => (bind && !playoffsOnly && !('prepare' in bind) && saved === undefined ? buildUsSeason(bind, career, row as UsRow, sport.teamLabelOf) : null), [bind, career, row, sport, playoffsOnly, saved]);
  const season = useMemo(() => (built && built.ok === true ? deriveSeason(built.sport, row as UsRow, built.ctx) : null), [built, row]);
  const model = useMemo(() => {
    if (!bind || playoffsOnly) return null;
    if (saved) return buildUsModel(sport, bind, career, row as UsRow, saved.ctx, saved.season, saved.season.key, true);
    if ('prepare' in bind) {
      const prepared = bind.prepare(career, row as UsRow, sport.teamLabelOf);
      return prepared ? buildUsModel(sport, bind, career, row as UsRow, prepared.ctx, prepared.season, prepared.season.key) : null;
    }
    return built?.ok === true && season ? buildUsModel(sport, bind, career, row as UsRow, built.ctx, season, built.key) : null;
  }, [bind, built, season, sport, career, row, playoffsOnly, saved]);
  const replay = useMemo(() => {
    if (!bind || 'prepare' in bind) return null;
    if (built?.ok === true) return buildMlbPlayoffReplay(bind, row as UsRow, built.ctx, built.key);
    if (!playoffsOnly || !sport.canReplayPlayoffs?.(career, row)) return null;
    return buildMlbPlayoffReplay(bind, row as UsRow, null, usSeasonKey(bind, career, row as UsRow));
  }, [bind, built, row, career, sport, playoffsOnly]);
  if (failed) return <CentreTile title={TITLE} text="The season could not be loaded. Your career is safe." exitLabel={EXIT} onClose={onClose} onRetry={() => setTries(n => n + 1)} />;
  if (!bind) {
    return (
      <div data-ad-blocking-backdrop="" className="fixed inset-0 z-50 flex items-center justify-center bg-background p-4" data-season-centre-loading>
        <div className="space-y-3 rounded-2xl border border-border bg-card px-4 py-3 text-center">
          <div role="status" className="text-sm font-semibold">📺 Getting your season ready...</div>
          <button type="button" onClick={onClose} className="h-11 w-full rounded-lg border border-border px-3 text-xs font-semibold">{EXIT}</button>
        </div>
      </div>
    );
  }
  if (playoffsOnly) return replay
    ? <MlbPlayoffReplay replay={replay} club={sport.teamLabelOf(row.team, career.eraId)} year={row.year} onClose={onClose} />
    : <CentreTile title={TITLE} text="The saved team playoffs cannot be replayed." exitLabel={EXIT} onClose={onClose} />;
  if (saved === null) return <CentreTile title={TITLE} text="The saved game replay could not be opened. Your season totals are still in Career Log." exitLabel={EXIT} onClose={onClose} />;
  if (!model) return <CentreTile title={TITLE} text={built?.ok === false && built.why === 'held' ? built.line : CANNOT} exitLabel={EXIT} onClose={onClose} />;
  const backToRegular = () => {
    setPart('regular');
    requestAnimationFrame(() => replayOpener.current?.focus({ preventScroll: true }));
  };
  return (
    <>
      <SeasonCentre model={model} exitLabel={EXIT} onClose={onClose} active={part === 'regular'}
        fixtureReports={bind.slug === 'nhl' || (bind.slug === 'mlb' && (career.pos === 'SP' || career.pos === 'RP')) || !!model.sport.developmentOverall} navigation={replay ? (
        <div className="border-b border-border px-3 py-2">
          <button type="button" ref={replayOpener} onClick={() => setPart('playoffs')} className="min-h-11 rounded-lg border border-border px-3 py-2 text-xs font-bold">Replay playoffs</button>
        </div>
      ) : undefined} />
      {part === 'playoffs' && replay && <MlbPlayoffReplay replay={replay} club={model.header.club} year={row.year} onBack={backToRegular} onClose={onClose} />}
    </>
  );
}

export default function UsSeasonCentre(props: UsSeasonCentreProps) {
  return (
    <div className="contents" data-us-season-centre>
      <CentreBoundary onClose={props.onClose}>
        <CentreBody {...props} />
      </CentreBoundary>
    </div>
  );
}
