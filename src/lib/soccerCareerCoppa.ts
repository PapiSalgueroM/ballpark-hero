import { clubKeyOf } from '@/data/clubRivalries';
import { coppaMark, runCoppaMatch, selection, type CoppaDay, type CoppaProgress, type CoppaRecord,
  type CoppaSheet, type CoppaView } from './soccerCareerCoppaMatch';
import { coppaRules, frenchFinalVenue } from './soccerCareerCoppaRules';
import { frenchCupDraw, frenchCupFixtures, frenchCupHosts, isFrenchCupSeason } from './soccerCareerCoupeCalendar';
import { keyedRng } from './keyedRng';
import { coppaDraws, italianCupDraws, latestItalianCup, type ItalianCupThrough } from './soccerCareerCoppaCalendar';
import { italianCalendar } from './soccerCareerHistoricalSerieA';
import { playedLeagueStats, readPlayedLeague, type PlayedLeague } from './soccerCareerPlayedLeague';
import { leagueAbsences } from './soccerCareerPersonalDiscipline';
import { simulateShootout } from './soccerCareerCupMoments';
import { samePokalFacts } from './soccerCareerPokal';
import { clubTieOutcome } from './uclTieRule';
import type { CupRun, CupTie } from './soccerCareerCup';

type Side = 0 | 1;
type Score = [number, number];
export type Leg = {
  sheet?: CoppaSheet;
  date: string; movedFrom?: string; goals: [minute: number, team: Side][]; score: Score; extra?: true;
};
export type CoppaTie = {
  teams: [string, string]; legs: Leg[]; winner: string; total: Score;
  venue?: ReturnType<typeof frenchFinalVenue> | 'Stade Marville, La Courneuve' | 'Stade des Alpes, Grenoble' | 'La Beaujoire, Nantes' | 'Stade Jean Laville, Gueugnon' | 'Stade de Gerland, Lyon' | "Stade de l'Ill, Mulhouse" | 'Stade Félix-Bollaert, Lens'
    | 'Stade Robert-Diochon, Rouen' | "Stade Michel-d'Ornano, Caen"
    | 'Parc des Princes, Paris' | 'Stade Amédée-Domenech, Brive' | 'Stade de la Licorne, Amiens'
    | 'Stade Louis II, Monaco' | 'Stade Gaston Petit, Châteauroux';
  awayGoals?: true; pens?: { kicks: string; first: Side; score: Score };
};
export type CoppaRun = { edition: string; champion: string; club: string; field: CoppaTie[][] }
  & ({ v: 1 } | { v: 2; record: CoppaRecord });
export const coppaRounds = ['Round of 16', 'Quarter-final', 'Semi-final', 'Final'];

export function coppaFormat(year: number, league = 'Serie A') {
  if (league === 'Ligue 1' && coppaRules(year, 'Round of 16', league).straightToPenalties) {
    if (year === 2023) return 'One game per round. Tied after 90 minutes? Go straight to penalties. Only the final at Stade Pierre-Mauroy has extra time.';
    return 'One game per round. Tied after 90 minutes? Go straight to penalties. Only the final in Saint-Denis has extra time.';
  }
  if (league === 'Ligue 1') return 'One match per round. Extra time, then penalties if needed. The final is in Saint-Denis.';
  if (italianCupDraws[year]) {
    const rules = coppaRules(year);
    const semis = rules.awayGoals ? 'Away goals count over those two legs.' : 'Away goals don’t count.';
    const kicks = coppaRules(year, 'Final').straightToPenalties ? ' No extra time in the return legs or final.'
      : coppaRules(year, 'Quarter-final').straightToPenalties ? ' No extra time before the semi-finals.' : '';
    return 'One game per round except the semi-finals. ' + semis + ' The final is one game in ' + rules.finalCity + '.' + kicks;
  }
  return (year === 2007 ? 'The final is one game in Rome.' : 'Even the final has two legs.') + ' Away goals count over two legs.';
}

export function coppaDate(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  return [day, ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1], year].join(' ');
}

