import { regulation } from './halftime';
import { gap, graded, hit, involvement, onFieldShare, roll, stat, type BoxScore, type MatchEngine, type Side } from './teamMatch';
import type { Strategy } from './format';

type FootballLine = ReturnType<typeof emptyLine>;
type FootballUnit = Strategy & Partial<{ pass: number; accuracy: number; rushGain: number; explosive: number; turnovers: number; coverage: number; runFit: number }>;

export const footballUnits: Record<string, FootballUnit> = {
  Quarterback: { name: 'Quarterback-led offence', description: 'Throw more often and complete more passes. The run game gives up blocking support.', pass: 0.14, accuracy: 0.055, rushGain: -0.9 },
  'Running back': { name: 'Backfield-first offence', description: 'Run more often and improve rushing gains. The passing game gets fewer favourable looks.', pass: -0.18, rushGain: 1.55, accuracy: -0.035 },
  'Wide receiver': { name: 'Vertical receiving unit', description: 'Stretch coverage for more explosive catches. Deeper reads raise the interception risk.', pass: 0.09, explosive: 0.09, turnovers: 0.018 },
  Linebacker: { name: 'Run-fit front', description: 'Meet runners closer to the line. Bringing support inside gives opposing passers more room.', runFit: 1.65, coverage: -0.045 },
  Cornerback: { name: 'Coverage-first secondary', description: 'Contest more passes and improve turnover chances. Give up some support against the run.', coverage: 0.085, runFit: -0.9 },
};

function emptyLine() {
  return {
    score: 0, firstDowns: 0, yards: 0, takeaways: 0, snaps: 0,
    teamPasses: 0, teamCompletions: 0, teamPassYards: 0, teamRushYards: 0, passStops: 0,
    passes: 0, completions: 0, passYards: 0, passTd: 0, interceptions: 0,
    carries: 0, rushYards: 0, rushTd: 0, targets: 0, catches: 0, recYards: 0, recTd: 0,
    tackles: 0, sacks: 0, defInts: 0, brokenUp: 0,
  };
}

function footballDrive(side: Side, other: Side, line: FootballLine, defence: FootballLine, rng: () => number, overtime: boolean) {
  const advantage = gap(side, other);
  const unit = side.coachRole ? footballUnits[side.coachRole] : undefined;
  const opposingUnit = other.coachRole ? footballUnits[other.coachRole] : undefined;
  let remaining = overtime ? 25 : 100 - roll(rng, 18, 33);
  let toGo = Math.min(10, remaining);
  let down = 1;
  const offence = side.role === 'Quarterback' || side.role === 'Running back' || side.role === 'Wide receiver';
  const onField = offence && hit(rng, involvement(side, side.role === 'Quarterback' ? 0.89 : 0.8));
  const defender = other.role === 'Linebacker' || other.role === 'Cornerback';
  for (let snap = 0; snap < 16; snap++) {
    if (down === 4) {
      const go = remaining > 37 && remaining <= 60 && toGo <= 2 && hit(rng, 0.28 + side.plan.risk * 2);
      if (!go) {
        if (remaining <= 37 && hit(rng, 0.96 - remaining * 0.009 + advantage * 0.22)) line.score += 3;
        return;
      }
    }
    const passing = hit(rng, 0.50 + (toGo - 6) * 0.022 + side.plan.tempo * 0.06 + (unit?.pass ?? 0));
    const qb = onField && side.role === 'Quarterback';
    const runner = onField && side.role === 'Running back' && !passing && hit(rng, onFieldShare(side, 0.75));
    const target = onField && side.role === 'Wide receiver' && passing && hit(rng, onFieldShare(side, 0.3));
    const defended = defender && hit(rng, involvement(other, other.role === 'Linebacker' ? 0.22 : 0.13));
    if (onField) line.snaps++;
    if (defended) defence.snaps++;
    const sack = passing && hit(rng, 0.052 - advantage * 0.13 + other.plan.defence * 0.15);
    const interceptionRisk = passing ? (unit?.turnovers ?? 0) + (opposingUnit?.coverage ?? 0) * 0.15 : 0;
    const turnover = !sack && hit(rng, (passing ? 0.021 : 0.011) + side.plan.risk * 0.10 - advantage * 0.038 - side.composure * 0.023 + interceptionRisk);
    if (passing && !sack) line.teamPasses++;
    if (qb && passing && !sack) line.passes++;
    if (target && !sack) line.targets++;
    if (runner) line.carries++;
    if (turnover) {
      defence.takeaways++;
      if (qb && passing) line.interceptions++;
      if (defended && passing) defence.defInts++;
      return;
    }
    const complete = passing && !sack && hit(rng, 0.63 + advantage * 0.35
      + (qb || target ? side.execution * 0.20 + side.creativity * 0.08 : 0) + (unit?.accuracy ?? 0) - (opposingUnit?.coverage ?? 0));
    const breakaway = (complete || !passing) && hit(rng, 0.07 + advantage * 0.10 + side.plan.risk * 0.2
      + (runner || target ? side.creativity * 0.16 : 0) + (complete ? unit?.explosive ?? 0 : 0));
    const runGain = passing ? 0 : (unit?.rushGain ?? 0) - (opposingUnit?.runFit ?? 0);
    const rawGain = sack ? -roll(rng, 3, 9) : complete
      ? (breakaway ? roll(rng, 20, 48) : roll(rng, 3, 18))
      : passing ? 0 : breakaway ? roll(rng, 12, 32) : roll(rng, -2, 10);
    const gain = Math.max(remaining - 100, Math.min(remaining, Math.round(rawGain + runGain)));
    line.yards += gain;
    remaining -= gain;
    if (complete) { line.teamCompletions++; line.teamPassYards += gain; }
    if (passing && !complete && !sack) defence.passStops++;
    if (!passing) line.teamRushYards += gain;
    if (qb && complete) { line.completions++; line.passYards += gain; }
    if (target && complete) { line.catches++; line.recYards += gain; }
    if (runner) line.rushYards += gain;
    if (defended) {
      if (sack || !passing || complete) defence.tackles++;
      if (sack) defence.sacks++;
      if (passing && !complete && !sack) defence.brokenUp++;
    }
    if (remaining <= 0) {
      line.score += hit(rng, 0.96) ? 7 : 6;
      if (qb && complete) line.passTd++;
      if (target && complete) line.recTd++;
      if (runner) line.rushTd++;
      return;
    }
    if (remaining >= 100) {
      defence.score += 2;
      return;
    }
    toGo -= gain;
    if (toGo <= 0) {
      line.firstDowns++;
      down = 1;
      toGo = Math.min(10, remaining);
    } else if (++down > 4) return;
  }
}

