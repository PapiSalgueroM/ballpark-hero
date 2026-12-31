import { regulation } from './halftime';
import { gap, graded, hit, involvement, onFieldShare, roll, stat, type BoxScore, type MatchEngine, type Side } from './teamMatch';
import type { Strategy } from './format';

type CourtLine = ReturnType<typeof emptyLine>;
type BasketballUnit = Strategy & Partial<{ security: number; threeShare: number; pressure: number; shooting: number; glass: number; transition: number; rim: number; paint: number; fouls: number }>;

export const basketballUnits: Record<string, BasketballUnit> = {
  'Point guard': { name: 'Lead-guard rotation', description: 'Keep the ball with the lead guard and cut turnovers. Slower creation produces fewer threes.', security: 0.046, threeShare: -0.09 },
  'Shooting guard': { name: 'Perimeter shooting unit', description: 'Generate more threes with better spacing. Guards sacrifice position on the offensive glass.', threeShare: 0.16, shooting: 0.022, glass: -0.07 },
  Wing: { name: 'Two-way wing unit', description: 'Press passing lanes to force turnovers. The extra defensive workload lowers shot efficiency.', pressure: 0.049, shooting: -0.026, paint: -0.013 },
  'Power forward': { name: 'Crash the glass', description: 'Earn more second chances through offensive rebounds. Concede cleaner looks when opponents run.', glass: 0.12, transition: 0.033 },
  Center: { name: 'Rim-first rotation', description: 'Play through the paint and contest shots at the rim. More interior contact gives opponents extra free throws.', threeShare: -0.10, paint: 0.036, rim: 0.048, fouls: 0.027 },
};

function emptyLine() {
  return { score: 0, teamTurnovers: 0, made: 0, teamThrees: 0, offRebounds: 0, minutes: 0, points: 0, attempts: 0,
    baskets: 0, threes: 0, rebounds: 0, assists: 0, steals: 0, blocks: 0, turnovers: 0 };
}

function basketballPossession(side: Side, other: Side, line: CourtLine, defence: CourtLine, rng: () => number) {
  const advantage = gap(side, other);
  const unit = side.coachRole ? basketballUnits[side.coachRole] : undefined;
  const opposingUnit = other.coachRole ? basketballUnits[other.coachRole] : undefined;
  const player = side.role !== undefined && hit(rng, involvement(side, 0.78));
  const playerDefends = other.role !== undefined && hit(rng, involvement(other, 0.76));
  const centre = side.role === 'Center';
  const big = centre || side.role === 'Power forward';
  const defendingBig = other.role === 'Center' || other.role === 'Power forward';
  const creator = side.role === 'Point guard';
  if (player) line.minutes++;
  const shotByPlayer = player && hit(rng, onFieldShare(side, side.role === 'Shooting guard' || creator ? 0.29 : 0.23));
  if (hit(rng, 0.18 + side.plan.risk * 0.27 - advantage * 0.19 - side.composure * 0.12 - (unit?.security ?? 0) + (opposingUnit?.pressure ?? 0))) {
    line.teamTurnovers++;
    if (shotByPlayer) line.turnovers++;
    if (playerDefends && hit(rng, other.role === 'Point guard' || other.role === 'Wing' ? 0.19 : 0.12)) defence.steals++;
    return;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    const shotProfile = shotByPlayer && centre ? 0.14 : shotByPlayer && big ? 0.27 : 0.37;
    const three = hit(rng, shotProfile + side.plan.tempo * 0.12 + (unit?.threeShare ?? 0));
    const fouled = hit(rng, (three ? 0.033 : 0.13 + (opposingUnit?.fouls ?? 0)) + side.plan.risk * 0.12);
    if (fouled) {
      const shots = three ? 3 : 2;
      for (let i = 0; i < shots; i++) {
        if (hit(rng, 0.72 + (shotByPlayer ? side.composure * 0.25 : 0))) {
          line.score++;
          if (shotByPlayer) line.points++;
        }
      }
      return;
    }
    if (shotByPlayer) line.attempts++;
    const shotQuality = three ? (unit?.shooting ?? 0) : (unit?.paint ?? 0) - (opposingUnit?.rim ?? 0);
    const goal = hit(rng, (three ? 0.333 : 0.50) + advantage * 0.22 + (shotByPlayer ? side.execution * 0.28 : 0)
      + shotQuality + (opposingUnit?.transition ?? 0));
    if (goal) {
      const points = three ? 3 : 2;
      line.score += points;
      line.made++;
      if (three) line.teamThrees++;
      if (shotByPlayer) {
        line.points += points;
        line.baskets++;
        if (three) line.threes++;
      } else if (player && hit(rng, (creator ? 0.22 : 0.09) + side.creativity * 0.2)) line.assists++;
      return;
    }
    if (playerDefends && hit(rng, !three && defendingBig ? 0.085 : 0.021)) defence.blocks++;
    const rebound = hit(rng, 0.25 + side.plan.defence * 0.33 - other.plan.defence * 0.28 + (unit?.glass ?? 0));
    if (rebound) line.offRebounds++;
    if (rebound && player && hit(rng, centre ? 0.42 : big ? 0.32 : 0.15)) line.rebounds++;
    if (!rebound && playerDefends && hit(rng, defendingBig ? 0.36 : 0.17)) defence.rebounds++;
    if (!rebound) return;
  }
}