function fixtures(league: PlayedLeague) {
  return isFrenchCupSeason(league) ? frenchCupFixtures(league) : italianCalendar(league.year, league.club);
}

export function coppaLeagueDates(league: PlayedLeague) {
  const index = league.members.findIndex(entry => entry.club === league.club);
  return fixtures(league)?.flat().filter(game => game.pair.includes(index)).map(game => game.date) ?? [];
}

// A team that advanced in this save may have a rearranged league game
// on the archive date. Move the cup, never a recorded league fixture.
function calendar(league: PlayedLeague) {
  const busy = new Map<string, Set<string>>();
  for (const game of fixtures(league)?.flat() ?? []) {
    for (const i of game.pair) {
      const team = league.members[i].club;
      if (!busy.has(team)) busy.set(team, new Set());
      busy.get(team)!.add(game.date);
    }
  }
  return (teams: string[], token: string) => {
    const month = token.slice(0, 2);
    const slot = [league.year + Number(month <= '07'), month, token.slice(2)].join('-');
    const day = (n: number) => new Date(Date.parse(slot) + n * 86400000).toISOString().slice(0, 10);
    const open = (date: string) => teams.every(club => !busy.get(club)?.has(date));
    // Ligue 1 in 2003/04. Toulouse have no free midweek between 14 and 19 March.
    if (league.league === 'Ligue 1' && (slot === '2004-03-16' || slot === '2004-03-17' || slot === '2004-04-28')
      && ![-2, -1, 0, 1, 2].every(i => open(day(i)))) {
      return { date: slot === '2004-03-16' ? '2004-03-17' : slot === '2004-03-17' ? '2004-03-10' : '2004-04-27', movedFrom: slot };
    }
    // PSG play on 17 and 22 April. Neither quarter-final date gives
    // them two clear days each side. Nice and Lyon can swap dates.
    if (league.league === 'Ligue 1' && (slot === '2005-04-19' || slot === '2005-04-20')
      && ![-2, -1, 0, 1, 2].every(i => open(day(i)))) {
      return { date: slot === '2005-04-19' ? '2005-04-20'
        : !open(day(-3)) ? '2005-04-13' : '2005-04-19', movedFrom: slot };
    }
    // Sochaux played on 9 April. In an alternate final, use the last
    // common midweek before round 36 when either finalist needs it.
    if (league.league === 'Ligue 1' && (slot === '2006-04-11' || slot === '2006-04-29')
      && ![-2, -1, 0, 1, 2].every(i => open(day(i)))) {
      return { date: slot === '2006-04-11' ? '2006-04-12' : '2006-04-26', movedFrom: slot };
    }
    // Both League Cup finalists have a league game on 18 April.
    // If either reaches a cup semifinal, the next clear midweek is 25 April.
    if (league.league === 'Ligue 1' && (slot === '2007-04-17' || slot === '2007-04-18')
      && ![-2, -1, 0, 1, 2].every(i => open(day(i)))) {
      return { date: '2007-04-25', movedFrom: slot };
    }
    // Marseille play Bordeaux on Sunday 4 May. Only their side of the
    // draw can need the other semifinal date for two clear days of rest.
    if (league.league === 'Ligue 1' && slot === '2008-05-06' && ![-2, -1, 0, 1, 2].every(i => open(day(i)))) {
      return { date: '2008-05-07', movedFrom: slot };
    }
    // Lyon can advance into the Tuesday quarter and has a Friday league
    // game against PSG in April. Lorient can also need the later semi.
    if (league.league === 'Ligue 1' && (slot === '2009-03-17' || slot === '2009-04-21' || slot === '2009-04-22')
      && ![-2, -1, 0, 1, 2].every(i => open(day(i)))) {
      return { date: slot === '2009-03-17' ? '2009-03-18' : '2009-04-29', movedFrom: slot };
    }
    // Bordeaux and Sochaux have catch-up games on 14 April 2010.
    // Only the actual finalists and their opponents played early in
    // round 35. Give alternate finalists two clear days either side.
    if (league.league === 'Ligue 1' && (slot === '2010-04-13' || slot === '2010-05-01')
      && ![-2, -1, 0, 1, 2].every(i => open(day(i)))) {
      return { date: slot === '2010-04-13' ? '2010-04-21' : '2010-05-18', movedFrom: slot };
    }
    // The actual finalists had round 36 on 18 May. Alternate teams
    // playing on final weekend can use the Wednesday between 37 and 38.
    if (league.league === 'Ligue 1' && slot === '2011-05-14' && ![-2, -1, 0, 1, 2].every(i => open(day(i)))) {
      return { date: '2011-05-25', movedFrom: slot };
    }
    // Both April semi-finals can run into Marseille vs Montpellier.
    // In other draws PSG and Bordeaux need two clear days after 8 April.
    if (league.league === 'Ligue 1' && league.year === 2011) {
      if ((slot === '2012-04-10' || slot === '2012-04-11') &&
          teams.some(team => team === 'Montpellier' || team === 'Marseille')) {
        return { date: '2012-04-04', movedFrom: slot };
      }
      if (slot === '2012-04-10' && teams.some(team => team === 'PSG' || team === 'Bordeaux')) {
        return { date: '2012-04-11', movedFrom: slot };
      }
      // Leave all 38 league dates intact. Use the Saturday after the
      // season only for finalists playing on the original weekend.
      if (slot === '2012-04-28' && ![-2, -1, 0, 1, 2].every(i => open(day(i)))) {
        return { date: '2012-05-26', movedFrom: slot };
      }
    }
    // Lille and Sochaux play on 14 April. Lille also play on 10 May.
    // Keep two full days off around both alternate rounds.
    if (league.league === 'Ligue 1' && slot === '2013-04-16' && teams.some(t => t === 'Sochaux' || t === 'Lille')) {
      return { date: '2013-04-17', movedFrom: slot };
    }
    if (league.league === 'Ligue 1' && slot === '2013-05-08' && teams.includes('Lille')) {
      return { date: '2013-05-15', movedFrom: slot };
    }
    // Article 516 requires two full days off. Nice play on 28 March.
    // An alternate finalist can play on 2 or 4 May. Lille also play
    // on 27 April, so the earlier midweek cannot work for them.
    if (league.league === 'Ligue 1' && slot === '2014-03-26' && teams.includes('Nice')) {
      return { date: '2014-04-02', movedFrom: slot };
    }
    if (league.league === 'Ligue 1' && slot === '2014-05-03' && ![-1, 0, 1].every(i => open(day(i)))) {
      return { date: teams.includes('Lille') ? '2014-05-14' : '2014-04-30', movedFrom: slot };
    }
    // Leave two whole rest days around alternate 2014/15 ties.
    // Metz play on 7 March. Monaco play on both 7 and 10 April.
    if (league.league === 'Ligue 1' && slot === '2015-03-05' && teams.includes('Metz')) {
      return { date: '2015-03-04', movedFrom: slot };
    }
    if (league.league === 'Ligue 1' && slot === '2015-04-08' && teams.includes('Monaco')) {
      return { date: '2015-04-15', movedFrom: slot };
    }
    // In an alternate 2015/16 draw Monaco can reach the quarter-final.
    // They visit Nantes on 28 February and Caen on 4 March. The next
    // clear Wednesday for both possible opponents is 16 March.
    if (league.league === 'Ligue 1' && slot === '2016-03-02' && teams.includes('Monaco')) {
      return { date: '2016-03-16', movedFrom: slot };
    }
    // Guingamp play Montpellier on 3 April. Alternate finalists
    // may also have a league game on 26 or 28 April. Leave the
    // recorded league dates alone and allow a rest day on both sides.
    if (league.league === 'Ligue 1' && (slot === '2019-04-02' || slot === '2019-04-27')
      && ![-1, 0, 1].every(i => open(day(i)))) {
      return { date: slot === '2019-04-02' ? '2019-04-11' : '2019-04-24', movedFrom: slot };
    }
    // The actual finalists played round 36 on 11 May. Other finalists
    // can be busy on 6, 7 or 8 May. Use the free midweek in that case.
    if (league.league === 'Ligue 1' && slot === '2022-05-07' && ![-1, 0, 1].every(i => open(day(i)))) {
      return { date: '2022-05-04', movedFrom: slot };
    }
    // Ligue 1 kept fixtures from 28 to 30 April in 2023. Preserve
    // those when a different finalist needs the preceding midweek.
    if (league.league === 'Ligue 1' && slot === '2023-04-29' && ![-1, 0, 1].every(i => open(day(i)))) {
      return { date: '2023-04-26', movedFrom: slot };
    }
    if (open(slot)) return { date: slot };
    const options = [1, -1, 2, -2, 3, -3];
    const offset = options.find(n => [n, n - 1, n + 1].every(i => open(day(i)))) ?? options.find(n => open(day(n)));
    if (!offset) throw new Error('No open cup date');
    return { date: day(offset), movedFrom: slot };
  };
}

