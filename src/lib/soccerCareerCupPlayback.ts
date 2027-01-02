import { cupRecording } from './soccerCareerCupArchive';
import type { SeasonRecord, UCLKnockoutMatch } from './soccerCareerEngine';
import { continentalShootoutReplay } from './soccerCareerContinentalShootout';
import { readEuropeanFinal } from './soccerCareerEuropeanFinal';
import { cupCoach, type CupCoachNote, type CupReview } from './soccerCareerCupCoach';
import { coppaMark, type CoppaSheet } from './soccerCareerCoppaMatch';
import { coppaGround, coppaRounds, coppaSheets, coppaTies, coppaDecision, legLabel, type CoppaTie } from './soccerCareerCoppa';
import { copaGameFor, copaSingle } from './soccerCareerCopaField';
import { copaDayText, copaInterruption } from './soccerCareerCopaCalendar';
import { copaMark, type CopaSheet } from './soccerCareerCopaLeg';
import type { LiveMatch } from './soccerCareerLiveMatch';
import { readDomesticFinal } from './soccerCareerDomesticFinal';
import { readCupRun } from './soccerCareerCup';
import { readWorldAttempts } from './soccerClubWorldAttempts';
import { countAttempt, cupShotTotals, savedCupMoments, shootoutScore } from './soccerCareerCupMoments';
import { clubWorldShootout, readClubWorldCup } from './soccerClubWorldCup';
import { pokalKickText } from './soccerCareerPokalShootout';
import { pokalOptions, type PokalCall } from './soccerCareerPokalMatch';
import type { PokalAppearance } from './soccerCareerPokalPlayer';
import { groupPlanLabels } from './soccerCareerGroupPlan';
import { planForLeg } from './soccerCareerTiePlan';
import { readCareerPlayedLeague, readPokalPlayer, qualifyingRound, savedQualifyingTie, savedClubCampaign, type ReplayCareer, type SavedCompetitionMatch, type SavedSeasonCompetition } from './soccerSeasonCompetitions';
import { periodFor, UCL_AWAY_GOALS } from './uclFormatHistory';
import { uclTieOutcome } from './uclTieRule';

type Score = [number, number];
type AttemptStats = { shots: Score; onTarget: Score; blocks: Score; saves: Score };
export type CupStep = {
  label: string; score: Score; detail?: string; shootout?: true; attempts?: AttemptStats;
  // A full-time text report includes the totals. The grid only needs the verdict.
  statsCaption?: string;
};
const count = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) >= 0;
const level = ([us, them]: Score) => us === them;
const plus = (a: Score, b: Score): Score => [a[0] + b[0], a[1] + b[1]];
const aggregate = (first: Score, second: Score) => plus(first, second).join('-') + ' on aggregate';

function firstLeg(previous: UCLKnockoutMatch | undefined, game: UCLKnockoutMatch): Score | null {
  if (!previous || previous.leg !== 1 || previous.round !== game.round || previous.opponent !== game.opponent
    || typeof previous.home !== 'boolean' || previous.home === game.home || previous.decidedBy !== undefined
    || previous.afterExtraTime || previous.playerGoals > previous.goalsFor || previous.pensFor !== undefined
    || previous.pensAgainst !== undefined || !count(previous.goalsFor) || !count(previous.goalsAgainst)) return null;
  return [previous.goalsFor, previous.goalsAgainst];
}

// Only the live final stores enough detail for shot totals. Use the same
// appearance, season and bracket checks as the replay before counting it.
export function recordedEuropeanFinalTotals(row: SeasonRecord) {
  if (!row.playedEuropeanFinal) return null;
  const run = row.clubCupRun;
  const final = readEuropeanFinal(row, run);
  if (!final || !run) return null;
  const selection = readPokalPlayer(row);
  if (!selection) return null;
  const index = (run.firstStage?.stages.reduce((n, stage) => n + stage.games.length, 0) ?? 0) + run.matches.length - 1;
  if (!selection.europe.includes(index)) return null;
  const { shots, onTarget, goals, saves } = cupShotTotals(final.game.shots);
  return { games: 1, shots: shots[0], onTarget: onTarget[0], goals: goals[0], saves: saves[0] };
}

export function recordedClubWorldTotals(row: SeasonRecord) {
  const cup = readClubWorldCup(row);
  if (!cup) return null;
  const total = { games: 0, shots: 0, onTarget: 0, saves: 0, goals: 0 };
  for (let index = 0; index < cup.matches.length; index++) {
    const game = readWorldAttempts(cup, index);
    if (!game) continue;
    total.games++;
    total.shots += game.shots[0];
    total.onTarget += game.onTarget[0];
    total.saves += game.saves[0];
    total.goals += game.goals[0];
  }
  return total.games ? total : null;
}