function basketballBox(side: Side, line: CourtLine, opponent: CourtLine, elapsed: number, possessions: number): BoxScore {
  const stats = side.role ? [
    stat('Minutes', Math.round(elapsed * line.minutes / possessions)), stat('Points', line.points),
    stat('Field goals', `${line.baskets}/${line.attempts}`), stat('Rebounds', line.rebounds), stat('Assists', line.assists),
    side.role === 'Center' || side.role === 'Power forward' ? stat('Blocks', line.blocks)
      : side.role === 'Shooting guard' ? stat('Three-pointers', line.threes) : stat('Steals', line.steals),
  ] : [stat('Possessions', possessions), stat('Field goals made', line.made), stat('Turnovers', line.teamTurnovers)];
  if (side.coachRole) stats.push(stat('Three-pointers made', line.teamThrees));
  if (side.coachRole === 'Point guard') stats.push(stat('Two-pointers made', line.made - line.teamThrees));
  if (side.coachRole === 'Wing') stats.push(stat('Opponent turnovers', opponent.teamTurnovers));
  if (side.coachRole === 'Power forward') stats.push(stat('Offensive rebounds', line.offRebounds));
  if (side.coachRole === 'Center') stats.push(stat('Two-pointers allowed', opponent.made - opponent.teamThrees));
  const grade = side.role ? 23 + line.points * 1.5 + line.rebounds * 1.2 + line.assists * 2.3
    + line.steals * 2 + line.blocks * 2 - line.turnovers * 3 : 50;
  return {
    score: line.score, stats,
    note: `${side.entrant.team} made ${line.made} field goals and committed ${line.teamTurnovers} turnovers.`,
    performance: graded(grade + (line.score - opponent.score) * (side.role ? 0.22 : 0.9)),
  };
}

export const playCollegeBasketball: MatchEngine = (home, away, rng, restart) => {
  const h = emptyLine(), a = emptyLine();
  let possessions = roll(rng, 64, 72) + Math.round((home.plan.tempo + away.plan.tempo) * 4);
  let elapsed = 40;
  const play = (host: Side, visitor: Side) => {
    basketballPossession(host, visitor, h, a, rng);
    basketballPossession(visitor, host, a, h, rng);
  };
  const game = regulation(home, away, possessions, 4, restart, play, () => [h.score, a.score],
    count => [basketballBox(home, h, a, 20, count), basketballBox(away, a, h, 20, count)]);
  possessions = game.count;
  while (h.score === a.score && elapsed < 55) {
    for (let i = 0; i < 8; i++) play(game.home, game.away);
    possessions += 8;
    elapsed += 5;
  }
  if (h.score === a.score) {
    const winner = hit(rng, 0.5 + (game.home.strength - game.away.strength) * 0.4) ? h : a;
    winner.made++;
    winner.score += 2;
  }
  return {
    ...(game.interval && { interval: game.interval }),
    home: basketballBox(home, h, a, elapsed, possessions), away: basketballBox(away, a, h, elapsed, possessions),
    ...(elapsed > 40 && { finish: 'Overtime' }),
  };
};
