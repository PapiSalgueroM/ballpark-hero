import { regulation } from './halftime';
import { gap, graded, hit, involvement, roll, stat, type BoxScore, type MatchEngine, type Side } from './teamMatch';
import type { Strategy } from './format';

type LeagueLine = ReturnType<typeof emptyLine>;
type RugbyUnit = Strategy & Partial<{ starts: number; defence: number; completion: number; attack: number; exposure: number; kicking: boolean }>;

export const rugbyLeagueUnits: Record<string, RugbyUnit> = {
  Fullback: { name: 'Fullback-led returns', description: 'Start more sets with good field position. Keeping a second outlet near the return gives opponents more room to finish.', starts: 8, exposure: 0.027 },
  'Outside back': { name: 'Edge attack unit', description: 'Finish more sets with a try by attacking wide. Riskier passes reduce set completion.', completion: -0.070, attack: 0.048 },
  Halfback: { name: 'Kick for the corners', description: 'Pin opponents deep with pressure kicks. Conservative fifth-tackle calls create fewer tries for your own side.', kicking: true, attack: -0.029 },
  Hooker: { name: 'Fast ruck unit', description: 'Get across the advantage line early in sets. Forcing the pace leads to more incomplete sets.', starts: 4, completion: -0.027, attack: 0.017 },
  'Middle forward': { name: 'Power through the middle', description: 'Earn more metres and hold opposing runs short. A narrower attack offers fewer try chances on the edges.', starts: 5, defence: 1.25, attack: -0.016 },
};

function emptyLine() {
  return {
    score: 0, tries: 0, goals: 0, fieldGoals: 0, completed: 0, runs: 0, metres: 0, tackles: 0,
    personalTries: 0, tryAssists: 0, kicks: 0, kickMetres: 0, errors: 0, missedTackles: 0,
    teamMetres: 0, returnMetres: 0, pressureKicks: 0, pinnedBack: false,
  };
}

function rugbySet(side: Side, other: Side, line: LeagueLine, defence: LeagueLine, rng: () => number) {
  const advantage = gap(side, other);
  const unit = side.coachRole ? rugbyLeagueUnits[side.coachRole] : undefined;
  const opposingUnit = other.coachRole ? rugbyLeagueUnits[other.coachRole] : undefined;
  const half = side.role === 'Halfback';
  const edge = side.role === 'Outside back' || side.role === 'Fullback';
  const hooker = side.role === 'Hooker';
  const middle = side.role === 'Middle forward';
  const decider = other.role === 'Middle forward' || other.role === 'Hooker';
  const finishSet = hit(rng, 0.78 - side.plan.risk * 0.46 + advantage * 0.20 + side.composure * 0.20 + (unit?.completion ?? 0));
  const plays = finishSet ? 5 : roll(rng, 1, 4);
  let metres = (unit?.starts ?? 0) - (line.pinnedBack ? 24 : 0);
  line.teamMetres += unit?.starts ?? 0;
  if (side.coachRole === 'Fullback') line.returnMetres += unit?.starts ?? 0;
  line.pinnedBack = false;
  for (let play = 0; play < plays; play++) {
    const carries = hit(rng, 0.39 + (edge ? 0.27 : middle ? 0.16 : half || hooker ? -0.18 : 0));
    const runner = side.role && carries && hit(rng, involvement(side, middle ? 0.25 : half ? 0.15 : 0.13));
    const gain = roll(rng, carries ? 4 : 2, carries ? 17 : 11)
      + Math.round(advantage * 11 + (runner ? side.execution * 9 : 0) - (carries ? opposingUnit?.defence ?? 0 : 0));
    metres += Math.max(0, gain);
    line.teamMetres += Math.max(0, gain);
    if (runner) {
      line.runs++;
      line.metres += Math.max(0, gain);
    }
    if (other.role && hit(rng, involvement(other, decider ? 0.34 : 0.10))) {
      if (hit(rng, 0.91 + other.execution * 0.23 - side.plan.risk * 0.12)) defence.tackles++;
      else defence.missedTackles++;
    }
  }
  if (!finishSet) {
    if (side.role && hit(rng, involvement(side, edge ? 0.18 : 0.09))) line.errors++;
    return;
  }
  line.completed++;
  const tryChance = 0.073 + metres * 0.00095 + advantage * 0.20 + side.plan.risk * 0.13 + (unit?.attack ?? 0) + (opposingUnit?.exposure ?? 0);
  if (hit(rng, tryChance)) {
    line.tries++;
    line.score += 4;
    if (hit(rng, 0.74 + advantage * 0.14)) {
      line.goals++;
      line.score += 2;
    }
    if (side.role && hit(rng, involvement(side, edge ? 0.27 : 0.085))) line.personalTries++;
    else if ((half || hooker || side.role === 'Fullback') && hit(rng, involvement(side, (half ? 0.40 : 0.19) + side.creativity * 0.22))) line.tryAssists++;
  } else if (hit(rng, 0.033 + side.plan.defence * 0.14)) {
    line.goals++;
    line.score += 2;
  } else if (unit?.kicking && hit(rng, 0.58 + side.creativity * 0.21)) {
    line.pressureKicks++;
    defence.pinnedBack = true;
  } else if ((half || hooker || side.role === 'Fullback') && hit(rng, involvement(side, half ? 0.73 : 0.12))) {
    line.kicks++;
    line.kickMetres += roll(rng, 27, 56);
  }
}