function footballBox(side: Side, line: FootballLine, opponent: FootballLine): BoxScore {
  const team = [stat('Total yards', line.yards), stat('First downs', line.firstDowns), stat('Takeaways', line.takeaways)];
  if (side.coachRole) team.push(stat('Passing attempts', line.teamPasses), stat('Rushing yards', line.teamRushYards));
  if (side.coachRole === 'Quarterback' || side.coachRole === 'Wide receiver') {
    team.push(stat(side.coachRole === 'Quarterback' ? 'Completions' : 'Passing yards',
      side.coachRole === 'Quarterback' ? line.teamCompletions : line.teamPassYards));
  }
  if (side.coachRole === 'Linebacker') team.push(stat('Rushing yards allowed', opponent.teamRushYards));
  if (side.coachRole === 'Cornerback') team.push(stat('Forced incompletions', line.passStops));
  const roleStats = {
    Quarterback: { values: [stat('Completions / attempts', `${line.completions}/${line.passes}`), stat('Passing yards', line.passYards), stat('Passing TDs', line.passTd), stat('Interceptions thrown', line.interceptions)], grade: 34 + line.passYards * 0.105 + line.passTd * 7 - line.interceptions * 9 },
    'Running back': { values: [stat('Carries', line.carries), stat('Rushing yards', line.rushYards), stat('Rushing TDs', line.rushTd)], grade: 32 + line.rushYards * 0.24 + line.rushTd * 8 },
    'Wide receiver': { values: [stat('Catches / targets', `${line.catches}/${line.targets}`), stat('Receiving yards', line.recYards), stat('Receiving TDs', line.recTd)], grade: 34 + line.recYards * 0.24 + line.recTd * 8 },
    Linebacker: { values: [stat('Tackles', line.tackles), stat('Sacks', line.sacks), stat('Interceptions', line.defInts)], grade: 29 + line.tackles * 1.7 + line.sacks * 5 + line.defInts * 9 },
    Cornerback: { values: [stat('Tackles', line.tackles), stat('Passes defended', line.brokenUp), stat('Interceptions', line.defInts)], grade: 31 + line.tackles * 1.5 + line.brokenUp * 2.7 + line.defInts * 10 },
  };
  const player = side.role ? roleStats[side.role as keyof typeof roleStats] : undefined;
  return {
    score: line.score, stats: player ? [...player.values, stat(player === roleStats.Linebacker || player === roleStats.Cornerback ? 'Defensive involvements' : 'Snaps played', line.snaps)] : team,
    note: `${side.entrant.team} recorded ${line.firstDowns} first downs and forced ${line.takeaways} turnovers.`,
    performance: graded((player?.grade ?? 50) + (line.score - opponent.score) * (player ? 0.2 : 0.75)),
  };
}

export const playCollegeFootball: MatchEngine = (home, away, rng, restart) => {
  const h = emptyLine(), a = emptyLine();
  const drives = roll(rng, 10, 13) + Math.round(home.plan.tempo + away.plan.tempo);
  const game = regulation(home, away, drives, 1, restart, (host, visitor) => {
    footballDrive(host, visitor, h, a, rng, false);
    footballDrive(visitor, host, a, h, rng, false);
  }, () => [h.score, a.score], () => [footballBox(home, h, a), footballBox(away, a, h)]);
  const overtime = h.score === a.score;
  for (let i = 0; i < 3 && h.score === a.score; i++) {
    footballDrive(game.home, game.away, h, a, rng, true);
    footballDrive(game.away, game.home, a, h, rng, true);
  }
  if (h.score === a.score) (hit(rng, 0.5 + (game.home.strength - game.away.strength) * 0.5) ? h : a).score += 2;
  return { ...(game.interval && { interval: game.interval }), home: footballBox(home, h, a), away: footballBox(away, a, h), ...(overtime && { finish: 'Overtime' }) };
};
