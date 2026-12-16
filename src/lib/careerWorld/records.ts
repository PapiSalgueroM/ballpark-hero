import type { World } from './engine';
import { recordedSeasons } from './teamStats';

type Event = World['events'][number];
export interface Moment {
  event: Event;
  round: number;
  season: number;
  team: string;
}
interface RecordRow extends Moment { label: string; value: string }

const stat = (e: Event, name: string) => e.stats.find(s => s.label === name)?.value;
const numeric = (e: Event, name: string) => Number(stat(e, name));
const score = (e: Event) => /^[WLD] (\d+)-(\d+)$/.exec(e.marks[0]);
const mark = (e: Event) => {
  const legal = stat(e, 'Record eligibility');
  if (legal && legal !== 'Eligible mark') return NaN;
  const m = e.marks[0].match(/^(?:(\d+):)?(\d+\.\d+)(?: [sm])?$/);
  return m ? Number(m[1] || 0) * 60 + Number(m[2]) : NaN;
};

// Derive every record from a real result. On ties the first occurrence
// stands, even if a later result belongs to a different team.
export function recordBook(w: World) {
  const timeline = recordedSeasons(w).flatMap(({ season, team, events }) =>
    events.map((event, round) => ({ season, team, event, round })));
  const records: RecordRow[] = [];
  function best(label: string, get: (e: Event) => number, min = false, format?: (n: number, e: Event) => string) {
    let found: Moment | undefined;
    let value = min ? Infinity : -Infinity;
    for (const moment of timeline) {
      const n = get(moment.event);
      if (!Number.isFinite(n) || (min ? n >= value : n <= value)) continue;
      found = moment;
      value = n;
    }
    if (found) records.push({ ...found, label, value: format ? format(value, found.event) : String(value) });
  }
  switch (w.sport) {
    case 'tennis':
      best('Aces in a tournament', e => numeric(e, 'Aces'));
      best('Breaks of serve', e => numeric(e, 'Breaks of serve'));
      best('Matches won', e => numeric(e, 'Matches won'));
      break;
    case 'golf':
      best('Lowest round', e => Math.min(...(e.stages ?? []).map(s => s.holes?.reduce((a, b) => a + b, 0) ?? Infinity)), true);
      best('Lowest 72-hole total', e => e.stages?.length === 4 ? numeric(e, 'Total strokes') : NaN, true);
      best('Birdies in one event', e => numeric(e, 'Birdies'));
      break;
    case 'athletics':
      best('Best eligible result', mark, w.role !== 'Long jump', (_, e) => e.marks[0]);
      break;
    case 'mma':
      best('Highest rated opponent beaten', e => stat(e, 'Result') === 'Win' ? numeric(e, 'Opponent rating') : NaN);
      best('Earliest stoppage win', e => /^W · R[1-3]$/.test(e.marks[0]) ? numeric(e, 'Rounds') : NaN, true, n => 'Round ' + n);
      break;
    case 'f1':
    case 'nascar':
      best('Best classified finish', e => /^P\d+$/.test(e.marks[0]) ? Number(e.marks[0].slice(1)) : NaN, true, n => 'P' + n);
      best('Places gained', e => {
        const diff = Number(stat(e, 'Grid')?.slice(1)) - Number(e.marks[0].slice(1));
        return diff > 0 ? diff : NaN;
      });
      best('Two-car points', e => Number(stat(e, 'Both cars')?.split(' ')[0]));
      break;
    default:
      best('Largest win', e => {
        const line = score(e);
        return line?.[0].startsWith('W') ? Number(line[1]) - Number(line[2]) : NaN;
      });
      best('Highest team score', e => Number(score(e)?.[1]));
      best('Fewest conceded', e => Number(score(e)?.[2]), true);
  }
  best('Best performance', e => e.performance, false, n => n + '/100');
  best('Highest event pay', e => e.income - (e.settlement?.paid ?? 0), false, n => '$' + n.toLocaleString('en-US'));
  const milestones: RecordRow[] = [];
  function first(label: string, check: (e: Event) => boolean) {
    const moment = timeline.find(m => check(m.event));
    if (moment) milestones.push({ ...moment, label, value: moment.event.headline });
  }
  first('Debut', () => true);
  first('First start', e => e.assignment === 'Starter');
  first('First lead in the standings', e => e.rank === 1);
  first('First peak', e => !!e.peak);
  first('First season incentive', e => !!e.settlement?.met);
  for (const m of timeline) {
    if (m.round === 0 && m.season > 1 && w.job === 'athlete' && w.history[m.season - 2].events.at(-1)?.role !== m.event.role) {
      milestones.push({ ...m, label: 'Position change', value: m.event.role });
    }
    if (m.round === 0 && m.season > 1 && w.history[m.season - 2].entries[0].team !== m.team) {
      milestones.push({ ...m, label: 'New team', value: m.team });
    }
    const final = w.history[m.season - 1];
    if (final?.finish === 1 && m.round === final.events.length - 1) {
      milestones.push({ ...m, label: 'Season champion', value: m.team });
    }
  }
  milestones.sort((a, b) => a.season - b.season || a.round - b.round);
  return { records, milestones, count: timeline.length,
    wins: w.history.reduce((n, h) => n + (h.season < w.season ? h.wins : 0), w.field[0].wins),
    titles: w.history.filter(h => h.finish === 1).length };
}