function nrlBox(side: Side, line: LeagueLine, rival: LeagueLine, sets: number): BoxScore {
  const team = [stat('Tries', line.tries), stat('Goals', line.goals), stat('Completed sets', `${line.completed}/${sets}`)];
  if (side.coachRole === 'Fullback') team.push(stat('Return metres gained', line.returnMetres));
  if (side.coachRole === 'Hooker') team.push(stat('Team run metres', line.teamMetres));
  if (side.coachRole === 'Outside back') team.push(stat('Tries per completed set', line.completed ? (line.tries / line.completed).toFixed(2) : '0.00'));
  if (side.coachRole === 'Halfback') team.push(stat('Pressure kicks', line.pressureKicks));
  if (side.coachRole === 'Middle forward') team.push(stat('Opponent run metres', rival.teamMetres));
  const possession = [stat('Runs', line.runs), stat('Run metres', line.metres), stat('Tries', line.personalTries)];
  const handling = [stat('Tackles', line.tackles), stat('Missed tackles', line.missedTackles), stat('Errors', line.errors)];
  const kicking = [stat('Try assists', line.tryAssists), stat('Kicks', line.kicks), stat('Kick metres', line.kickMetres)];
  const positions = {
    Fullback: { values: [...possession, stat('Try assists', line.tryAssists)], grade: 29 + line.metres * 0.12 + line.personalTries * 9 + line.tryAssists * 6 - line.errors * 4 },
    'Outside back': { values: [...possession, stat('Errors', line.errors)], grade: 31 + line.metres * 0.12 + line.personalTries * 10 - line.errors * 3 },
    'Middle forward': { values: [...possession, ...handling], grade: 22 + line.metres * 0.096 + line.tackles * 0.37 - line.missedTackles * 1.6 + line.personalTries * 7 },
    Halfback: { values: [...kicking, stat('Tries', line.personalTries), stat('Errors', line.errors)], grade: 28 + line.kickMetres * 0.022 + line.tryAssists * 12 + line.personalTries * 8 - line.errors * 3 },
    Hooker: { values: [...handling, stat('Try assists', line.tryAssists), stat('Run metres', line.metres)], grade: 27 + line.tackles * 0.48 + line.tryAssists * 8 + line.metres * 0.10 - line.missedTackles * 2 },
  };
  const player = side.role ? positions[side.role as keyof typeof positions] : undefined;
  return {
    score: line.score, stats: player?.values ?? [...team, stat('Field goals', line.fieldGoals)],
    note: `${side.entrant.team} completed ${line.completed} of ${sets} sets and scored ${line.tries} tries.`,
    performance: graded((player?.grade ?? 50) + (line.score - rival.score) * (side.role ? 0.3 : 1.3)),
  };
}

export const playRugbyLeague: MatchEngine = (home, away, rng, restart) => {
  const h = emptyLine(), a = emptyLine();
  const sets = roll(rng, 34, 42) + Math.round((home.plan.tempo + away.plan.tempo) * 3);
  const game = regulation(home, away, sets, 3, restart, (host, visitor) => {
    rugbySet(host, visitor, h, a, rng);
    rugbySet(visitor, host, a, h, rng);
  }, () => [h.score, a.score], count => [nrlBox(home, h, a, count), nrlBox(away, a, h, count)]);
  let finish: string | undefined;
  if (h.score === a.score) {
    const attacks = [[game.home, game.away, h], [game.away, game.home, a]] as const;
    for (const [side, rival, line] of hit(rng, 0.5) ? attacks : [attacks[1], attacks[0]]) {
      if (!hit(rng, 0.32 + gap(side, rival) * 0.25 + side.composure * 0.18)) continue;
      line.fieldGoals++;
      line.score++;
      finish = 'Golden point';
      break;
    }
  }
  return { ...(game.interval && { interval: game.interval }), home: nrlBox(home, h, a, game.count), away: nrlBox(away, a, h, game.count), finish };
};