// Both legs use the first host's perspective. Every goal has a minute
// from the original simulation. The player isn't credited for team goals.
function play(teams: CoppaTie['teams'], dates: string[], schedule: ReturnType<typeof calendar>,
  gap: number, random: () => number, neutral: boolean, rules: ReturnType<typeof coppaRules>, reversedGround = false): CoppaTie {
  const legs: Leg[] = [];
  const total: Score = [0, 0];
  const period = (leg: Leg, start: number, end: number, edge: number) => {
    for (let minute = start; minute <= end; minute++) {
      const roll = random() * 90;
      if (roll >= 2.6) continue;
      const side = roll < 1.3 + edge ? 0 : 1;
      leg.goals.push([minute, side]);
      leg.score[side]++;
      total[side]++;
    }
  };
  const edge = (i: number) => gap * 0.18 + (neutral ? 0 : (i === 0) !== reversedGround ? 0.16 : -0.16);
  for (const [i, token] of dates.entries()) {
    const leg: Leg = { ...schedule(teams, token), goals: [], score: [0, 0] };
    period(leg, 1, 90, edge(i));
    legs.push(leg);
  }
  const last = legs[legs.length - 1];
  const settle = () => clubTieOutcome(legs.length === 2
    ? { home: true, goalsFor: legs[0].score[0], goalsAgainst: legs[0].score[1] } : undefined,
    { goalsFor: last.score[0], goalsAgainst: last.score[1] }, rules.awayGoals);
  let decision = settle();
  if (decision.won === null && !rules.straightToPenalties) {
    last.extra = true;
    period(last, 91, 120, edge(legs.length - 1));
    decision = settle();
  }
  if (decision.won !== null) return { teams, legs, total, winner: teams[decision.won ? 0 : 1],
    ...(decision.byAwayGoals && { awayGoals: true as const }) };
  const first = random() < 0.5 ? 0 : 1;
  const { kicks, score } = simulateShootout(random);
  if (first) score.reverse();
  return { teams, legs, total, winner: teams[score[0] > score[1] ? 0 : 1], pens: { first, kicks, score } };
}

