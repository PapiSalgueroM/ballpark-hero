import type { CareerState, FormResult, ResultLogEntry } from './clubManager';

export const cupPlans = [
  { target: 4, gain: 3, loss: 2, label: 'Back the players', reply: 'One bad night. Give this group three league games to respond.' },
  { target: 6, gain: 6, loss: 4, label: 'Take responsibility', reply: 'I got it wrong. I’ll turn things around in the league.' },
] as const;
export type CupTarget = typeof cupPlans[number]['target'];

export interface CupReply {
  club: string;
  season: number;
  week: number;
  played: number;
  exitWeek: number;
  opponent: string;
  target: CupTarget;
  results: FormResult[];
}

export function cupLoss(c: CareerState) {
  if (c.cupRound !== 'out' || !c.cupExit || !c.resultLog?.length) return;
  const tie = c.cupBracket?.find(t => t.round === c.cupExit && t.mine);
  if (!tie || (tie.home !== c.clubName && tie.away !== c.clubName)) return;
  const home = tie.home === c.clubName;
  const opponent = home ? tie.away : tie.home;
  if (!opponent || tie.winner !== opponent || opponent === c.clubName || tie.homeGoals == null || tie.awayGoals == null
    || !Number.isSafeInteger(tie.homeGoals) || !Number.isSafeInteger(tie.awayGoals)
    || tie.homeGoals < 0 || tie.awayGoals < 0) return;
  const margin = (tie.homeGoals - tie.awayGoals) * (home ? 1 : -1);
  if (margin > 0 || (!!tie.pens || !!tie.byAwayGoals) !== (margin === 0)) return;
  const score = home ? `${tie.homeGoals}-${tie.awayGoals}` : `${tie.awayGoals}-${tie.homeGoals}`;
  const leg = tie.leg2;
  const last = !leg ? score : home ? leg.homeGoals + '-' + leg.awayGoals : leg.awayGoals + '-' + leg.homeGoals;
  const game = c.resultLog.find(g => g.competition === 'cup' && g.opp === opponent && g.score === last
    && (!leg || c.calendar[g.week]?.cupLeg === 2)
    && (g.tie ?? g.res) === 'L' && c.calendar[g.week]?.cupRound === c.cupExit);
  if (!game || game.week >= c.week) return;
  return { game, opponent, score, pens: !!tie.pens, round: c.cupExit,
    ...(leg ? { aggregate: true, awayGoals: !!tie.byAwayGoals } : {}) };
}

export function readCupReply(c: CareerState) {
  const row = c.table?.find(t => t.club === c.clubName);
  const r = row?.cupReply;
  if (!row || !r || r.club !== c.clubName || r.season !== c.season
    || !Number.isSafeInteger(r.week) || r.week > c.week || !Number.isSafeInteger(r.exitWeek)
    || r.exitWeek < 0 || r.exitWeek >= r.week || c.calendar[r.exitWeek]?.type !== 'cup'
    || typeof r.opponent !== 'string' || !r.opponent || r.opponent === c.clubName
    || !Number.isSafeInteger(r.played) || r.played < 0 || !Array.isArray(r.results)
    || r.results.length > 3 || r.results.some(x => x !== 'W' && x !== 'L' && x !== 'D')
    || row.w + row.d + row.l < r.played + r.results.length) return;
  const plan = cupPlans.find(p => p.target === r.target);
  if (!plan) return;
  const points = r.results.reduce((total, result) => total + (result === 'W' ? 3 : result === 'D' ? 1 : 0), 0);
  const swing = r.results.length === 3 ? points >= plan.target ? plan.gain : -plan.loss : 0;
  return { reply: r, plan, points, swing };
}

// Called once from the normal full-time path, after both the table and log
// contain this game. A deduction in the table can't change the points earned.
export function settleCupReply(state: CareerState, fixture: ResultLogEntry, events: string[]) {
  if (fixture.competition !== 'league') return 0;
  const row = state.table.find(t => t.club === state.clubName);
  if (!row?.cupReply) return 0;
  const current = readCupReply(state);
  if (!current || current.swing) return 0;
  const { reply, plan } = current;
  const played = row.w + row.d + row.l - reply.played;
  if (played !== reply.results.length + 1 || fixture.week < reply.week) return 0;
  const loss = cupLoss(state);
  if (loss?.opponent !== reply.opponent || loss.game.week !== reply.exitWeek) return 0;
  const games = state.resultLog!.filter(g => g.competition === 'league' && g.week >= reply.week);
  if (games.length !== played || games.at(-1) !== fixture
    || reply.results.some((r, i) => r !== games[i].res)) return 0;
  row.cupReply = { ...reply, results: [...reply.results, fixture.res] };
  const { points, swing } = readCupReply(state)!;
  events.push(swing ? `Board promise ${swing > 0 ? 'kept' : 'missed'}. ${points} pts, target ${plan.target}. Confidence modifier ${swing > 0 ? '+' : ''}${swing}.`
    : `Board promise after the cup exit. ${points} pts, target ${plan.target} with ${3 - played} league ${played === 2 ? 'game' : 'games'} left.`);
  return swing;
}
