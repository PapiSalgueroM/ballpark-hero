import { bundesligaCalendar, laterPokalConflict, type GermanCupMoves } from './soccerBundesligaCalendar';
import { GERMAN_SECOND_TIER } from '../data/soccerGermanSecondTier';
import { germanLedgerName } from './soccerGermanSecondTier';
import { historicalBundesligaMembers } from './soccerCareerHistoricalBundesliga';
import { keyedRng } from './keyedRng';
import { poissonGoals } from './soccerInternational';
import { isPokalAim, pokalPenalty } from './soccerCareerPokalShootout';
import { playedPokalOpening, pokalWindow, seasonPokalField, pokalRoundAfter, type PokalOpening } from './soccerCareerPokalCalendar';
import { pokalAppearance } from './soccerCareerPokalPlayer';
import { cupClock, pokalChance, pokalDecisionText, pokalFixture, POKAL_ROUNDS,
  type PokalAction, type PokalCall, type PokalProgress, type PokalView } from './soccerCareerPokalMatch';
import { recordCupMoments, simulateShootout, type CupMoments } from './soccerCareerCupMoments';
import type { PlayedLeague } from './soccerCareerPlayedLeague';
import type { CupRun, CupStage, CupTie } from './soccerCareerCup';

// Only the opening pairs are historical. Never consult results from this
// season to decide a tie. Keep both reserve and first teams where admitted.
type League = Pick<PlayedLeague, 'league' | 'year' | 'edition' | 'members' | 'club' | 'germanCalendar' | 'germanGroupStatus' | 'germanCupMoves'>;
type Pair = readonly [string, string];
type Score = [number, number];
type Shootout = { first: 0 | 1; kicks: string };
interface Match {
  teams: Pair;
  goals: Score;
  winner: string;
  regulation?: Score;
  penalties?: Score;
  shootout?: Shootout;
}

const stages = ['R64', 'R32', 'R16', 'QF', 'SF', 'F'] as const;
const otherSide = (score: Score): Score => [score[1], score[0]];

function draw(winners: string[], professionals: Set<string>, second: boolean, rng: () => number) {
  const pool = [...winners];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const pairs: Pair[] = [];
  if (second) {
    // Separate pots in round two. Promoted second-tier clubs now belong
    // in the professional pot even if they were first-round hosts.
    const pro = pool.filter(club => professionals.has(club));
    const lower = pool.filter(club => !professionals.has(club));
    while (pro.length && lower.length) pairs.push([lower.pop()!, pro.pop()!]);
    pool.splice(0, pool.length, ...pro, ...lower);
  }
  while (pool.length) {
    const a = pool.pop()!, b = pool.pop()!;
    pairs.push(winners.length > 2 && professionals.has(a) && !professionals.has(b) ? [b, a] : [a, b]);
  }
  return pairs;
}

function play(teams: Pair, strength: Map<string, number>, rng: () => number, neutral: boolean, required?: string, at90?: Score): Match {
  // Lower-league estimate, checked against first-round upset rates.
  const gap = (strength.get(teams[0]) ?? -2) - (strength.get(teams[1]) ?? -2);
  const edge = (neutral ? 0 : 0.1) + 0.17 * gap;
  const score = (fraction: number): Score => [
    poissonGoals(1.32 * Math.exp(edge) * fraction, rng),
    poissonGoals(1.32 * Math.exp(-edge) * fraction, rng),
  ];
  let goals = at90 ?? score(1);
  let regulation: Score | undefined, penalties: Score | undefined, shootout: Shootout | undefined;
  if (goals[0] === goals[1]) {
    regulation = goals;
    const extra = score(1 / 3);
    goals = [goals[0] + extra[0], goals[1] + extra[1]];
    if (goals[0] === goals[1]) {
      const kicks = simulateShootout(rng);
      penalties = kicks.score;
      shootout = { first: 0, kicks: kicks.kicks };
    }
  }
  const result = penalties ?? goals;
  const winner = teams[result[0] > result[1] ? 0 : 1];
  // The season already awarded the cup. Orient the deciding score, and
  // the entire kick order on penalties, to agree with that result.
  if (required && required !== winner) {
    if (penalties && shootout) {
      penalties = otherSide(penalties);
      shootout.first = 1;
    } else goals = otherSide(goals);
  }
  return { teams, goals, winner: required ?? winner, regulation, penalties, shootout };
}

