import { UCL_AWAY_GOALS } from './uclFormatHistory';
import type { UCLResult } from './soccerCareerEngine';
import { validFrenchSuspension } from './soccerFrenchSuspension';
import { validKnockoutRoute } from './soccerCareerGermanKnockout';
import { leaguePhaseZone } from './uclLeaguePhase';

// Competition-wide UEFA match windows. The archive does not pin a French
// club in a simulated draw to one particular day within the window.
// The 2003 and 2004 dates follow frenchEuropeanWindows2003. The delayed
// Galatasaray v Juventus match on 2 December was specific to that tie.
// Later dates come from germanGroupWindows and germanKnockoutWindows 2005 to 2007,
// then the UEFA windows in germanEuropeanWindows2008,
// germanEuropeanWindows2010, germanEuropeanWindows2012, germanEuropeanWindows2014,
// germanEuropeanWindows2016, germanEuropeanWindows2018,
// germanCalendars2022 and germanLeaguePhaseDates. The World Cup moved
// matchday six to early November 2022.
const windows: Partial<Record<number, readonly string[]>> = {
  2003: ['09-16/09-17', '09-30/10-01', '10-21/10-22', '11-04/11-05', '11-25/11-26', '12-09/12-10'],
  2004: ['09-14/09-15', '09-28/09-29', '10-19/10-20', '11-02/11-03', '11-23/11-24', '12-07/12-08'],
  2005: ['09-13/09-14', '09-27/09-28', '10-18/10-19', '11-01/11-02', '11-22/11-23', '12-06/12-07'],
  2006: ['09-12/09-13', '09-26/09-27', '10-17/10-18', '10-31/11-01', '11-21/11-22', '12-05/12-06'],
  2007: ['09-18/09-19', '10-02/10-03', '10-23/10-24', '11-06/11-07', '11-27/11-28', '12-11/12-12'],
  2008: ['09-16/09-17', '09-30/10-01', '10-21/10-22', '11-04/11-05', '11-25/11-26', '12-09/12-10'],
  2009: ['09-15/09-16', '09-29/09-30', '10-20/10-21', '11-03/11-04', '11-24/11-25', '12-08/12-09'],
  2010: ['09-14/09-15', '09-28/09-29', '10-19/10-20', '11-02/11-03', '11-23/11-24', '12-07/12-08'],
  2011: ['09-13/09-14', '09-27/09-28', '10-18/10-19', '11-01/11-02', '11-22/11-23', '12-06/12-07'],
  2012: ['09-18/09-19', '10-02/10-03', '10-23/10-24', '11-06/11-07', '11-20/11-21', '12-04/12-05'],
  2013: ['09-17/09-18', '10-01/10-02', '10-22/10-23', '11-05/11-06', '11-26/11-27', '12-10/12-11'],
  2014: ['09-16/09-17', '09-30/10-01', '10-21/10-22', '11-04/11-05', '11-25/11-26', '12-09/12-10'],
  2015: ['09-15/09-16', '09-29/09-30', '10-20/10-21', '11-03/11-04', '11-24/11-25', '12-08/12-09'],
  2016: ['09-13/09-14', '09-27/09-28', '10-18/10-19', '11-01/11-02', '11-22/11-23', '12-06/12-07'],
  2017: ['09-12/09-13', '09-26/09-27', '10-17/10-18', '10-31/11-01', '11-21/11-22', '12-05/12-06'],
  2018: ['09-18/09-19', '10-02/10-03', '10-23/10-24', '11-06/11-07', '11-27/11-28', '12-11/12-12'],
  2019: ['09-17/09-18', '10-01/10-02', '10-22/10-23', '11-05/11-06', '11-26/11-27', '12-10/12-11'],
  2020: ['10-20/10-21', '10-27/10-28', '11-03/11-04', '11-24/11-25', '12-01/12-02', '12-08/12-09'],
  2021: ['09-14/09-15', '09-28/09-29', '10-19/10-20', '11-02/11-03', '11-23/11-24', '12-07/12-09'],
  2022: ['09-06/09-07', '09-13/09-14', '10-04/10-05', '10-11/10-12', '10-25/10-26', '11-01/11-02'],
  2023: ['09-19/09-20', '10-03/10-04', '10-24/10-25', '11-07/11-08', '11-28/11-29', '12-12/12-13'],
  2024: ['09-17/09-19', '10-01/10-02', '10-22/10-23', '11-05/11-06', '11-26/11-27', '12-10/12-11', '01-21/01-22', '01-29'],
  2025: ['09-16/09-18', '09-30/10-01', '10-21/10-22', '11-04/11-05', '11-25/11-26', '12-09/12-10', '01-20/01-21', '01-28'],
};