// Count each validated sheet once. A legacy score, aggregate or shootout
// alone cannot tell us how many shots were taken.
export function recordedCupTotals(row: SeasonRecord) {
  const cup = readCupRun(row);
  if (!cup) return null;
  const total = { games: 0, shots: 0, onTarget: 0, saves: 0, goals: 0 };
  function add(game: ReturnType<typeof cupShotTotals>) {
    total.games++;
    total.shots += game.shots[0];
    total.onTarget += game.onTarget[0];
    total.saves += game.saves[0];
    total.goals += game.goals[0];
  }
  for (const sheet of coppaSheets(cup.coppa)) add(cupShotTotals(sheet.shots));
  for (const [index, { stage }] of cup.stages.entries()) {
    const tie = cup.copa?.v === 2 && stage !== 'F' ? copaGameFor(cup.copa, row.club, stage) : undefined;
    if (tie?.sheets) {
      for (const leg of tie.sheets) add(cupShotTotals(leg.shots));
    } else if (tie?.single) add(cupShotTotals(tie.single.shots));
    else {
      const match = savedCupMoments(cupRecording(row, cup), cup, row.year, row.club, index);
      if (match) add(match);
    }
  }
  return total.games ? total : null;
}

type ReplayPlayer = ReturnType<typeof readDomesticFinal> | {
  match: Pick<LiveMatch, 'position' | 'goals' | 'plays'>;
  duel: undefined;
  aim?: NonNullable<CopaSheet['player']>['aim'];
  sheet?: CoppaSheet;
  mark?: ReturnType<typeof coppaMark>;
};

type RecordedTie = NonNullable<ReturnType<typeof savedCupMoments>>;
type ReplayRecord = Pick<RecordedTie, 'shots' | 'onTarget' | 'saves' | 'opponent'> & {
  game: Omit<RecordedTie['game'], 'stage'> & { stage?: RecordedTie['game']['stage'] };
  credits?: { goals: number[]; assists: number[] };
};

function recordedSteps(record: ReplayRecord, club: string, live: ReplayPlayer,
  { player, call, interruption, review, position }: {
    player?: PokalAppearance; call?: PokalCall; interruption?: ReturnType<typeof copaInterruption>; review?: CupReview; position?: string;
  }): CupStep[] {
  const { game, shots, onTarget, saves, opponent, credits } = record;
  // A shot record is complete even when the scorer and assist are unknown.
  // Start a fresh tally here for each leg and snapshot it at every moment.
  const running = cupShotTotals([]);
  const blocks: Score = [0, 0];
  const stats = (): AttemptStats => ({
    shots: [...running.shots], onTarget: [...running.onTarget], saves: [...running.saves], blocks: [...blocks],
  });
  const names = [club, opponent];
  const score: Score = [0, 0];
  const role = player && { starter: 'You start', sub: 'You start on the bench', injured: 'You’re out injured',
    suspended: 'You’re suspended', rested: 'You’re not in the squad' }[player.role];
  const sheet = live && 'sheet' in live ? live.sheet : undefined;
  const consider = review && cupCoach(review, { shots, onTarget, score, extra: !!game.extra, interruptedAt: interruption?.minute },
    live?.mark, live?.match.position ?? position, sheet, player);
  const steps: CupStep[] = [{ label: 'Kickoff', score: [0, 0], attempts: stats(), detail: sheet ? sheet.role + ' · ' + sheet.position : live ? 'You start · ' + live.match.position : role ?? 'Simulated cup highlights' }];
  const results = { goal: 'Goal', block: 'Shot blocked', save: 'Shot saved', wide: 'Shot wide' };
  const breaks: [number, string][] = [[45, 'Half-time']];
  if (interruption) {
    breaks.push([interruption.minute, interruption.minute + '′ · Match suspended'],
      [interruption.minute, 'Restart in ' + interruption.venue + ' · ' + copaDayText(interruption.resumes)]);
    // Valencia stopped before half-time. Keep a same-minute restart after its suspension.
    breaks.sort(([a], [b]) => a - b);
  }
  if (game.extra) breaks.push([90, '90 minutes'], [105, 'Extra time · Half-time']);
  const through = (minute: number) => {
    while (breaks.length && breaks[0][0] < minute) {
      const [, label] = breaks.shift()!;
      steps.push({ label, score: [...score], attempts: stats() });
    }
  };
  const changes: { minute: number; change: string }[] = [];
  const app = sheet?.appearance;
  if (app && app.onAt > 1) changes.push({ minute: app.onAt, change: 'You come on' });
  if (app && app.offAt <= (game.extra ? 120 : 90)) changes.push({ minute: app.offAt, change: 'You come off' });
  if (player?.role === 'sub') changes.push({ minute: player.onAt, change: 'You come on' });
  if (player?.role === 'starter' && player.offAt <= (game.extra ? 120 : 90)) {
    changes.push({ minute: player.offAt, change: 'You come off' });
  }
  const moments = [
    ...changes,
    ...game.shots.map(([minute, side, kind]) => ({ minute, shot: { side, kind } })),
    ...(live?.match.plays ?? []).map(play => ({ minute: play.minute, play })),
  ].sort((a, b) => a.minute - b.minute);
  for (const event of moments) {
    const { minute } = event;
    through(minute);
    if ('change' in event) {
      steps.push({ label: minute + '′ · ' + event.change, score: [...score], detail: club, attempts: stats() });
      continue;
    }
    if ('play' in event) {
      consider?.({ at: steps.length, minute, play: event.play });
      steps.push({ label: minute + '′ · ' + event.play.label, score: [...score], detail: event.play.review, attempts: stats() });
      continue;
    }
    const { side, kind } = event.shot;
    if (kind === 'goal') score[side]++;
    countAttempt(running, side, kind);
    if (kind === 'block') blocks[1 - side]++;
    const involvement = credits ?? player;
    const credit = involvement?.goals.includes(minute) ? 'player' : involvement?.assists.includes(minute) ? 'assist'
      : live?.match.goals.find(g => g.minute === minute)?.credit;
    const decision = minute > 90 ? call?.extra : call;
    const choice = player && decision?.minute === minute && decision.pick !== 'sim' ? pokalOptions[decision.pick] : '';
    consider?.({ at: steps.length, minute, side, kind, credit, choice });
    const detail = names[side] + (credit === 'player' ? ' · You scored' : credit === 'assist' ? ' · Your assist' : '') + (choice ? ' · ' + choice : '');
    steps.push({ label: `${minute}′ · ${results[kind]}`, score: [...score], detail, attempts: stats() });
  }
  through(121);
  steps.push({ label: game.extra ? 'After extra time' : 'Full-time', score: [...score],
    attempts: stats(), ...(!credits && { statsCaption: '', detail: `Shots ${shots.join('-')} · On target ${onTarget.join('-')} · Saves ${saves.join('-')}` }) });
  if (game.shootout) {
    const penalties: Score = [0, 0];
    for (const [n, kick] of [...game.shootout.kicks].entries()) {
      const side = (game.shootout.first + n) % 2;
      if (kick === '1') penalties[side]++;
      const keeper = live?.duel?.keeper ?? live?.match.position === 'GK';
      const mine = live?.duel?.result?.mine ?? (live?.aim && Number(game.shootout.first !== Number(keeper)));
      const yourTurn = mine === n;
      const choice = player && call?.kick?.mine === n ? ' · ' + pokalKickText(call.kick)
        : yourTurn ? ' · You ' + (keeper ? 'went ' : 'aimed ') + live?.aim : '';
      steps.push({ label: `Kick ${n + 1} · ${kick === '1' ? 'Scored' : 'Missed'}`, score: [...penalties],
        detail: `${names[side]}${choice} · Match ended ${score.join('-')}`, shootout: true });
    }
  }
  return steps;
}

