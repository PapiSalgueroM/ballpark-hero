import type { CMPlayer, CompBucket, CompStatLine, LiveMatch } from '@/lib/clubManager';

type MatchSheet = Pick<LiveMatch, 'startXi' | 'subs' | 'et' | 'h1Cards' | 'h2Cards' | 'h1Injuries' | 'h2Injuries'>;
type Spell = [number, number];

/**
 * Count elapsed regulation and extra time only. An in-play change hands the
 * restart minute to the new player. An interval or added-time change takes
 * effect once that period has finished. A red or injury ends a spell even
 * if the manager has no changes left.
 */
export function spellsOnPitch(live: MatchSheet, freeExtraInterval: boolean): Map<string, Spell> {
  const end = live.et?.to ?? 90;
  const from = new Map(live.startXi.map(id => [id, 0]));
  const until = new Map<string, number>();
  const unknown = () => new Map<string, Spell>();
  const valid = (minute: number) => Number.isInteger(minute) && minute >= 0 && minute <= end;
  for (const { offId, onId, minute, plus, stop } of live.subs ?? []) {
    if (!offId || !onId || !from.has(offId) || until.has(offId) || from.has(onId) || !valid(minute)) return unknown();
    const interval = !stop && live.et && (minute === live.et.from || (freeExtraInterval && minute === 105));
    const at = plus || interval ? minute : Math.max(0, minute - 1);
    if (at < from.get(offId)!) return unknown();
    until.set(offId, at);
    from.set(onId, at);
  }
  const exits = [
    ...(live.h1Injuries ?? []), ...(live.h2Injuries ?? []),
    ...[...(live.h1Cards ?? []), ...(live.h2Cards ?? [])].filter(card => card.kind === 'red'),
  ];
  for (const { id, minute } of exits) {
    if (!id || !from.has(id) || !valid(minute) || minute < from.get(id)!) return unknown();
    until.set(id, Math.min(minute, until.get(id) ?? end));
  }
  return new Map([...from].map(([id, start]) => [id, [start, until.get(id) ?? end]]));
}

export function minutesOnPitch(live: MatchSheet, freeExtraInterval: boolean): Map<string, number> {
  const spells = spellsOnPitch(live, freeExtraInterval);
  return new Map([...spells].map(([id, [start, end]]) => [id, end - start]));
}

type RecordLine = Pick<CompStatLine, 'apps' | 'minutes' | 'starts'>;
type PlayerRecord = Pick<CMPlayer, 'comp' | 'apps'>;

function recordedStarts({ apps, starts }: RecordLine): number | null {
  if (!Number.isSafeInteger(apps) || apps < 0) return null;
  if (!apps && starts === undefined) return 0;
  return typeof starts === 'number' && Number.isSafeInteger(starts) && starts >= 0 && starts <= apps
    ? starts : null;
}

// Never turn a partial season into a complete one after the next match.
export function nextStarts(prior: RecordLine, started: boolean): number | undefined {
  const before = recordedStarts(prior);
  return before === null ? undefined : before + Number(started);
}

function recordedMinutes({ apps, minutes }: RecordLine): number | null {
  if (!Number.isSafeInteger(apps) || apps < 0) return null;
  if (!apps && minutes === undefined) return 0;
  return typeof minutes === 'number' && Number.isSafeInteger(minutes) && minutes >= 0 && minutes <= apps * 120
    ? minutes : null;
}

export function nextMinutes(prior: RecordLine, played?: number): number | undefined {
  const before = recordedMinutes(prior);
  if (before === null || played === undefined || !Number.isInteger(played) || played < 0 || played > 120) return undefined;
  return before + played;
}

function competitionTotal(p: PlayerRecord, view: 'all' | CompBucket,
  recorded: (line: RecordLine) => number | null): number | null {
  if (view !== 'all') return recorded(p.comp?.[view] ?? { apps: 0 });
  let apps = 0, total = 0;
  for (const line of Object.values(p.comp ?? {})) {
    if (!line) continue;
    const value = recorded(line);
    if (value === null) return null;
    apps += line.apps;
    total += value;
  }
  return apps === (p.apps ?? 0) ? total : null;
}

export function competitionMinutes(p: PlayerRecord, view: 'all' | CompBucket): number | null {
  return competitionTotal(p, view, recordedMinutes);
}

export function competitionStarts(p: PlayerRecord, view: 'all' | CompBucket): number | null {
  return competitionTotal(p, view, recordedStarts);
}