// Group editions had two possible weeks for each leg of the last 16.
// In later editions the first pair instead belongs to the playoff.
const knockout: typeof windows = {
  2003: ['02-24/02-25', '03-09/03-10', '03-23/03-24', '04-06/04-07', '04-20/04-21', '05-04/05-05', '05-26'],
  2004: ['02-22/02-23', '03-08/03-09', '04-05/04-06', '04-12/04-13', '04-26/04-27', '05-03/05-04', '05-25'],
  2005: ['02-21/02-22', '03-07/03-08', '03-28/03-29', '04-04/04-05', '04-18/04-19', '04-25/04-26', '05-17'],
  2006: ['02-20/02-21', '03-06/03-07', '04-03/04-04', '04-10/04-11', '04-24/04-25', '05-01/05-02', '05-23'],
  2007: ['02-19/02-20', '03-04/03-05', '04-01/04-02', '04-08/04-09', '04-22/04-23', '04-29/04-30', '05-21'],
  2008: ['02-24/02-25', '03-10/03-11', '04-07/04-08', '04-14/04-15', '04-28/04-29', '05-05/05-06', '05-27'],
  2009: ['02-16/02-17', '02-23/02-24', '03-09/03-10', '03-16/03-17', '03-30/03-31', '04-06/04-07', '04-20/04-21', '04-27/04-28', '05-22'],
  2010: ['02-15/02-16', '02-22/02-23', '03-08/03-09', '03-15/03-16', '04-05/04-06', '04-12/04-13', '04-26/04-27', '05-03/05-04', '05-28'],
  2011: ['02-14/02-15', '02-21/02-22', '03-06/03-07', '03-13/03-14', '03-27/03-28', '04-03/04-04', '04-17/04-18', '04-24/04-25', '05-19'],
  2012: ['02-12/02-13', '02-19/02-20', '03-05/03-06', '03-12/03-13', '04-02/04-03', '04-09/04-10', '04-23/04-24', '04-30/05-01', '05-25'],
  2013: ['02-18/02-19', '02-25/02-26', '03-11/03-12', '03-18/03-19', '04-01/04-02', '04-08/04-09', '04-22/04-23', '04-29/04-30', '05-24'],
  2014: ['02-17/02-18', '02-24/02-25', '03-10/03-11', '03-17/03-18', '04-14/04-15', '04-21/04-22', '05-05/05-06', '05-12/05-13', '06-06'],
  2015: ['02-16/02-17', '02-23/02-24', '03-08/03-09', '03-15/03-16', '04-05/04-06', '04-12/04-13', '04-26/04-27', '05-03/05-04', '05-28'],
  2016: ['02-14/02-15', '02-21/02-22', '03-07/03-08', '03-14/03-15', '04-11/04-12', '04-18/04-19', '05-02/05-03', '05-09/05-10', '06-03'],
  2017: ['02-13/02-14', '02-20/02-21', '03-06/03-07', '03-13/03-14', '04-03/04-04', '04-10/04-11', '04-24/04-25', '05-01/05-02', '05-26'],
  2018: ['02-12/02-13', '02-19/02-20', '03-05/03-06', '03-12/03-13', '04-09/04-10', '04-16/04-17', '04-30/05-01', '05-07/05-08', '06-01'],
  2019: ['02-18/02-19', '02-25/02-26', '03-10/03-11', '08-07/08-08', '08-12/08-15', '08-18/08-19', '08-23'],
  2020: ['02-16/02-17', '02-23/02-24', '03-09/03-10', '03-16/03-17', '04-06/04-07', '04-13/04-14', '04-27/04-28', '05-04/05-05', '05-29'],
  2021: ['02-15/02-16', '02-22/02-23', '03-08/03-09', '03-15/03-16', '04-05/04-06', '04-12/04-13', '04-26/04-27', '05-03/05-04', '05-28'],
  2022: ['02-14/02-15', '02-21/02-22', '03-07/03-08', '03-14/03-15', '04-11/04-12', '04-18/04-19', '05-09/05-10', '05-16/05-17', '06-10'],
  2023: ['02-13/02-14', '02-20/02-21', '03-05/03-06', '03-12/03-13', '04-09/04-10', '04-16/04-17', '04-30/05-01', '05-07/05-08', '06-01'],
  2024: ['02-11/02-12', '02-18/02-19', '03-04/03-05', '03-11/03-12', '04-08/04-09', '04-15/04-16', '04-29/04-30', '05-06/05-07', '05-31'],
  2025: ['02-17/02-18', '02-24/02-25', '03-10/03-11', '03-17/03-18', '04-07/04-08', '04-14/04-15', '04-28/04-29', '05-05/05-06', '05-30'],
};