function copaLegSteps(sheet: CopaSheet, club: string, opponent: string, label: string, home: boolean,
  stage: 'early' | 'QF' | 'SF' = 'SF', interruption?: ReturnType<typeof copaInterruption>, review?: CupReview) {
  const steps = recordedSteps({ ...cupShotTotals(sheet.shots), opponent,
    game: { stage, opponent, shots: sheet.shots, ...(sheet.extra && { extra: true }),
      ...(stage !== 'SF' && sheet.kicks && { shootout: { first: home ? 0 : 1, kicks: sheet.kicks } }) } },
    club, sheet.player ? { match: sheet.player, duel: undefined, aim: sheet.player.aim, mark: review && copaMark(sheet) }
      : null, { interruption, review });
  steps[0].detail = (home ? 'Home' : 'Away') + ' · ' + steps[0].detail;
  return label ? steps.map(step => ({ ...step, label: label + ' · ' + step.label })) : steps;
}

// Keep the leg boundaries outside CupStep. Old bookmarks use the exact
// saved step sequence as their identity, including each label and detail.
export type ReturnLeg = { kickoff: number; verdict: number }
  | { kickoff: 1; knockout: true }
  | { kickoff: 1; qualifier: { home: boolean; decision: string } };
type ReplayGuide = { notes: CupCoachNote[]; returnLeg?: ReturnLeg };

export function runningAggregate(steps: CupStep[], leg: ReturnLeg | undefined, index: number | null): Score | null {
  if (!leg || index === null || index < leg.kickoff) return null;
  const step = steps[index];
  const first = steps[leg.kickoff - 1];
  if (!first || !step) return null;
  // At the verdict the main scoreboard already shows the aggregate. During
  // the shootout it switches to kicks, so hold the last football score.
  if ('verdict' in leg) {
    if (index === leg.verdict) return null;
    if (index > leg.verdict) return step.shootout ? steps[leg.verdict].score : null;
  } else if (step.shootout) {
    // Qualifiers and two-legged knockouts show kicks after extra time.
    return plus(first.score, steps[index - 1].score);
  }
  return plus(first.score, step.score);
}

