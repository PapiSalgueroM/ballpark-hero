import { cupRecording } from './soccerCareerCupArchive';
import type { SeasonRecord, UCLResult } from './soccerCareerEngine';
import type { CupRun, CupStage } from './soccerCareerCup';
import type { PokalCall } from './soccerCareerPokalMatch';
import { savedCupMoments, type CupMoments } from './soccerCareerCupMoments';
import { playedLeagueStats, type PlayedLeague } from './soccerCareerPlayedLeague';
import { pokalRoundAfter, type PokalOpening } from './soccerCareerPokalCalendar';
import { simulateNeutralFinal } from './soccerCareerDomesticFinal';
import { keyedRng } from './keyedRng';
import { leagueAbsences } from './soccerCareerPersonalDiscipline';

export interface PokalPlan {
  /** The same zero-based interval used for selection in the played league. */
  injuryStart: number;
  otherApps: number;
}

export interface PokalAppearance {
  stage: CupStage;
  opponent: string;
  role: 'starter' | 'sub' | 'injured' | 'suspended' | 'rested';
  /** One-based entry, exclusive exit. Zeroes mean no appearance. */
  onAt: number;
  offAt: number;
  goals: number[];
  assists: number[];
  clean: boolean;
}

export interface PokalPlayer extends PokalPlan {
  v: 1;
  edition: string;
  ties: PokalAppearance[];
  /** Indices into the saved European group games followed by knockout legs. */
  europe: number[];
}

const count = (n: number) => Number.isSafeInteger(n) && n >= 0;

export function pokalTotals(ties: readonly PokalAppearance[]) {
  return ties.reduce((sum, t) => ({
    apps: sum.apps + Number(t.onAt > 0), starts: sum.starts + Number(t.onAt === 1),
    minutes: sum.minutes + t.offAt - t.onAt, goals: sum.goals + t.goals.length,
    assists: sum.assists + t.assists.length, cleanSheets: sum.cleanSheets + Number(t.clean),
  }), { apps: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0 });
}

// The European campaign already records individual goals and a total for
// assists. Keep those commitments first, then fill any remaining places
// from the real games. A qualifier without a player record adds no credits.
function europeanPlaces(campaign: UCLResult | null, target: number, edition: string, row: SeasonRecord) {
  if (!campaign) return { indices: [], goals: 0, assists: 0, shutouts: 0 };
  const games = [...(campaign.firstStage?.stages ?? []).flatMap(s => s.games), ...campaign.matches];
  const assists = campaign.playerAssists;
  if (!games.length || assists === undefined || !count(assists)) return null;
  const draw = keyedRng(edition + '|european-selection-1');
  const order = games.map((g, index) => ({ index, goals: g.playerGoals, available: g.goalsFor - g.playerGoals,
    against: g.goalsAgainst, priority: draw() }));
  if (order.some(g => !count(g.goals) || !count(g.available) || !count(g.against))) return null;
  const goals = order.reduce((sum, g) => sum + g.goals, 0);
  if (goals !== campaign.playerGoals) return null;
  const selected = new Set<number>();
  let capacity = 0, shutouts = 0;
  function include(game: typeof order[number]) {
    if (selected.has(game.index)) return;
    selected.add(game.index);
    capacity += game.available;
    if (!game.against) shutouts++;
  }
  // An on-pitch final counts even with no goals, or with only a shootout kick.
  if (campaign.liveFinalSeal) {
    const last = order[order.length - 1];
    const mark = row.playedEuropeanFinal && simulateNeutralFinal(row.playedEuropeanFinal, 'ucl')?.result?.mark;
    if (!mark || mark.scored !== last.goals || mark.assists > last.available || mark.assists > assists) return null;
    // Only an assist actually earned in the final can be assigned to it.
    // A team goal cannot move an earlier assist into this game.
    last.available = mark.assists;
    include(last);
  }
  for (const g of order) if (g.goals) include(g);
  for (const g of [...order].sort((a, b) => b.available - a.available)) {
    if (capacity >= assists) break;
    include(g);
  }
  if (capacity < assists) return null;
  for (const g of order.sort((a, b) => a.priority - b.priority)) {
    if (selected.size >= target) break;
    include(g);
  }
  return { indices: [...selected].sort((a, b) => a - b), goals, assists, shutouts };
}