export function coppaGround(tie: CoppaTie, club: string, round: number, leg: number) {
  if (tie.venue) return tie.venue;
  if (round === 3 && tie.legs.length === 1) {
    return coppaRules(Number(tie.legs[0].date.slice(0, 4)) - 1).finalCity;
  }
  return tie.teams[leg] === club ? 'Home' : 'Away';
}

export function coppaField(league: PlayedLeague, update?: (tie: CoppaTie, round: number, gap: number) => CoppaTie,
  through: 2007 | ItalianCupThrough = 2007) {
  if (league.league !== 'Serie A' || league.italianCalendar !== 'serie-a-v1') return null;
  return datedCupField(league, update, through);
}

// The existing coppa save slot stores the dated draw and decisions. Only
// the live format accepts France. Old score-only draws remain Italy-only.
export function datedCupField(league: PlayedLeague, update?: (tie: CoppaTie, round: number, gap: number) => CoppaTie,
  through: 2007 | ItalianCupThrough = latestItalianCup) {
  const french = isFrenchCupSeason(league);
  const draw = french ? frenchCupDraw(league)
    : league.league === 'Serie A' && league.italianCalendar === 'serie-a-v1'
      ? coppaDraws[league.year] ?? (league.year <= through ? italianCupDraws[league.year] : undefined) : null;
  if (!draw) return null;
  const strength = new Map(league.members.map(m => [m.club, m.strength]));
  const schedule = calendar(league);
  let teams = draw.last16.flatMap(t => t.slice(0, 2));
  return [draw.last16.map(t => t.slice(2)), draw.quarters, draw.semis, [draw.final]].map((round, r) => {
    const ties = round.map((dates, slot) => {
      const first = teams[slot * 2], second = teams[slot * 2 + 1];
      const [a, b] = french && r < 3 ? frenchCupHosts(first, second, league.year) : [first, second];
      // League strength is 46 + five points per tier. Clubs outside
      // the division start just below the promoted sides.
      const gap = Math.max(-4, Math.min(4, ((strength.get(a) ?? 49) - (strength.get(b) ?? 49)) / 5));
      const neutral = r === 3 && dates.length === 1;
      const inParis = french && league.year === 2003 && r === 0 && a === 'Bayonne' && clubKeyOf(b) === clubKeyOf('PSG');
      const tie = play([a, b], dates, schedule, gap, keyedRng([league.edition, french ? 'coupe-' + league.year : 'coppa-v1', r, slot].join('|')), neutral,
        coppaRules(league.year, coppaRounds[r], league.league), inParis);
      if (inParis) tie.venue = 'Parc des Princes, Paris';
      if (french && league.year === 2003) {
        if (r === 1 && a === 'Brive' && b === 'PSG') tie.venue = 'Stade Amédée-Domenech, Brive';
        if (r === 1 && a === 'Amiens' && b === 'Dijon') tie.venue = 'Stade de la Licorne, Amiens';
        if (r === 1 && a === 'Monaco' && b === 'Châteauroux') tie.venue = 'Stade Louis II, Monaco';
        if ((r === 1 && a === 'Nantes' && b === 'Rennes') || (r === 2 && a === 'Nantes' && b === 'PSG')) tie.venue = 'La Beaujoire, Nantes';
        if (r === 2 && a === 'Châteauroux' && b === 'Dijon') tie.venue = 'Stade Gaston Petit, Châteauroux';
      }
      if (french && neutral) tie.venue = frenchFinalVenue(league.year);
      // Borrowed grounds keep the listed host. Don't infer a move for
      // other opponents or future rounds from these match sheets.
      if (french && league.year === 2004 && r === 1 && a === 'Boulogne' && b === 'Auxerre') {
        tie.venue = 'Stade Félix-Bollaert, Lens';
      }
      if (french && league.year === 2005) {
        if (r === 0 && a === 'Lyon-Duchère' && b === 'PSG') tie.venue = 'Stade de Gerland, Lyon';
        if (r === 0 && a === 'Colmar' && b === 'Rennes') tie.venue = "Stade de l'Ill, Mulhouse";
        if (r === 1 && a === 'Calais' && b === 'Nantes') tie.venue = 'Stade Félix-Bollaert, Lens';
      }
      if (french && league.year === 2006 && a === 'Montceau' && b === ['Bordeaux', 'Lens', 'Sochaux'][r]) {
        tie.venue = 'Stade Jean Laville, Gueugnon';
      }
      if (french && league.year === 2007 && a === 'Carquefou'
        && ((r === 0 && b === 'Marseille') || (r === 1 && b === 'PSG'))) tie.venue = 'La Beaujoire, Nantes';
      if (french && league.year === 2009 && a === 'Quevilly') {
        if ((r === 0 && b === 'Rennes') || (r === 1 && b === 'Boulogne')) tie.venue = 'Stade Robert-Diochon, Rouen';
        if (r === 2 && b === 'PSG') tie.venue = "Stade Michel-d'Ornano, Caen";
      }
      if (french && league.year === 2010) {
        if (r === 0 && a === 'Drancy' && b === 'Nice') tie.venue = 'Stade Marville, La Courneuve';
        if (r === 1 && a === 'Chambéry' && b === 'Angers') tie.venue = 'Stade des Alpes, Grenoble';
      }
      return update ? update(tie, r, gap) : tie;
    });
    teams = ties.map(tie => tie.winner);
    return ties;
  });
}