export type FrenchWindow = { afterLeague: number; label: string; start: string; end: string };

const months: Record<string, string> = { '08': 'Aug', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec', '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr', '05': 'May', '06': 'Jun' };
const short = (date: string) => Number(date.slice(-2)) + ' ' + months[date.slice(5, 7)];
const windowLabel = (start: string, end: string) => (start === end ? short(end) :
  (start.slice(5, 7) === end.slice(5, 7) ? Number(start.slice(-2)) : short(start)) + ' to ' + short(end)) + ' ' + end.slice(0, 4);

// Only narrow windows for known clashes in the Ligue 1 archive. Some
// rearranged matches used Tuesday and others used Wednesday.
const interReturns = new Map([[2004, '2005-03-15'], [2005, '2006-03-14'], [2007, '2008-03-11']]);
const leagueClashes = new Set([
  '2006-03-07', '2007-11-28', '2008-04-02', '2008-04-09', '2008-12-10', '2009-04-29',
  '2010-03-10', '2010-04-07', '2010-04-27', '2010-04-28', '2010-11-02',
  '2011-04-27', '2012-02-22', '2012-03-06', '2012-04-18',
  '2012-11-07', '2013-04-24', '2014-02-25', '2014-04-23', '2015-04-15',
  '2015-09-29', '2015-11-04', '2016-03-09', '2016-04-27', '2017-02-21', '2017-04-18',
  '2018-02-20', '2018-03-14', '2018-04-04', '2018-04-25',
  '2019-02-13', '2019-02-20', '2019-03-05', '2019-03-12', '2019-04-09', '2019-04-17',
  '2019-04-30', '2019-05-01', '2020-11-25', '2021-02-17', '2021-02-24', '2021-03-10',
  '2022-09-07', '2023-11-29',
]);
function calendarSlots(year: number, dates: readonly (string | undefined)[], schedule?: readonly string[]) {
  if (!schedule) return;
  if (year === 2019 ? dates.length !== 27 && dates.length !== 28 : dates.length !== (year < 2023 ? 38 : 34)) return;
  const days: string[] = [];
  for (const day of dates) {
    if (!day || !/^\d{4}-\d\d-\d\d$/.test(day) || day <= (days.at(-1) ?? '')
      || day < year + '-07-01' || day >= year + 1 + '-07-01') return;
    const time = Date.parse(day);
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== day) return;
    days.push(day);
  }
  const slots: FrenchWindow[] = [];
  for (const window of schedule) {
    const [from, to = from] = window.split('/');
    // The 2019/20 European season resumed in August 2020.
    const season = (from < '07' || (year === 2019 && from.startsWith('08-')) ? year + 1 : year) + '-';
    const start = season + from;
    const end = season + to;
    const first = leagueClashes.has(start) && days.includes(start) ? end : start;
    const last = leagueClashes.has(end) && days.includes(end) ? start : end;
    if (first > last) return;
    if (days.some(day => day >= first && day <= last)) return;
    slots.push({ afterLeague: days.filter(day => day < first).length, label: windowLabel(first, last), start: first, end: last });
  }
  return slots;
}