function coppaSteps(game: CoppaTie, club: string, round: number, guide?: ReplayGuide): CupStep[] {
  const notes = guide?.notes;
  let kickoff = 0;
  const mine = Number(game.teams[1] === club);
  const steps: CupStep[] = [];
  const total: Score = [0, 0];
  for (const [index, leg] of game.legs.entries()) {
    if (index === 1) kickoff = steps.length;
    const part = game.legs.length === 1 ? coppaRounds[round] : index ? 'Second leg' : 'First leg';
    const venue = coppaGround(game, club, round, index);
    const score: Score = [0, 0];
    steps.push({ label: part, score: [0, 0], detail: legLabel(leg) + ' · ' + venue });
    if (leg.sheet) {
      const sheet = leg.sheet;
      const opponent = game.teams[1 - mine];
      const stage = (['R16', 'QF', 'SF', 'F'] as const)[round];
      const moments = recordedSteps({ ...cupShotTotals(sheet.shots), opponent,
        game: { stage, opponent, shots: sheet.shots, ...(leg.extra && { extra: true }) } },
        club, { match: sheet, duel: undefined, sheet, mark: notes && coppaMark(sheet) },
        { review: notes && { notes, offset: steps.length, leg: game.legs.length > 1 ? index + 1 : undefined } });
      steps.push(...moments);
      total[0] += leg.score[mine];
      total[1] += leg.score[1 - mine];
      continue;
    }
    let regulation = false;
    for (const [minute, side] of leg.goals) {
      if (minute > 90 && !regulation) {
        steps.push({ label: '90 minutes', score: [...score], detail: 'Going to extra time' });
        regulation = true;
      }
      const team = Number(mine !== side);
      score[team]++;
      total[team]++;
      steps.push({ label: minute + "' · " + game.teams[side], score: [...score],
        detail: (minute > 90 ? 'Extra time' : part) + (index ? ' · ' + total.join('-') + ' on aggregate' : '') });
    }
    if (leg.extra && !regulation) steps.push({ label: '90 minutes', score: [...score], detail: 'Going to extra time' });
    steps.push({ label: leg.extra ? 'After extra time' : 'Full time', score: [...score], detail: part });
  }
  if (guide && kickoff) guide.returnLeg = { kickoff, verdict: steps.length };
  const decision = coppaDecision(game, club);
  const result = (club === game.winner ? round === 3 ? 'Cup winners' : 'Through' : 'Out') + (decision ? ' ' + decision : '');
  steps.push({ label: game.legs.length === 2 ? 'On aggregate' : 'Final score', score: total,
    detail: game.pens ? 'Going to penalties' : result });
  if (game.pens) {
    const score: Score = [0, 0];
    const sheet = game.legs.at(-1)?.sheet;
    const keeper = sheet?.position === 'GK';
    const myKick = Number((game.pens.first !== mine) !== keeper);
    for (const [i, kick] of [...game.pens.kicks].entries()) {
      const side = (game.pens.first + i) % 2;
      if (kick === '1') score[Number(side !== mine)]++;
      steps.push({ label: 'Kick ' + (i + 1) + (kick === '1' ? ' · Scored' : ' · Missed'), score: [...score],
        detail: game.teams[side] + (sheet?.aim && i === myKick ? ' · You ' + (keeper ? 'went ' : 'aimed ') + sheet.aim : ''), shootout: true });
    }
    steps.push({ label: 'Penalty result', score, detail: result, shootout: true });
  }
  return steps;
}

// Replay saved score changes only. A score alone does not identify when,
// how, or by whom a goal was scored. Keep such games in the normal report.
type CupReplayArgs = [career: ReplayCareer, row: SeasonRecord, competition: SavedSeasonCompetition, index: number];