export function coppaDecision(tie: CoppaTie, club: string) {
  if (tie.awayGoals) return 'on away goals';
  const side = Number(tie.teams[1] === club);
  if (tie.pens) return tie.pens.score[side] + '-' + tie.pens.score[1 - side] + ' on penalties';
  return tie.legs.some(l => l.extra) ? 'after extra time' : '';
}

export function coppaTies(run: CoppaRun) {
  return run.field.flat().filter(tie => tie.teams.includes(run.club));
}

export function drawCoppa(league: PlayedLeague, through?: ItalianCupThrough): CupRun | null {
  const field = coppaField(league, undefined, through);
  return field && assemble(league, field);
}

function assemble(league: PlayedLeague, field: CoppaTie[][], record?: CoppaRecord): CupRun {
  const club = league.club;
  const coppa: CoppaRun = { ...(record ? { v: 2 as const, record } : { v: 1 as const }),
    edition: league.edition, champion: field[3][0].winner, club, field };
  const ties = coppaTies(coppa);
  const stages: CupTie[] = ties.map((tie, index) => {
    const side = Number(tie.teams[1] === club);
    return { stage: (['R16', 'QF', 'SF', 'F'] as const)[index], opp: tie.teams[1 - side], won: tie.winner === club,
      for: tie.total[side], against: tie.total[1 - side],
      ...(tie.pens && { pensFor: tie.pens.score[side], pensAgainst: tie.pens.score[1 - side] }) };
  });
  // Earlier rounds are outside this draw. Keep that distinction in the
  // archive instead of inventing an opponent or putting a club back in.
  if (!stages.length) stages.push({ stage: 'early', won: false });
  const run: CupRun = { cup: isFrenchCupSeason(league) ? 'Coupe de France' : 'Coppa Italia', coppa, stages };
  if (ties.length === 4) {
    const t = stages[3];
    run.final = { legs: ties[3].legs.length === 2 ? 2 : 1, for: t.for!, against: t.against!,
      ...(ties[3].pens && { decidedBy: 'penalties' as const, pensFor: t.pensFor, pensAgainst: t.pensAgainst }),
      ...(ties[3].awayGoals && { decidedBy: 'awayGoals' as const }) };
  }
  return run;
}