export function frenchPhaseSlots(year: number, dates: readonly (string | undefined)[]) {
  return calendarSlots(year, dates, windows[year]);
}

export type FrenchKnockoutWindow = FrenchWindow | {
  afterLeague: number; start?: never; end?: never; label?: never;
};

export function validFrenchKnockout(run: UCLResult, playoff: boolean) {
  const cancellation = run.frenchSuspension !== undefined;
  if (cancellation && !validFrenchSuspension(run)) return false;
  const path: Record<string, { opponent: string; firstHome: boolean; neutral?: true; noReturn?: true }> = {};
  for (const match of run.matches) {
    if (!match) return false;
    if (match.leg !== 1) continue;
    const { round, home, opponent } = match;
    if (!['PO', 'R16', 'QF', 'SF', 'Final'].includes(round) || path[round]
      || typeof home !== 'boolean' || !opponent || opponent === run.club) return false;
    const single = run.seasonYear === 2019 && (round === 'QF' || round === 'SF');
    path[round] = { opponent, firstHome: home, ...((round === 'Final' || single) && { neutral: true }),
      ...(cancellation && round === 'R16' && { noReturn: true }) };
  }
  const year = run.seasonYear;
  const awayGoals = year !== undefined && year >= UCL_AWAY_GOALS.introduced && year <= UCL_AWAY_GOALS.lastSeason;
  return validKnockoutRoute(run, path, playoff, awayGoals);
}

export function frenchKnockoutSlots(year: number, dates: readonly (string | undefined)[], run: UCLResult): FrenchKnockoutWindow[] | undefined {
  const first = run.firstStage;
  const position = first?.stages[0]?.position;
  const schedule = knockout[year];
  if (run.seasonYear !== year || !first || !position || !Number.isInteger(position)
    || position < 1 || !run.matches.length || !schedule) return;
  if (year <= 2023) {
    if (first.kind !== 'groups' || first.stages.length !== 1 || first.playoff || !first.through
      || position > 2 || !validFrenchKnockout(run, false)) return;
    const slots = calendarSlots(year, dates, schedule);
    if (!slots) return;
    if (year < 2009) {
      // Inter could host a week later if both Milan clubs hosted their
      // return leg. A French save has only our tie, not the other draw.
      const later = interReturns.get(year);
      return run.matches.map((match, i) => {
        if (later && match.round === 'R16' && match.leg === 2 && !match.home
          && match.opponent === 'Inter Milan' && !dates.includes(later)) {
          return { afterLeague: dates.filter(day => day && day < later).length };
        }
        return slots[i];
      });
    }
    return run.matches.map(({ round, leg }) => {
      // Wait for both possible weeks before revealing the report. The
      // save identifies the leg but cannot establish a specific date.
      if (round === 'R16') return { afterLeague: slots[2 * leg - 1].afterLeague };
      if (year === 2019) return slots[round === 'QF' ? 4 : round === 'SF' ? 5 : 6];
      const index = round === 'QF' ? 4 : round === 'SF' ? 6 : 8;
      return slots[index + leg - 1];
    });
  }
  if (first.kind !== 'leaguePhase') return;
  const zone = leaguePhaseZone(position);
  const playoff = zone === 'playoff';
  if (zone === 'out' || first.through !== !playoff || Boolean(first.playoff) !== playoff
    || !validFrenchKnockout(run, playoff)) return;
  const start = playoff ? 0 : 2;
  return calendarSlots(year, dates, schedule.slice(start, start + run.matches.length));
}