export function simulatePokal(league: League, won: boolean) {
  return typeof won === 'boolean' ? drawField(league, won) : null;
}

function drawField(league: League, won: boolean | null,
  control?: (game: Match, round: number, finish: (at90: Score) => Match) => Match) {
  const { year, club, edition, members } = league;
  const openers = seasonPokalField(league);
  if (league.league !== 'Bundesliga' || !Number.isSafeInteger(year) || !openers || openers.length !== 32
    || typeof edition !== 'string' || !edition.length || edition.length > 80 || typeof club !== 'string'
    || !Array.isArray(members) || members.length !== 18) return null;
  const first = historicalBundesligaMembers(year, club);
  const entrants = new Set(openers.flat());
  if (!first || entrants.size !== 64 || !first.every(team => entrants.has(team))) return null;
  const strength = new Map<string, number>();
  for (const member of members) {
    if (!member || !first.includes(member.club)
      || !Number.isInteger(member.strength) || member.strength < 51 || member.strength > 69) return null;
    // The league stores round(46 + 5 * prior strength).
    strength.set(member.club, (member.strength - 46) / 5);
  }
  const second = GERMAN_SECOND_TIER[year];
  if (strength.size !== 18 || second?.length !== 18) return null;
  // Use only membership, never this year's finishing position.
  for (const [team] of second) strength.set(germanLedgerName(team), 0.95);
  const professionals = new Set(strength.keys());
  const rng = keyedRng(JSON.stringify(['pokal-1', year, club, edition]));
  // A losing career can go out in any round. Condition on no trophy by
  // resampling a winning bracket. Bound that work even for a dominant team.
  for (let trial = 0; ; trial++) {
    const rounds: Match[][] = [];
    let pairs = openers;
    for (const stage of stages) {
      const games = pairs.map(pair => {
        const force = !pair.includes(club) ? undefined : won ? club
          : stage === 'F' && trial === 5 ? pair[pair[0] === club ? 1 : 0] : undefined;
        const game = play(pair, strength, rng, stage === 'F', force);
        if (!control || !pair.includes(club)) return game;
        // A changed 90-minute score may create or remove extra time.
        // Keep other fixtures and the draw on the original random stream.
        const finish = (at90: Score) => play(pair, strength,
          keyedRng([edition, stage, ...pair, 'extra-1'].join('|')), stage === 'F', undefined, at90);
        return control(game, rounds.length, finish);
      });
      rounds.push(games);
      if (stage !== 'F') pairs = draw(games.map(game => game.winner), professionals, stage === 'R64', rng);
    }
    const champion = rounds[5][0].winner;
    if (won === null || won || champion !== club) return { rounds, champion };
  }
}

type Absences = { injuryWeeks?: number; suspensionMatches?: number;
  germanSupercup?: import('./soccerCareerExtraCups').GermanSupercupResult };
type PokalRow = Absences & { year?: unknown; club?: unknown; playedLeague?: League; domesticCup?: unknown; cupRun?: CupRun | import('./soccerCareerCupArchive').ArchivedCup };

// The whole field plays out, but the save only needs the player's path.
function project(league: League, won: boolean) {
  const bracket = simulatePokal(league, won);
  return bracket && formatRoute(league, bracket);
}

function formatRoute(league: League, bracket: { champion: string; rounds: Match[][] }, offset = 0) {
  const { edition, club } = league;
  const run: CupRun = { cup: 'DFB-Pokal', pokal: { v: 1, edition, champion: bracket.champion }, stages: [] };
  const kicks: Partial<Record<CupStage, Shootout>> = {};
  for (const [index, round] of bracket.rounds.entries()) {
    const game = round.find(m => m.teams.includes(club));
    if (!game) break;
    const home = game.teams[0] === club;
    const orient = (pair: Score) => home ? pair : otherSide(pair);
    const stage = stages[index + offset];
    const [us, them] = orient(game.goals);
    const tie: CupTie = { stage, opp: game.teams[home ? 1 : 0], won: game.winner === club };
    if (game.regulation) tie.regulation = orient(game.regulation);
    if (stage === 'F') run.final = { for: us, against: them, legs: 1 };
    else Object.assign(tie, { for: us, against: them, home });
    if (game.penalties && game.shootout) {
      const [pensFor, pensAgainst] = orient(game.penalties);
      if (run.final) Object.assign(run.final, { decidedBy: 'penalties', pensFor, pensAgainst });
      else Object.assign(tie, { pensFor, pensAgainst });
      const { first, kicks: sequence } = game.shootout;
      kicks[stage] = { first: home ? first : first === 1 ? 0 : 1, kicks: sequence };
    }
    run.stages.push(tie);
  }
  return { run, kicks, rounds: bracket.rounds };
}