export function readCoppa(row: { year?: unknown; club?: unknown; cupRun?: unknown; domesticCup?: unknown; playedLeague?: unknown;
  apps?: number; leagueApps?: number; goals?: number; assists?: number; cleanSheets?: number;
  injuryWeeks?: number; suspensionMatches?: number }) {
  const league = readPlayedLeague(row.playedLeague);
  if (!league || league.year !== row.year || league.club !== row.club) return null;
  const rounds = isFrenchCupSeason(league) ? frenchCupFixtures(league)?.length : 38;
  if (!rounds || league.rounds.length !== rounds) return null;
  const saved = (row.cupRun as CupRun)?.coppa;
  const session = saved?.v === 2 ? coppaSession(league, saved.record) : null;
  if (saved?.v === 2) {
    const stats = playedLeagueStats(league);
    if (!stats || !session?.run) return null;
    const { marks } = session;
    if (row.leagueApps !== stats.apps || !(row.apps! >= stats.apps + marks.length)
      || !(row.goals! >= stats.goals + marks.reduce((n, m) => n + m.scored, 0))
      || !(row.assists! >= stats.assists + marks.reduce((n, m) => n + m.assists, 0))
      || !(row.cleanSheets! >= stats.cleanSheets + marks.filter(m => m.clean).length)) return null;
    const plan = saved.record?.plan;
    if (!plan || ![row.apps, row.goals, row.assists, row.cleanSheets].every(Number.isSafeInteger)) return null;
    // The injury window predates league cards. A league ban is served in
    // that competition and cannot extend an injury into a cup match.
    const planned = league.italianDiscipline ? league.player.appearances.filter(Boolean).length : stats.apps;
    const { unavailable, injuryLength } = leagueAbsences(rounds, planned, row, league.transferredBan);
    if (plan.unavailable !== unavailable || plan.injuryLength !== injuryLength) return null;
  }
  const run = saved?.v === 2 ? session?.run : drawCoppa(league);
  return run?.coppa && row.domesticCup === (run.coppa.champion === row.club) && samePokalFacts(run, row.cupRun) ? run : null;
}