// The existing "Penalty result" step identifies old bookmarks. Keep the
// kicks beside that sequence, in venue order. The home side kicks first.
export function qualifyingShootout(career: ReplayCareer, row: SeasonRecord, competition: SavedSeasonCompetition, index: number) {
  if (competition.id !== 'qualifying' || !Number.isSafeInteger(index) || index < 1 || index % 2 !== 1) return null;
  const shown = competition.matches[index], opening = competition.matches[index - 1];
  if (!shown || !opening || typeof shown.home !== 'boolean' || !shown.opponent || shown.opponent === row.club) return null;
  const qualifier = savedQualifyingTie(career, row);
  const round = Math.floor(index / 2);
  const tie = qualifier?.ties[round];
  if (!qualifier || !tie || tie.legs.length !== 2 || tie.byAwayGoals || !tie.winner || !level(tie.aggregate)) return null;
  const [first, leg] = tie.legs;
  const { home, away, extra, shootout } = leg;
  if (!extra || !shootout || first.extra || first.shootout || first.home !== away || first.away !== home
    || home !== (shown.home ? row.club : shown.opponent) || away !== (shown.home ? shown.opponent : row.club)
    || opening.opponent !== shown.opponent || opening.home !== !shown.home
    || shown.round !== qualifyingRound(qualifier.path, round, 1)
    || opening.round !== qualifyingRound(qualifier.path, round, 0)) return null;
  const side = shown.home ? 0 : 1;
  const score = plus(leg.goals, extra);
  if (opening.goalsFor !== first.goals[1 - side] || opening.goalsAgainst !== first.goals[side]
    || shown.goalsFor !== score[side] || shown.goalsAgainst !== score[1 - side]
    || first.goals[0] + score[1] !== tie.aggregate[0] || first.goals[1] + score[0] !== tie.aggregate[1]) return null;
  const result = shootoutScore(0, shootout.kicks);
  if (!result?.finished || result.score[0] !== shootout.score[0] || result.score[1] !== shootout.score[1]
    || !shown.note?.split(' · ').includes(result.score[side] + '-' + result.score[1 - side] + ' on penalties')
    || tie.winner !== (result.score[0] > result.score[1] ? home : away)
    || shown.result !== (tie.winner === row.club ? 'Through' : 'Out')) return null;
  return { home, away, kicks: shootout.kicks, score: result.score };
}

// Notes live outside the replay. The step data also identifies bookmarks in older saves.
export function savedCupSteps(...args: CupReplayArgs) {
  return buildCupSteps(...args);
}

export function savedCupReplay(...args: CupReplayArgs) {
  const guide: ReplayGuide = { notes: [] };
  const steps = buildCupSteps(...args, guide);
  return { steps, ...guide };
}