// Each team is an index into this season's 64 entrants. Save the two
// scores, then the level 90-minute tally and penalty totals if needed.
function pack(league: League, rounds: Match[][]) {
  const teams = seasonPokalField(league).flat();
  return rounds.flatMap(round => round.map(game => [
    teams.indexOf(game.teams[0]), teams.indexOf(game.teams[1]), ...game.goals,
    ...(game.regulation ? [game.regulation[0]] : []), ...(game.penalties ?? []),
  ]));
}

export function drawPokal(league: League, won: boolean) {
  const path = project(league, won);
  if (!path) return null;
  const { run, kicks } = path;
  run.pokalScores = pack(league, path.rounds);
  run.moments = recordCupMoments(run, league.year, league.club, league.edition, false, kicks);
  return run;
}


type Highlights = CupMoments['ties'][number];
type Turn = {
  game: Highlights;
  appearance: NonNullable<ReturnType<typeof pokalAppearance>>;
  opportunity: ReturnType<typeof pokalChance>;
  extraChance: ReturnType<typeof pokalChance>;
  fixture: string;
  result: Match;
};

function highlights(league: League, match: Match, i: number) {
  const { run, kicks } = formatRoute(league, { champion: match.winner, rounds: [[match]] }, i);
  return recordCupMoments(run, league.year, league.club, league.edition, false, kicks)?.ties[0];
}

function callFor(turn: Pick<Turn, 'fixture' | 'opportunity' | 'game'>, pick: PokalCall['pick'], index: number, opening?: PokalOpening): PokalCall | null {
  const { fixture, opportunity } = turn;
  const identity = { fixture, ...(index === 0 && opening && { openingDate: opening.date }),
    ...((opening?.leaguePhase === 1 || opening?.cupWindows === 1) && { afterLeague: pokalRoundAfter(index, opening, turn.game.opponent) }) };
  if (pick === 'sim') return { ...identity, pick, minute: 0, wasGoal: false };
  return opportunity?.situation.options.includes(pick)
    ? { ...identity, pick, minute: opportunity.situation.minute, wasGoal: opportunity.wasGoal } : null;
}

function extraChoice(chance: Turn['extraChance'], pick: PokalAction['step']): PokalCall['extra'] {
  const option = chance?.situation.options.find(value => value === pick);
  if (!chance || !option) return;
  return { minute: chance.situation.minute, pick: option, wasGoal: chance.wasGoal };
}

// Keep every other shot, even ones after the player's chance. A lead in
// extra time only counts at 120. A *new* draw needs its own set of kicks.
function finishExtraTime(league: PlayedLeague, game: Highlights, result: Match,
  chance: NonNullable<Turn['extraChance']>, choice: NonNullable<PokalCall['extra']>): Match {
  const shot = chance.attempt(choice.pick);
  game.shots = game.shots.map(s => s[0] === choice.minute ? shot : s);
  const change = Number(shot[2] === 'goal') - Number(choice.wasGoal);
  if (!change) return result;
  const home = result.teams[0] === league.club;
  const goals: Score = [...result.goals];
  goals[home ? shot[1] : 1 - shot[1]] += change;
  if (goals[0] !== goals[1]) {
    delete game.shootout;
    return { ...result, goals, winner: result.teams[goals[0] > goals[1] ? 0 : 1], penalties: undefined, shootout: undefined };
  }
  const { kicks, score } = simulateShootout(keyedRng(pokalFixture(league, game) + '|after-extra-1'));
  game.shootout = { first: home ? 0 : 1, kicks };
  return { ...result, goals, winner: result.teams[score[0] > score[1] ? 0 : 1],
    penalties: score, shootout: { first: 0, kicks } };
}