export function coppaLine(tie: CoppaTie, club: string, round?: number) {
  const side = Number(tie.teams[1] === club);
  const decision = coppaDecision(tie, club);
  const start = round === undefined ? club + ' beat ' : coppaRounds[round] + (club === tie.winner ? ' · Beat ' : ' · Lost to ');
  return start + tie.teams[1 - side]
    + ' ' + tie.total[side] + '-' + tie.total[1 - side] + (tie.legs.length === 2 ? ' on aggregate' : '')
    + (decision ? ', ' + decision : '');
}

export function legLabel(leg: Leg) {
  return coppaDate(leg.date) + (leg.movedFrom ? ' (moved from ' + coppaDate(leg.movedFrom) + ')' : '');
}

// Only expose teams once both feeder ties have finished. Before kick-off
// there are no scores, goals, decisions or future winners on the view.
export function coppaBoard(league: PlayedLeague, today: string) {
  const field = coppaField(league);
  return field && coppaResults(field, today);
}

export function coppaResults(field: CoppaTie[][], today: string) {
  return field.map((round, r) => round.flatMap((tie, slot) => {
    if (r && field[r - 1].slice(slot * 2, slot * 2 + 2).some(t => t.legs.some(l => l.date > today))) return [];
    const final = tie.legs.every(l => l.date <= today);
    return [{
      teams: tie.teams,
      games: tie.legs.map((leg, i) => ({
        date: legLabel(leg), home: tie.teams[i], away: tie.teams[1 - i],
        ...(r < 3 && tie.venue && { venue: tie.venue }),
        ...(leg.date <= today && { score: leg.score[i] + '-' + leg.score[1 - i] + (leg.extra ? ' aet' : '') }),
      })),
      ...(final && { result: coppaLine(tie, tie.winner) }),
    }];
  }));
}