// The league already knows the team sheet for each round at kickoff.
// Read that schedule for selection so the opening cup game and the final
// archive agree even before a single league match has been played.
export function pokalAppearance(league: PlayedLeague, row: Pick<SeasonRecord, 'injuryWeeks' | 'suspensionMatches'>,
  injuryStart: number, i: number, game: CupMoments['ties'][number], call?: PokalCall,
  opening?: PokalOpening): PokalAppearance | null {
  const appearances = league.player?.appearances;
  if (!Array.isArray(appearances) || appearances.length !== 34 || !count(injuryStart)
    || !count(row.injuryWeeks ?? 0) || !count(row.suspensionMatches ?? 0)) return null;
  const apps = appearances.filter(Boolean).length;
  const starts = appearances.filter(a => a?.onAt === 1).length;
  const { unavailable: banned, injuryLength: injured, firstFit } = leagueAbsences(34, apps, row, league.transferredBan);
  if (injuryStart < firstFit || injuryStart + injured > 34
    || appearances.some((a, index) => a && (index < firstFit || (index >= injuryStart && index < injuryStart + injured)))) return null;
  const { position, goalShare, assistShare } = league.player;
  const keeper = position === 'GK';
  const tie: PokalAppearance = { stage: game.stage, opponent: game.opponent, role: 'rested',
    onAt: 0, offAt: 0, goals: [], assists: [], clean: false };
  const slot = pokalRoundAfter(i, opening, game.opponent);
  if (slot < banned) return { ...tie, role: 'suspended' };
  if (slot >= injuryStart && slot < injuryStart + injured) return { ...tie, role: 'injured' };
  const draw = keyedRng(league.edition + '|pokal-selection-1|' + game.stage);
  // Early rounds give squad players more chances.
  const usage = apps / Math.max(1, 34 - injured - banned);
  if (draw() >= usage + (1 - usage) * (i < 2 ? .45 : .12)) return tie;
  const start = keeper || draw() < (starts + 1) / (apps + 2);
  tie.role = start ? 'starter' : 'sub';
  tie.onAt = start ? 1 : 56 + Math.floor(draw() * 25);
  tie.offAt = start && !keeper && draw() < .32 ? 61 + Math.floor(draw() * 25) : game.extra ? 121 : 91;
  tie.clean = canKeepSheet(position) && tie.offAt - tie.onAt >= 60;
  for (const [minute, side, result] of game.shots) {
    if (minute < tie.onAt || minute >= tie.offAt) continue;
    if (side === 1) {
      if (result === 'goal') tie.clean = false;
      continue;
    }
    // Preserve the original credit draws on other shots, including when
    // a played chance creates or cancels a goal.
    const chosen = minute > 90 ? call?.extra : call;
    const decision = chosen?.minute === minute ? chosen : undefined;
    const originalGoal = decision ? decision.wasGoal : result === 'goal';
    const scored = originalGoal && !keeper && draw() < goalShare;
    const assisted = originalGoal && !scored && draw() < assistShare;
    if (result !== 'goal') continue;
    if (decision ? decision.pick === 'shoot' : scored) tie.goals.push(minute);
    else if (decision ? decision.pick === 'pass' : assisted) tie.assists.push(minute);
  }
  return tie;
}

const canKeepSheet = (position: string) => ['GK', 'CB', 'LB', 'RB'].includes(position);

/** Project the player's involvement onto saved shots only. The cup draw,
 * match scores and main career random stream are independent of selection. */
export function projectPokalPlayer(row: SeasonRecord, league: PlayedLeague, cup: CupRun, campaign: UCLResult | null, plan: PokalPlan) {
  if (!cup.pokal || cup.pokal.edition !== league.edition || league.league !== 'Bundesliga'
    || league.year !== row.year || league.club !== row.club || league.rounds.length !== 34
    || !count(plan.otherApps) || plan.otherApps > 100 || !count(plan.injuryStart)
    || !count(row.injuryWeeks ?? 0) || !count(row.suspensionMatches ?? 0)) return null;
  const stats = playedLeagueStats(league);
  if (!stats || stats.apps !== row.leagueApps) return null;
  const { injuryStart, otherApps } = plan;
  if (cup.pokal.v === 2 && cup.pokal.injuryStart !== injuryStart) return null;
  const ties: PokalAppearance[] = [];
  for (let i = 0; i < cup.stages.length; i++) {
    const record = savedCupMoments(cupRecording(row, cup), cup, row.year, row.club, i);
    if (!record) return null;
    const tie = pokalAppearance(league, row, injuryStart, i, record.game, cup.pokal.v === 2 ? cup.pokal.calls[i] : undefined,
      cup.pokal.v === 2 ? cup.pokal.opening : undefined);
    if (!tie) return null;
    ties.push(tie);
  }
  const totals = pokalTotals(ties);
  const euro = europeanPlaces(campaign, Math.max(0, otherApps - totals.apps), league.edition, row);
  if (!euro) return null;
  const player: PokalPlayer = { v: 1, edition: league.edition, injuryStart, otherApps, ties, europe: euro.indices };
  return { player, annual: {
    apps: stats.apps + totals.apps + euro.indices.length,
    goals: stats.goals + totals.goals + euro.goals,
    assists: stats.assists + totals.assists + euro.assists,
    cleanSheets: stats.cleanSheets + totals.cleanSheets + (canKeepSheet(league.player.position) ? euro.shutouts : 0),
  } };
}