// The field is replayed from its seed and the accepted decisions. Only a
// completed tie can enter the saved path. Never expose a future result.
function playPokal(league: PlayedLeague, row: Absences, injuryStart: number, calls: PokalCall[], opening?: PokalOpening) {
  if (league.germanCalendar && !opening) return null;
  if (opening !== undefined) {
    const shield = row.germanSupercup;
    if (shield !== undefined && (shield?.eventYear !== league.year || shield.player?.club !== league.club
      || shield.competition !== 'german-supercup')) return null;
    if (!samePokalFacts(playedPokalOpening(league, !!shield, 2022, opening?.leaguePhase), opening)) return null;
  }
  if (!Array.isArray(calls) || calls.length > stages.length || !league.player
    || !Number.isFinite(league.player.goalShare) || !Number.isFinite(league.player.assistShare)) return null;
  const turns: Turn[] = [];
  let valid = true;
  const bracket = drawField(league, null, (original, i, finish) => {
    const game = highlights(league, original, i);
    const before = game && pokalAppearance(league, row, injuryStart, i, game, undefined, opening);
    if (!game || !before) { valid = false; return original; }
    const fixture = pokalFixture(league, game);
    const opportunity = pokalChance(league, game, before);
    let result = original;
    const call = calls[i];
    if (i < calls.length) {
      const base = call && callFor({ fixture, opportunity, game }, call.pick, i, opening);
      if (!base || !samePokalFacts({ ...base, ...(call.playThrough === 1 && { playThrough: 1 }),
        ...(call.extra !== undefined && { extra: call.extra }),
        ...(call.kick !== undefined && { kick: call.kick }) }, call)) {
        valid = false;
        return original;
      }
      if (call.pick !== 'sim' && opportunity) {
        const shot = opportunity.attempt(call.pick);
        const delta = Number(shot[2] === 'goal') - Number(call.wasGoal);
        const regulation = game.shots.filter(s => s[0] <= 90).map(s => s[0] === call.minute ? shot : s);
        if (delta) {
          const at90: Score = [...(original.regulation ?? original.goals)];
          const home = original.teams[0] === league.club;
          at90[home ? shot[1] : 1 - shot[1]] += delta;
          result = finish(at90);
          const revised = highlights(league, result, i);
          if (!revised) { valid = false; return original; }
          // Keep every other regulation shot. Only added periods need a new log.
          game.shots = [...regulation, ...revised.shots.filter(s => s[0] > 90)];
          if (revised.extra) game.extra = true;
          else delete game.extra;
          if (revised.shootout) game.shootout = revised.shootout;
          else delete game.shootout;
        } else game.shots = game.shots.map(s => s[0] === call.minute ? shot : s);
      }
    }
    let appearance = pokalAppearance(league, row, injuryStart, i, game, call, opening);
    if (!appearance) { valid = false; return original; }
    const extraChance = pokalChance(league, game, appearance, true);
    if (call?.extra !== undefined) {
      const choice = extraChoice(extraChance, call.extra?.pick);
      if (call.playThrough !== 1 || !extraChance || !choice || (opportunity && call.pick === 'sim') || !samePokalFacts(choice, call.extra)) {
        valid = false;
        return original;
      }
      result = finishExtraTime(league, game, result, extraChance, choice);
      appearance = pokalAppearance(league, row, injuryStart, i, game, call, opening);
      if (!appearance) { valid = false; return original; }
    }
    if (call?.kick !== undefined) {
      // Reconstruct the original kicks before applying the one saved input.
      // Only the winner and kick log can change here, never the match goals.
      const duel = pokalPenalty(fixture, league.player.position, appearance, game.shootout);
      const taken = isPokalAim(call.kick?.aim) && duel?.take(call.kick.aim);
      if (!taken || (opportunity && call.pick === 'sim') || !samePokalFacts(taken.kick, call.kick)) {
        valid = false;
        return original;
      }
      game.shootout = taken.shootout;
      const home = result.teams[0] === league.club;
      const penalties = home ? taken.score : otherSide(taken.score);
      result = { ...result, penalties, winner: result.teams[penalties[0] > penalties[1] ? 0 : 1],
        shootout: { first: 0, kicks: taken.shootout.kicks } };
    }
    turns.push({ game, appearance, opportunity, extraChance, fixture, result });
    return result;
  });
  if (!valid || !bracket || calls.length > turns.length) return null;
  const path = formatRoute(league, bracket);
  path.run.pokal = { v: 2, edition: league.edition, champion: bracket.champion, injuryStart, calls, ...(opening && { opening }) };
  path.run.pokalScores = pack(league, bracket.rounds);
  path.run.moments = { v: 1, year: league.year, club: league.club, cup: 'DFB-Pokal', ties: turns.map(t => t.game) };
  return { ...path, turns };
}

