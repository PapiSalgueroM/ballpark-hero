import { regulation } from './halftime';
import { gap, graded, hit, involvement, roll, stat, type BoxScore, type MatchEngine, type Side } from './teamMatch';
import type { Strategy } from './format';

type FieldLine = ReturnType<typeof emptyLine>;
type FootyUnit = Strategy & Partial<{ stoppage: number; movement: number; shots: number; conversion: number; resistance: number }>;

export const aussieRulesUnits: Record<string, FootyUnit> = {
  Midfielder: { name: 'Midfield pressure unit', description: 'Win more stoppages and turn them into forward entries. Commit extra players around the ball and leave space behind it.', stoppage: 0.17, resistance: -0.044 },
  'Key forward': { name: 'Tall marking forward line', description: 'Take more shots and convert more of them. The taller unit has a harder time advancing the ball in open play.', shots: 0.085, conversion: 0.056, movement: -0.055 },
  'Key defender': { name: 'Intercepting back line', description: 'Break up more opposition entries. A conservative kick-out makes your own advance slower.', resistance: 0.11, movement: -0.063 },
  Ruck: { name: 'Stoppage-first ruck unit', description: 'Build around the first touch at stoppages. Bigger bodies have less speed through open play.', stoppage: 0.26, movement: -0.082 },
};

function emptyLine() {
  return {
    goals: 0, behinds: 0, entries: 0, disposals: 0, marks: 0, tackles: 0, clearances: 0,
    hitouts: 0, inside50s: 0, intercepts: 0, personalGoals: 0, personalBehinds: 0, stoppages: 0, stoppageEntries: 0, forcedStops: 0,
  };
}

function insideFifty(side: Side, other: Side, line: FieldLine, defence: FieldLine, rng: () => number) {
  const advantage = gap(side, other);
  const unit = side.coachRole ? aussieRulesUnits[side.coachRole] : undefined;
  const opposingUnit = other.coachRole ? aussieRulesUnits[other.coachRole] : undefined;
  const ruck = side.role === 'Ruck';
  const mid = side.role === 'Midfielder';
  const forward = side.role === 'Key forward';
  const defender = other.role === 'Key defender';
  const stoppage = hit(rng, 0.42);
  if (stoppage) line.stoppages++;
  if (stoppage && ruck && hit(rng, involvement(side, 0.79))) line.hitouts++;
  if (stoppage && other.role === 'Ruck' && hit(rng, involvement(other, 0.43))) defence.hitouts++;
  if (stoppage && mid && hit(rng, involvement(side, 0.25))) line.clearances++;

  const shape = stoppage ? unit?.stoppage ?? 0 : unit?.movement ?? 0;
  const stops = hit(rng, 0.23 - advantage * 0.39 - side.creativity * 0.20 - shape + (opposingUnit?.resistance ?? 0));
  const disposals = roll(rng, 2, stops ? 4 : 6);
  for (let i = 0; i < disposals; i++) {
    const touched = side.role && hit(rng, involvement(side, mid ? 0.125 : forward ? 0.060 : 0.083));
    if (!touched) continue;
    line.disposals++;
    if (hit(rng, forward ? 0.27 : 0.17)) line.marks++;
    if (i === disposals - 1 && !stops) line.inside50s++;
  }
  if (other.role && hit(rng, involvement(other, other.role === 'Midfielder' ? 0.105 : 0.065))) defence.tackles++;
  if (stops) {
    defence.forcedStops++;
    if (defender && hit(rng, involvement(other, 0.38))) {
      defence.intercepts++;
      defence.marks++;
      defence.disposals++;
    }
    return;
  }

  line.entries++;
  if (stoppage) line.stoppageEntries++;
  const shot = hit(rng, 0.48 + advantage * 0.28 + side.plan.risk * 0.25 + (unit?.shots ?? 0));
  if (!shot) return;
  const named = !!side.role && hit(rng, involvement(side, forward ? 0.30 : mid ? 0.12 : 0.05));
  // This scoring kick follows the inside-50 entry and is a separate disposal.
  if (named) line.disposals++;
  const goal = hit(rng, 0.56 + advantage * 0.16 + (named ? side.execution * 0.24 + side.composure * 0.12 : 0) + (unit?.conversion ?? 0));
  if (goal) {
    line.goals++;
    if (named) line.personalGoals++;
  } else {
    line.behinds++;
    if (named) line.personalBehinds++;
  }
}

const points = (line: FieldLine) => line.goals * 6 + line.behinds;

function aflBox(side: Side, line: FieldLine, rivalPoints: number): BoxScore {
  const score = points(line);
  const team = [stat('Goals', line.goals), stat('Behinds', line.behinds), stat('Inside 50s', line.entries)];
  if (side.coachRole === 'Midfielder') team.push(stat('Entries from stoppages', line.stoppageEntries));
  if (side.coachRole === 'Ruck') team.push(stat('Stoppages converted to entries', `${line.stoppageEntries}/${line.stoppages}`));
  if (side.coachRole === 'Key forward') team.push(stat('Scoring shots', line.goals + line.behinds));
  if (side.coachRole === 'Key defender') team.push(stat('Advances stopped', line.forcedStops));
  const play = {
    Midfielder: { values: [stat('Clearances', line.clearances), stat('Inside 50s', line.inside50s), stat('Tackles', line.tackles)], grade: 22 + line.disposals * 0.68 + line.clearances * 1.5 + line.tackles * 0.66 },
    'Key forward': { values: [stat('Goals', line.personalGoals), stat('Behinds', line.personalBehinds), stat('Marks', line.marks)], grade: 23 + line.disposals * 0.49 + line.personalGoals * 6.5 + line.marks * 1.5 },
    'Key defender': { values: [stat('Intercepts', line.intercepts), stat('Marks', line.marks), stat('Tackles', line.tackles)], grade: 23 + line.disposals * 0.54 + line.intercepts * 2.3 + line.tackles * 1.4 },
    Ruck: { values: [stat('Hitouts', line.hitouts), stat('Marks', line.marks), stat('Tackles', line.tackles)], grade: 24 + line.hitouts * 0.47 + line.disposals * 0.50 + line.tackles * 1.2 },
  };
  const player = side.role ? play[side.role as keyof typeof play] : undefined;
  return {
    score, mark: `${line.goals}.${line.behinds} (${score})`,
    stats: player ? [stat('Disposals', line.disposals), ...player.values] : team,
    note: `${side.entrant.team} kicked ${line.goals} goals and ${line.behinds} behinds from ${line.entries} forward entries.`,
    performance: graded((player?.grade ?? 50) + (score - rivalPoints) * (side.role ? 0.13 : 0.55)),
  };
}

export const playAussieRules: MatchEngine = (home, away, rng, restart) => {
  const h = emptyLine(), a = emptyLine();
  const visits = roll(rng, 55, 70) + Math.round((home.plan.tempo + away.plan.tempo) * 4);
  const game = regulation(home, away, visits, 4, restart, (host, visitor) => {
    insideFifty(host, visitor, h, a, rng);
    insideFifty(visitor, host, a, h, rng);
  }, () => [points(h), points(a)], () => [aflBox(home, h, points(a)), aflBox(away, a, points(h))]);
  return { ...(game.interval && { interval: game.interval }), home: aflBox(home, h, points(a)), away: aflBox(away, a, points(h)) };
};