function buildCupSteps(
  career: ReplayCareer, row: SeasonRecord, competition: SavedSeasonCompetition,
  index: number, guide?: ReplayGuide,
): CupStep[] {
  const notes = guide?.notes;
  const review = notes && { notes, offset: 0 };
  const shown: SavedCompetitionMatch | undefined = competition.matches[index];
  if (!shown?.opponent || shown.opponent === row.club || !count(shown.goalsFor) || !count(shown.goalsAgainst)) return [];
  const score: Score = [shown.goalsFor, shown.goalsAgainst];
  if (competition.id === 'qualifying') {
    const qualifier = savedQualifyingTie(career, row);
    if (!qualifier) return [];
    const round = Math.floor(index / 2);
    const offset = index % 2;
    const tie = qualifier.ties[round];
    if (!tie || shown.round !== qualifyingRound(qualifier.path, round, offset)) return [];
    const leg = tie.legs[offset];
    if (!leg || shown.home !== (row.club === leg.home)
      || shown.opponent !== (shown.home ? leg.away : leg.home)) return [];
    const us = shown.home ? 0 : 1;
    const ours = (values: Score): Score => [values[us], values[1 - us]];
    const normal = ours(leg.goals);
    const final = leg.extra ? plus(normal, ours(leg.extra)) : normal;
    if (final[0] !== score[0] || final[1] !== score[1]) return [];
    const steps: CupStep[] = [];
    if (offset === 1) {
      steps.push({ label: 'First leg', score: [tie.legs[0].goals[1 - us], tie.legs[0].goals[us]] });
      if (guide) {
        const result = tie.winner === row.club ? 'Through' : 'Out';
        const reason = leg.shootout ? ' on penalties' : tie.byAwayGoals ? ' on away goals'
          : leg.extra ? ' after extra time' : ' on aggregate';
        guide.returnLeg = { kickoff: 1, qualifier: { home: leg.home === row.club, decision: result + reason } };
      }
    }
    steps.push({ label: '90 minutes', score: normal });
    if (leg.extra) steps.push({ label: 'After extra time', score: final });
    if (leg.shootout) steps.push({ label: 'Penalty result', score: ours(leg.shootout.score), shootout: true });
    return steps;
  }
  if (competition.id === 'domestic') {
    const cup = readCupRun(row);
    const tie = cup?.stages[index];
    if (cup?.coppa) {
      const game = coppaTies(cup.coppa)[index];
      if (!game || !tie || tie.opp !== shown.opponent || tie.for !== score[0] || tie.against !== score[1]) return [];
      return coppaSteps(game, row.club, index, guide);
    }
    const legs = tie && cup?.copa?.legs.find(l => l.stage === tie.stage);
    if (legs) {
      const opp = tie.stage === 'early' ? cup.opening?.opp : tie.opp;
      const total = plus(legs.first, legs.second);
      if (opp !== shown.opponent || total[0] !== score[0] || total[1] !== score[1]) return [];
      const result = tie.won ? 'Through' : 'Out';
      const sheets = cup.copa?.v === 2 && copaGameFor(cup.copa, row.club, tie.stage)?.sheets;
      const interruption = tie.stage === 'QF' && cup.copa?.v === 2 && cup.copa.calendar
        ? copaInterruption(row.year, legs.homeFirst ? opp : row.club, legs.homeFirst ? row.club : opp) : undefined;
      const steps: CupStep[] = [];
      let kickoff = 1;
      if (sheets) {
        steps.push(...copaLegSteps(sheets[0], row.club, opp, 'Leg 1', legs.homeFirst, 'SF', undefined,
          notes && { notes, offset: 0, leg: 1 }));
        kickoff = steps.length;
        steps.push(...copaLegSteps(sheets[1], row.club, opp, 'Leg 2', !legs.homeFirst, 'SF', interruption,
          notes && { notes, offset: steps.length, leg: 2 }));
      } else {
        steps.push({ label: 'First leg', score: [...legs.first], detail: legs.homeFirst ? 'Home' : 'Away' },
          { label: 'Second leg', score: [...(legs.at90 ?? legs.second)], detail: legs.homeFirst ? 'Away' : 'Home' });
      }
      if (!sheets && legs.at90) steps.push({ label: 'After extra time', score: [...legs.second], detail: 'Second leg' });
      if (guide) guide.returnLeg = { kickoff, verdict: steps.length };
      steps.push({ label: 'On aggregate', score: total,
        detail: legs.shootout ? 'Going to penalties' : legs.awayGoals ? result + ' on away goals' : result });
      if (legs.shootout) {
        const penalties: Score = [0, 0];
        for (const [n, kick] of [...legs.shootout.kicks].entries()) {
          const side = (legs.shootout.first + n) % 2;
          if (kick === '1') penalties[side]++;
          const player = sheets && sheets[1].player;
          const mine = player && n === Number(legs.shootout.first !== Number(player.position === 'GK'));
          const choice = mine ? (player.position === 'GK' ? ' · You went ' : ' · You aimed ') + player.aim : '';
          steps.push({ label: 'Kick ' + (n + 1) + (kick === '1' ? ' · Scored' : ' · Missed'),
            score: [...penalties], detail: (side ? opp : row.club) + choice + ' · ' + total.join('-') + ' on aggregate', shootout: true });
        }
        steps.push({ label: 'Penalty result', score: penalties, detail: result, shootout: true });
      }
      return steps;
    }
    if (cup?.copa?.v === 2 && (tie?.stage === 'early' || tie?.stage === 'QF')) {
      const single = copaSingle(cup.copa, tie.stage);
      if (single) {
        const line = tie.stage === 'early' ? cup.opening : tie;
        if (!line?.opp || line.opp !== shown.opponent || line.for !== score[0] || line.against !== score[1]) return [];
        const steps = copaLegSteps(single, row.club, line.opp, '', !!line.home, tie.stage, undefined, review);
        const last = steps[steps.length - 1];
        const outcome = tie.won ? 'Through' : 'Out';
        if (single.kicks) steps.push({ label: 'Penalty result', score: last.score, detail: outcome, shootout: true });
        else {
          last.detail += ' · ' + outcome;
          last.statsCaption = outcome;
        }
        return steps;
      }
    }
    const record = cup && savedCupMoments(cupRecording(row, cup), cup, row.year, row.club, index);
    if (record && record.opponent === shown.opponent && record.goals[0] === score[0] && record.goals[1] === score[1])
      return recordedSteps(record, row.club, record.game.stage === 'F' ? readDomesticFinal(row, cup) : null,
        { review, player: cup?.pokal ? readPokalPlayer(row, cup)?.ties[index] : undefined,
          call: cup?.pokal?.v === 2 ? cup.pokal.calls[index] : undefined,
          position: review && cup?.pokal ? readCareerPlayedLeague(row)?.player.position : undefined });
    const final = cup?.final;
    const stage = cup?.stages[index];
    if (!final || stage?.stage !== 'F' || stage.opp !== shown.opponent || final.for !== score[0] || final.against !== score[1]
      || final.decidedBy !== 'penalties' || !count(final.pensFor) || !count(final.pensAgainst) || !level(score)
      || final.pensFor === final.pensAgainst || stage.won !== (final.pensFor > final.pensAgainst)) return [];
    return [
      { label: final.legs === 2 ? 'On aggregate' : 'Before penalties', score },
      { label: 'Penalty result', score: [final.pensFor, final.pensAgainst], shootout: true,
        detail: 'This save only keeps the shootout total.' },
    ];
  }
  if (competition.id === 'club-world-cup') {
    const cup = readClubWorldCup(row);
    const game = cup?.matches[index];
    if (!cup || !game) return [];
    const home = cup.club === game.home;
    if ((home ? game.away : game.home) !== shown.opponent || game.homeGoals + (game.extraTime?.homeGoals ?? 0) !== score[home ? 0 : 1]
      || game.awayGoals + (game.extraTime?.awayGoals ?? 0) !== score[home ? 1 : 0]) return [];
    const attempts = readWorldAttempts(cup, index);
    if (!attempts && !game.extraTime) return [];
    const steps: CupStep[] = attempts ? recordedSteps(attempts, cup.club, null, { review })
      : [{ label: '90 minutes', score: [game.homeGoals, game.awayGoals] }, { label: 'After extra time', score }];
    if (!game.extraTime) return steps;
    const record = clubWorldShootout(game);
    if (record) {
      const penalties: Score = [0, 0];
      for (const [n, kick] of [...record.kicks].entries()) {
        const homeKick = (record.first + n) % 2 === 0;
        const side = homeKick === home ? 0 : 1;
        if (kick === '1') penalties[side]++;
        steps.push({ label: `Kick ${n + 1} · ${kick === '1' ? 'Scored' : 'Missed'}`, score: [...penalties],
          detail: `${homeKick ? game.home : game.away} · ${n >= 10 ? 'Sudden death · ' : ''}Match ended ${score.join('-')}`, shootout: true });
      }
      steps.push({ label: 'Penalty result', score: penalties, detail: `${game.penalties} won on penalties.`, shootout: true });
    } else if (game.penalties && level(score)) {
      const reason = game.shootout === undefined ? 'The kick totals weren’t saved.' : 'The kick details are unavailable.';
      steps.push({ label: 'Penalty result', score, detail: `${game.penalties} won on penalties. ${reason}` });
    }
    return steps;
  }
  if (competition.id !== 'club') return [];
  const run = savedClubCampaign(career, row);
  if (!run) return [];
  const knockout = index - (run.firstStage?.stages.reduce((n, stage) => n + stage.games.length, 0) ?? 0);
  if (knockout < 0 && row.playedLeague?.groupPlans) {
    const ledger = readCareerPlayedLeague(row);
    const plan = ledger?.groupPlans?.find(p => p.game === index + 1);
    const stage = run.firstStage?.stages[0];
    const fixture = stage?.games[index];
    const selection = row.pokalPlayer && readPokalPlayer(row);
    if (row.pokalPlayer && !selection) return [];
    const benched = selection && !selection.europe.includes(index);
    if (!plan || !stage || !fixture || fixture.matchday !== plan.game
      || shown.round !== stage.label + ', game ' + plan.game || shown.home !== fixture.home
      || shown.opponent !== fixture.opponent || shown.playerGoals !== (benched ? undefined : fixture.playerGoals)
      || fixture.goalsFor !== score[0] || fixture.goalsAgainst !== score[1]) return [];
    // This career recorded the plan and result, without individual goal times.
    const points = stage.games.slice(0, index + 1).reduce((n, g) =>
      n + (g.goalsFor > g.goalsAgainst ? 3 : Number(g.goalsFor === g.goalsAgainst)), 0);
    const format = run.firstStage?.kind === 'leaguePhase' ? 'league phase' : 'group';
    const credit = benched ? 'You didn’t play' : 'You scored ' + fixture.playerGoals;
    return [
      { label: 'Your plan', score: [0, 0], detail: groupPlanLabels[plan.call] + (fixture.home ? ' · Home' : ' · Away') },
      { label: 'Full time', score, detail: credit + ' · ' + points + ' ' + format + (points === 1 ? ' point' : ' points') },
    ];
  }
  const game = run.matches[knockout];
  if (game?.round === 'Final' && run.liveFinalSeal) {
    const played = readEuropeanFinal(row, run);
    if (!played || !readPokalPlayer(row) || shown.round !== 'Final' || !shown.neutral || shown.home !== undefined
      || game.opponent !== shown.opponent || game.goalsFor !== score[0] || game.goalsAgainst !== score[1]
      || shown.playerGoals !== game.playerGoals || !readPokalPlayer(row)?.europe.includes(index)) return [];
    return recordedSteps({ game: played.game, opponent: game.opponent, ...cupShotTotals(played.game.shots) }, row.club,
      { ...played.view, mark: played.mark }, { review });
  }
  let planStep: CupStep | undefined;
  if (game && row.playedLeague?.tiePlans) {
    const ledger = readCareerPlayedLeague(row);
    if (!ledger) return [];
    const plan = planForLeg(ledger.tiePlans, game);
    if (plan) {
      const selection = row.pokalPlayer && readPokalPlayer(row);
      if (row.pokalPlayer && !selection) return [];
      const benched = selection && !selection.europe.includes(index);
      const labels = { PO: 'Play-off', R16: 'Round of 16', QF: 'Quarter-final', SF: 'Semi-final' };
      if (shown.round !== labels[plan.round] + ', leg ' + plan.leg || shown.opponent !== plan.opponent
        || shown.home !== plan.home || shown.playerGoals !== (benched ? undefined : game.playerGoals)
        || game.goalsFor !== score[0] || game.goalsAgainst !== score[1]) return [];
      planStep = { label: 'Your plan', score: [0, 0],
        detail: groupPlanLabels[plan.call] + (plan.home ? ' · Home' : ' · Away') };
      if (plan.leg === 1) {
        const credit = benched ? 'You didn’t play' : 'You scored ' + game.playerGoals;
        return [planStep, { label: 'First leg', score, detail: credit + ' · Return leg to come' }];
      }
    }
  }
  if (!game?.decidedBy || !['aggregate', 'extraTime', 'penalties', 'awayGoals'].includes(game.decidedBy)
    || typeof game.won !== 'boolean' || game.opponent !== shown.opponent || game.goalsFor !== score[0] || game.goalsAgainst !== score[1]
    || typeof game.home !== 'boolean' || (game.leg !== 1 && game.leg !== 2) || game.playerGoals > game.goalsFor) return [];
  const first = game.leg === 2 ? firstLeg(run.matches[knockout - 1], game) : null;
  if (game.leg === 2 && !first) return [];
  const european = run.cup === 'ucl' || (run.cup === undefined && run.competition === periodFor(row.year).name);
  if (european && game.round === 'Final' && (first || row.championsLeague !== game.won)) return [];
  const awayRule = european && !!first && row.year >= UCL_AWAY_GOALS.introduced && row.year <= UCL_AWAY_GOALS.lastSeason;
  // The rule reader assigns leg one to the home team. Invert both
  // scorelines if our club hosted the second game.
  const flipped = !!first && game.home;
  const leg = ([us, them]: Score) => ({ homeGoals: flipped ? them : us, awayGoals: flipped ? us : them });
  const outcome = (second: Score) => uclTieOutcome({ leg1: first ? leg(first) : undefined, leg2: leg(second) }, awayRule);
  const total = first ? plus(first, score) : score;
  if (!count(total[0]) || !count(total[1]) || game.aggFor !== total[0] || game.aggAgainst !== total[1]) return [];
  const result = outcome(score);
  if (result.winner === null) {
    if (game.decidedBy !== 'penalties') return [];
  } else {
    const reason = result.byAwayGoals ? 'awayGoals' : game.afterExtraTime ? 'extraTime' : 'aggregate';
    if (game.decidedBy !== reason || game.won !== (result.winner === (flipped ? 'away' : 'home'))
      || game.pensFor !== undefined || game.pensAgainst !== undefined) return [];
  }
  const steps: CupStep[] = [];
  if (first) steps.push({ label: 'First leg', score: first });
  if (planStep) steps.push(planStep);
  if (game.afterExtraTime) {
    if (!count(game.etFor) || !count(game.etAgainst) || game.etFor > score[0] || game.etAgainst > score[1]) return [];
    const regulation: Score = [score[0] - game.etFor, score[1] - game.etAgainst];
    if (outcome(regulation).winner !== null) return [];
    steps.push({ label: '90 minutes', score: regulation, detail: first ? aggregate(first, regulation) : undefined });
  } else if (game.etFor !== undefined || game.etAgainst !== undefined || game.decidedBy === 'extraTime') return [];
  steps.push({ label: game.afterExtraTime ? 'After extra time' : first ? 'Second leg' : 'Before penalties',
    score, detail: first ? aggregate(first, score) : undefined });
  if (game.decidedBy !== 'penalties') {
    if (result.byAwayGoals && first) {
      const away = game.home ? first[0] : score[0], conceded = game.home ? score[1] : first[1];
      steps.push({ label: 'Away goals', score, detail: `${away}-${conceded} on away goals` });
    }
    return steps.length > 1 ? steps : [];
  }
  if (!level(total) || !count(game.pensFor) || !count(game.pensAgainst) || game.pensFor === game.pensAgainst
    || game.won !== (game.pensFor > game.pensAgainst)) return [];
  if (game.round === 'Final' && run.finalKick !== undefined) {
    if (row.championsLeague !== game.won) return [];
    const replay = continentalShootoutReplay(run, row.year, row.club);
    if (!replay) return [];
    const { kick, rounds } = replay;
    steps.push({ label: 'Before your fifth kick', score: kick.penaltiesBefore, shootout: true, detail: `The keeper leans ${kick.keeperLean}.` });
    rounds.forEach((pair, i) => steps.push({
      label: i ? `Sudden death · Round ${i}` : 'Your fifth kick',
      score: pair, shootout: true, detail: i ? 'Both teams have taken their kicks.'
        : `You aimed ${kick.choice}. The keeper went ${kick.keeperRead}. You ${kick.scored ? 'scored' : 'missed'}.`,
    }));
  } else {
    steps.push({ label: 'Penalty result', score: [game.pensFor, game.pensAgainst], shootout: true,
      detail: 'This save only keeps the shootout total.' });
  }
  return steps;
}