// A saved input can leave a shot looking exactly as it did in the original
// simulation. Check the presence of each required decision independently.
function periodsAgree(league: PlayedLeague, turn: Turn, call: PokalCall, waiting?: 'extra' | 'kick') {
  if (call.playThrough !== 1) return !waiting && !call.extra;
  if (turn.opportunity && call.pick === 'sim') return false;
  if (waiting === 'extra') return !!turn.extraChance && !call.extra && !call.kick;
  if (!!turn.extraChance !== !!call.extra) return false;
  const eligible = pokalPenalty(turn.fixture, league.player.position, turn.appearance, turn.game.shootout);
  return waiting === 'kick' ? !!eligible && !call.kick : !!eligible === !!call.kick;
}

// A confirmed quarter-final or semi-final can change a later league
// date. After elimination, wait until the rest of the field has played
// the relevant round. Never consult the provisional winner on review.
function cupMoves(league: League, draw: Match[][], confirmed: number, played: number): GermanCupMoves | undefined {
  if (league.germanCalendar === 'bundesliga-pokal-v1') {
    const conflict = laterPokalConflict(league.year);
    if (!conflict || confirmed < conflict.stage) return;
    const calendar = bundesligaCalendar(league);
    if (!calendar) return;
    // After an early exit there is no confirmation screen for this round.
    // Wait for the first league cutoff after it, including Hertha's backlog.
    const playedPrevious = draw[conflict.stage - 1].some(m => m.teams.includes(league.club));
    if (!playedPrevious && (!played || calendar.dates[played - 1] < conflict.previousEnd)) return;
    const qualified = draw[conflict.stage].some(m => m.teams.some(team =>
      conflict.clubs.includes(team === league.club ? calendar.archivedClub : team)));
    return qualified ? conflict.move : undefined;
  }
  if (!league.germanGroupStatus || confirmed < 4
    || !(league.year === 2007 && played >= 21 || league.year === 2013 && played >= 20
      || league.year === 2017 && played >= 21)) return;
  const archived = bundesligaCalendar(league)?.archivedClub;
  const involved = (round: number, clubs: string[]) => draw[round].some(match =>
    match.teams.some(name => clubs.includes(name === league.club && archived ? archived : name)));
  if (league.year === 2017) return involved(4, ['Mainz', 'Freiburg']) ? 'april' : undefined;
  if (league.year === 2013) return involved(4, ['Frankfurt', 'Hannover 96']) ? 'april' : undefined;
  const march = involved(4, ['Frankfurt', 'Energie Cottbus']);
  const april = played >= 24 && confirmed >= 5 && involved(5, ['Nurnberg', 'Wolfsburg']);
  return march && april ? 'both' : march ? 'march' : april ? 'april' : undefined;
}