// Rebuild the live route from its recorded decisions. Stop exposing results
// at the last confirmed date, including when the final follows matchday 38.
export function coppaSession(league: PlayedLeague, progress: CoppaProgress) {
  if (!progress || !progress.plan || !Array.isArray(progress.entries) || progress.entries.length > 8
    || (progress.review !== undefined && (progress.review !== true || progress.active !== undefined))
    || (progress.active !== undefined && (!progress.active || typeof progress.active !== 'object'))) return null;
  const { entries, plan, active } = progress;
  const { injuryStart, injuryLength, unavailable } = plan;
  if (Object.keys(plan).length !== 3 || ![injuryStart, injuryLength, unavailable].every(n => Number.isSafeInteger(n) && n >= 0)
    || injuryStart < unavailable + (league.transferredBan ? 1 : 0) || injuryStart + injuryLength > league.player.appearances.length
    || league.player.appearances.some((app, i) => {
      if (!app) return false;
      if (league.transferredBan && i <= unavailable) return true;
      if (league.italianDiscipline?.openingBan && unavailable && i <= unavailable) return i !== 0;
      return i < unavailable || (i >= injuryStart && i < injuryStart + injuryLength);
    })) return null;
  const calendar = coppaLeagueDates(league);
  const played = league.rounds.length;
  const marks: NonNullable<ReturnType<typeof coppaMark>>[] = [];
  const state: { view?: CoppaView; ready: boolean } = { ready: false };
  let through = calendar[played - 1] ?? '';
  let cursor = 0, invalid = false;
  const field = datedCupField(league, (tie, r, gap) => {
    if (invalid || state.view || !tie.teams.includes(league.club)) return tie;
    const flipped = tie.teams[1] === league.club;
    const opponent = tie.teams[Number(!flipped)];
    for (const [i, leg] of tie.legs.entries()) {
      const afterLeague = calendar.filter(date => date < leg.date).length;
      const fixture = [league.edition, isFrenchCupSeason(league) ? 'coupe-' + league.year : 'coppa-2', r, i, leg.date, ...tie.teams].join('|');
      const pick = selection(league, plan, fixture, afterLeague, r);
      const first = tie.legs[0].score;
      const day: CoppaDay = { fixture, opponent, round: coppaRounds[r], leg: i + 1, role: pick.role,
        ...(i && { first: flipped ? [first[1], first[0]] : first }), afterLeague, date: legLabel(leg),
        ...(r < 3 && tie.venue && { host: tie.teams[i] }),
        ...(tie.legs.length === 1 && { single: true }), ground: coppaGround(tie, league.club, r, i) };
      if (cursor === entries.length) {
        const due = afterLeague === played;
        // PSG can reach two cup dates after its last league game. Reveal
        // the other semi-final before kickoff without leaking the final.
        if (due && isFrenchCupSeason(league)) through = new Date(Date.parse(leg.date) - 86400000).toISOString().slice(0, 10);
        if (played > afterLeague || (active && !due)) invalid = true;
        const current = active && runCoppaMatch(league, tie, day, pick, gap, active);
        if (active && !current) invalid = true;
        state.ready = !!current?.result;
        state.view = { day, due, ...(current && { live: current.view }) };
        return tie;
      }
      const entry = entries[cursor++];
      if (!entry || typeof entry !== 'object' || entry.fixture !== fixture || played < afterLeague
        || ('sim' in entry ? entry.sim !== true || Object.keys(entry).length !== 2 : 'clock' in entry)) {
        invalid = true;
        return tie;
      }
      const result = runCoppaMatch(league, tie, day, pick, gap, 'sim' in entry ? 'sim' : entry)?.result;
      if (!result) {
        invalid = true;
        return tie;
      }
      const mark = coppaMark(result.sheet);
      if (mark) marks.push(mark);
      if (leg.date > through) through = leg.date;
      tie.legs[i] = result.leg;
      if (i === tie.legs.length - 1) {
        tie.total = tie.legs.reduce<Score>((sum, l) => [sum[0] + l.score[0], sum[1] + l.score[1]], [0, 0]);
        tie.winner = result.won ? league.club : opponent;
        delete tie.pens;
        delete tie.awayGoals;
        if (result.pens) tie.pens = result.pens;
        if (result.awayGoals) tie.awayGoals = true;
      }
      if (progress.review && cursor === entries.length) {
        if (played !== afterLeague) invalid = true;
        state.view = { day, due: true, review: { sheet: result.sheet, score: result.score,
          result: result.verdict + (result.pens ? ' · ' + (flipped ? [...result.pens.score].reverse() : result.pens.score).join('-') : ''),
          extra: !!result.leg.extra } };
        return tie;
      }
    }
    return tie;
  }, latestItalianCup);
  if (invalid || !field || cursor !== entries.length || Boolean(active) !== !!state.view?.live
    || Boolean(progress.review) !== !!state.view?.review || (state.view?.due && (league.inPlay || league.pending))) return null;
  const run = state.view ? null : assemble(league, field, { plan, entries });
  return { ...state, run, marks, board: coppaResults(field, through) };
}

export function coppaSheets(run?: CoppaRun) {
  return run?.v === 2 ? coppaTies(run).flatMap(t => t.legs.flatMap(l => l.sheet ? [l.sheet] : [])) : [];
}
