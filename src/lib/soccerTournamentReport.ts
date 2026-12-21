import type { CareerState } from './soccerCareerEngine';

// A report is optional. Use only year, counts and known game states.
// No club, country, opponent, player, free text or random seed is needed.
const clubs = {
  missing: 'Club cup details incomplete', missed: 'Club missed entry', first: 'First stage exit',
  playoff: 'Play-off exit', knockout: 'Knockout exit', final: 'Lost final', winner: 'Club won',
  shootout: 'Continental shootout pending', injury: 'Season cut short by injury',
};
const summers = {
  qualifying: 'Country missed qualification', squad: 'Left out of squad', unused: 'Unused squad member',
  unavailable: 'Outside the international squad', played: 'Played in finals', missing: 'Tournament details incomplete',
};
const year = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1800 && n <= 9999;
const count = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 100;
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function tournamentReport(career: CareerState) {
  if (!['playing', 'season_summary', 'continental_final', 'world_cup', 'rehab_choice', 'transfer_window'].includes(career.phase)) return {};
  const row = career.seasons.at(-1);
  const latest = career.lastUCLResult;
  const run = row?.clubCupRun ?? (row && latest?.seasonYear === row.year && latest.club === row.club ? latest : undefined);
  const report: {
    cup?: keyof typeof clubs; legs?: number; goals?: number;
    summer?: keyof typeof summers; summerYear?: number; caps?: number; pending?: boolean;
  } = {};
  if (career.phase === 'continental_final' && career.pendingContinentalFinal) report.cup = 'shootout';
  else if (row?.injurySevere) report.cup = 'injury';
  else if (row && run) {
    if (run.seasonYear !== row.year || run.club !== row.club) report.cup = 'missing';
    else if (run.qualified === false) report.cup = 'missed';
    else if (run.qualified !== true || !Array.isArray(run.matches)) report.cup = 'missing';
    else {
      report.cup = run.result === 'Winner' ? 'winner' : run.result === 'Final' ? 'final'
        : run.result === 'Group Stage' || run.result === 'League Phase' ? 'first'
          : run.result === 'Play-off' ? 'playoff' : ['R16', 'Quarter-final', 'Semi-final'].includes(run.result) ? 'knockout' : 'missing';
      if (count(run.matches.length)) report.legs = run.matches.length;
      if (count(run.playerGoals)) report.goals = run.playerGoals;
    }
  }
  const history = Array.isArray(career.intlHistory) && career.intlHistory.at(-1);
  const t = career.pendingTournament ?? career.lastTournament;
  if (t && year(t.year)) {
    report.summerYear = t.year;
    if (career.pendingTournament) report.pending = true;
    if (!history || history.year !== t.year || history.nation !== t.nation || history.short !== t.short) report.summer = 'missing';
    else if (history.myResult === '') report.summer = 'unavailable';
    else if (history.myResult !== t.myResult || history.apps !== t.playerApps) report.summer = 'missing';
    else if (t.myResult === 'Did Not Qualify' && t.qualified === false) report.summer = 'qualifying';
    else if (t.myResult === 'Not Selected' && t.qualified && t.squad?.called === false) report.summer = 'squad';
    else if (t.qualified && t.squad?.called && count(t.playerApps)) {
      report.summer = t.playerApps ? 'played' : 'unused';
      report.caps = t.playerApps;
    } else report.summer = 'missing';
  }
  return Object.keys(report).length ? { tournaments: report } : {};
}

export function tournamentReportSummary(value: unknown): string[] {
  if (!record(value)) return [];
  const details: string[] = [];
  if (typeof value.cup === 'string' && Object.prototype.hasOwnProperty.call(clubs, value.cup)) {
    details.push('Continental cup · ' + clubs[value.cup as keyof typeof clubs]);
    if (count(value.legs)) details.push(`${value.legs} knockout ${value.legs === 1 ? 'leg' : 'legs'}`);
    if (count(value.goals)) details.push(`${value.goals} cup ${value.goals === 1 ? 'goal' : 'goals'}`);
  }
  if (year(value.summerYear) && typeof value.summer === 'string' && Object.prototype.hasOwnProperty.call(summers, value.summer)) {
    details.push(`International ${value.summerYear} · ${summers[value.summer as keyof typeof summers]}`);
    if (count(value.caps)) details.push(`${value.caps} finals ${value.caps === 1 ? 'appearance' : 'appearances'}`);
    if (value.pending === true) details.push('Tournament review pending');
  }
  return details;
}