export function pokalSession(league: PlayedLeague, row: Absences, injuryStart: number, state: PokalProgress) {
  if (!state || ![1, 2, 3].includes(state.v) || !['ready', 'chance', 'extra', 'kick', 'result'].includes(state.step)) return null;
  if (state.opening !== undefined && state.v !== 3) return null;
  const path = playPokal(league, row, injuryStart, state.calls, state.opening);
  if (!path) return null;
  const { calls, step } = state;
  if (state.v === 1 && (step === 'kick' || calls.some(call => call.kick !== undefined))) return null;
  if (state.v !== 3 && (step === 'extra' || calls.some(call => call.playThrough !== undefined))) return null;
  const index = calls.length - Number(step === 'result' || step === 'kick' || step === 'extra');
  if (state.v === 3) {
    for (const [i, call] of calls.entries()) {
      if (!call.playThrough && (call.pick !== 'sim' || call.kick)) return null;
      const waiting = i === index && (step === 'extra' || step === 'kick') ? step : undefined;
      if (!periodsAgree(league, path.turns[i], call, waiting)) return null;
    }
  }
  const rounds = league.rounds.length;
  const slot = (i: number) => pokalRoundAfter(i, state.opening, path.turns[i]?.game.opponent);
  if (index < 0 || (index > 0 && rounds < slot(index - 1))) return null;
  const done = index === path.turns.length;
  const movesAt = (played: number) => cupMoves(league, path.rounds, done ? stages.length : index, played);
  const next = done ? undefined : slot(index);
  const turn = path.turns[index];
  const timing = pokalWindow(index, state.opening, turn?.game.opponent, league.germanEuropeanMove);
  const window = timing?.label;
  // Dortmund's postponed 2017 quarter-final overlaps the second set
  // of European returns. Wait for confirmation before revealing them.
  // First rounds always have an exact date. In September 2006 Hamburg
  // plays the cup on the 9th before its group opener on the 13th.
  const ordered = index === 0 || (state.opening?.directGroups === 1 && league.year >= 2020)
    || (league.year === 2016 && league.germanGroupDraw === 1);
  const nextDay = ordered && state.opening && turn
    ? index === 0 ? state.opening.date : timing?.day : undefined;
  // Wait for the last-16 decision to be accepted before using this pairing.
  const quarterFinalOpponent = index >= 3 ? path.turns[3]?.game.opponent : undefined;
  if (!turn || next === undefined || rounds < next) {
    if (step !== 'ready') return null;
    // Only the next opponent is known. Do not expose the rest of the simulated draw.
    const upcoming = (state.opening?.leaguePhase === 1 || window) && index > 0 && turn && next !== undefined
      ? { round: POKAL_ROUNDS[index], opponent: turn.game.opponent, afterLeague: next, ...(window && { window }) } : undefined;
    return { view: null, movesAt, next, nextDay, quarterFinalOpponent, upcoming, run: done ? path.run : undefined, advance: () => null };
  }
  if (rounds !== next || league.pending || league.inPlay) return null;
  const { fixture, game, opportunity, extraChance, appearance, result } = turn;
  if (step === 'chance' && !opportunity) return null;
  if (step === 'extra' && (!extraChance || calls[index].extra || calls[index].kick)) return null;
  const home = result.teams[0] === league.club;
  const duel = step === 'kick' ? pokalPenalty(fixture, league.player.position, appearance, game.shootout) : null;
  if (step === 'kick' && (!duel || calls[index].kick || (opportunity && calls[index].pick === 'sim'))) return null;
  const pending = step === 'extra' ? extraChance : step === 'chance' ? opportunity : null;
  const minute = pending ? pending.situation.minute : step === 'ready' ? 0 : game.extra ? 120 : 90;
  const clock = cupClock(game, appearance, league.club, minute, !!pending);
  const view: PokalView = {
    ...(index === 0 && state.opening && { opening: state.opening }),
    ...(window && { window }),
    ...(index === 5 && rounds < 34 && { leagueToPlay: true as const }),
    step, fixture, minute, club: league.club, opponent: game.opponent, position: league.player.position,
    role: appearance.role, round: POKAL_ROUNDS[index], venue: index === 5 ? 'Berlin' : home ? 'Home' : 'Away',
    ...clock,
  };
  function describe(choice: Pick<PokalCall, 'minute' | 'pick'>) {
    const shot = game.shots.find(s => s[0] === choice.minute);
    return choice.pick !== 'sim' && shot ? choice.minute + '′ · ' + pokalDecisionText(choice.pick, shot[2]) : undefined;
  }
  if (pending) view.chance = pending.situation;
  if (step === 'extra') view.previousChoice = describe(calls[index]);
  if (duel) {
    view.kick = duel.preview;
    if (calls[index].extra) view.previousChoice = describe(calls[index].extra);
  }
  if (step === 'result') {
    const { extra } = calls[index];
    view.result = {
      appearance, choice: describe(calls[index]), ...(extra && { extraChoice: describe(extra) }), won: result.winner === league.club,
      penalties: result.penalties && (home ? result.penalties : otherSide(result.penalties)),
      ...(state.v >= 2 && game.shootout && { shootout: { ...game.shootout, player: calls[index].kick } }),
      nextOpponent: path.turns[index + 1]?.game.opponent,
      ...(path.turns[index + 1] && slot(index + 1) === rounds && { nextCup: true as const }),
    };
  }
  function afterChoice(updated: PokalCall[]): PokalProgress | null {
    const played = playPokal(league, row, injuryStart, updated, state.opening)?.turns[index];
    if (!played) return null;
    if (state.v === 3 && played.extraChance && !updated[index].extra) {
      return { ...state, step: 'extra', calls: updated };
    }
    const kick = pokalPenalty(fixture, league.player.position, played.appearance, played.game.shootout);
    return { ...state, step: kick ? 'kick' : 'result', calls: updated };
  }
  function advance(action: PokalAction): PokalProgress | null {
    if (action.fixture !== fixture) return null;
    // A delayed second tap on a regulation shot must never take the
    // next shot when both periods offer the same pair of buttons.
    if (step === 'extra') {
      const extra = extraChoice(extraChance, action.step);
      if (!extra || action.extraMinute !== extra.minute) return null;
      return afterChoice([...calls.slice(0, index), { ...calls[index], extra }]);
    }
    if (action.extraMinute !== undefined) return null;
    if (step === 'result') return action.step === 'confirm' ? { ...state, step: 'ready' } : null;
    if (step === 'kick') {
      if (!duel || !isPokalAim(action.step)) return null;
      const taken = duel.take(action.step);
      if (!taken) return null;
      const finalCall = { ...calls[index], kick: taken.kick };
      return { ...state, step: 'result', calls: [...calls.slice(0, index), finalCall] };
    }
    if (isPokalAim(action.step)) return null;
    if (step === 'ready' && action.step === 'play' && opportunity) return { ...state, step: 'chance' };
    if (action.step === 'confirm' || action.step === 'play' && step !== 'ready') return null;
    const pick = action.step === 'play' ? 'sim' : action.step;
    if ((step === 'ready') !== (pick === 'sim')) return null;
    const call = callFor(turn, pick, index, state.opening);
    if (!call) return null;
    if (state.v === 3 && action.step !== 'sim') call.playThrough = 1;
    const updated = [...calls, call];
    if (state.v >= 2 && action.step !== 'sim') return afterChoice(updated);
    return { ...state, step: 'result', calls: updated };
  }
  return { view, movesAt, next, nextDay, quarterFinalOpponent, upcoming: undefined, run: undefined, advance };
}

// Compare the small set of recorded facts independent of JSON key order.
// Reconstruct only to validate them. Never generate missing highlights.
export function samePokalFacts(expected: unknown, raw: unknown): boolean {
  if (expected === raw) return true;
  if (!expected || !raw || typeof expected !== 'object' || typeof raw !== 'object'
    || Array.isArray(expected) !== Array.isArray(raw) || Object.keys(expected).length !== Object.keys(raw).length) return false;
  return Object.entries(expected).every(([key, value]) => Object.prototype.hasOwnProperty.call(raw, key) && samePokalFacts(value, (raw as Record<string, unknown>)[key]));
}

function validated(row: PokalRow) {
  const { playedLeague: league, year, club, domesticCup, cupRun: raw } = row;
  if (!league || !raw || 'roundsV1' in raw || raw.cup !== 'DFB-Pokal' || raw.opening !== undefined || !raw.pokal
    || league.year !== year || league.club !== club || league.edition !== raw.pokal.edition || typeof domesticCup !== 'boolean'
    || !Array.isArray(raw.stages) || !raw.stages.length || raw.stages.length > 6) return null;
  if (raw.pokal.v === 2) {
    const { calls, injuryStart } = raw.pokal;
    if (!('player' in league) || !Array.isArray(calls) || calls.length !== raw.stages.length) return null;
    const path = playPokal(league as PlayedLeague, row, injuryStart, calls, raw.pokal.opening);
    if (!path || league.germanCupMoves !== cupMoves(league, path.rounds, stages.length, 34)
      || (path.run.pokal?.champion === club) !== domesticCup || !samePokalFacts(path.run, raw)) return null;
    if (calls.some((call, i) => !periodsAgree(league as PlayedLeague, path.turns[i], call))) return null;
    return path;
  }
  if (raw.pokal.v !== 1) return null;
  const path = project(league, domesticCup);
  if (!path || !samePokalFacts(path.run.pokal, raw.pokal) || !samePokalFacts(path.run.stages, raw.stages)
    || !samePokalFacts(path.run.final, raw.final)) return null;
  return path;
}

export function readPokalRun(row: PokalRow): CupRun | null {
  return validated(row)?.run ?? null;
}

export function readPokalBracket(row: PokalRow) {
  const scores = row.cupRun?.pokalScores;
  if (!row.playedLeague || !Array.isArray(scores) || scores.length !== 63) return null;
  const path = validated(row);
  return path && samePokalFacts(pack(row.playedLeague, path.rounds), scores) ? path.rounds : null;
}
