import { validFilm } from './film';
import { validRadio } from './raceOrders';
import { validAppointment } from './appointments';
import { specialties } from './specialties';
import { validStories } from './stories';
import { validHalves } from './halftime';
import { careerTraits } from './traits';
import { validChallenges } from './rivals';
import { validDevelopment } from './development';
import { validAccounts } from './agreements';
import { validMemories } from './life';
import { validStages } from './tourRounds';
import { validGarage, validRaceReport } from './garage';
import { createDepth, hasSquad, validDepth } from './depth';
import LZString from 'lz-string';
import { createSaveFence, type FenceStore } from '../saveFence';
import type { Job, SportFormat } from './format';
import { openingHalf, prepareEvent, previewPlan, seasonLimit, type World } from './engine';

import { saveKey } from './directory';
export { saveKey };
const bounded = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
const label = (v: unknown) => typeof v === 'string' && v.length > 0;
const list = (v: unknown, size: number) => Array.isArray(v) && v.length === size;

// Full snapshots preserve the exact results and finances even as future formats change.
export function readWorld(raw: string, f: SportFormat, job: Job): World | null {
  try {
    const w: World = JSON.parse(raw.startsWith('lz1:') ? LZString.decompressFromUTF16(raw.slice(4)) : raw);
    if (w.importedFromFile !== undefined && w.importedFromFile !== true) return null;
    if (w.version !== 1 || w.job !== job || w.sport !== f.id || !label(w.name) || w.name.length > 28
      || !label(w.seed) || !f.roles.includes(w.role) || typeof w.retired !== 'boolean'
      || !bounded(w.season, seasonLimit(w)) || !w.season || !bounded(w.resources, 1e9) || !bounded(w.xp, 1e7)
      || !bounded(w.contract, 2) || (w.staff !== null && !bounded(w.staff, 2))
      || !bounded(w.recovery, 2) || ![w.trust, w.energy, w.morale].every(n => bounded(n, 100))
      || !Array.isArray(w.ledger) || !w.ledger.every(label) || !list(w.levels, 3) || !w.levels.every(l => bounded(l, 3))
      || !list(w.field, f.field.length) || !Array.isArray(w.events) || w.events.length > f.calendar.length) return null;
    if (!w.field.every((p, id) => p.id === id && label(p.name) && label(p.team) && Number.isFinite(p.points)
      && p.drawRating === undefined && bounded(p.starts, w.events.length) && bounded(p.wins, p.starts) && bounded(p.rating, 99) && p.rating >= 40
      && list(p.skills, 3) && p.skills.every(n => bounded(n, 99) && n >= 40)
      && Array.isArray(p.log) && p.log.every(Number.isFinite))) return null;
    if (!validFilm(w, f.calendar.length) || !validAppointment(w, f) || !validStories(w, f.calendar.length) || !validDevelopment(w)) return null;
    if (w.garage !== undefined && !validGarage(w.garage, f, job, w.events.length)) return null;
    const complete = w.events.length === f.calendar.length;
    if (w.live?.race !== undefined) {
      if (complete || !validRadio(w) || !list(w.live.stages, 0) || !prepareEvent(f,w,w.live.plan)) return null;
    } else if (w.live !== undefined && w.live?.halftime === undefined) {
      if (complete || !w.live || !validStages(w.live.stages, w.sport, true)) return null;
      const quote = previewPlan(w, w.live.plan);
      if (!quote || w.resources + quote.cost < 0 || w.live.plan.unit !== undefined
        || (w.live.plan.promise !== undefined && w.events.length + 1 >= f.calendar.length)
        || w.live.plan.tactic !== w.live.stages[0].tactic) return null;
    }
    const eventOK = (e: World['events'][number]) => label(e.headline) && (e.mentored === undefined || e.mentored === true) && (e.selection === undefined || label(e.selection)) && typeof e.detail === 'string'
      && (e.partnerBonus === undefined || e.partnerBonus === 200)
      && (e.assignment === undefined || (job === 'athlete' && hasSquad(w) && ['Starter', 'Rotation', 'Reserve'].includes(e.assignment)))
      && f.roles.includes(e.role) && label(e.report) && bounded(e.income, 1e7) && bounded(e.rating, 99) && e.rating >= 40 && bounded(e.readiness, 100)
      && (e.peak === null || label(e.peak)) && typeof e.automatic === 'boolean' && typeof e.setback === 'boolean' && [e.trustChange, e.moraleChange].every(n => bounded(Math.abs(n), 100) && typeof n === 'number')
      && list(e.marks, f.field.length) && e.marks.every(label) && Array.isArray(e.stats)
      && e.stats.every(s => label(s.label) && typeof s.value === 'string')
      && validHalves(e, f, job)
      && (e.stages === undefined || validStages(e.stages, w.sport, false))
      && (e.cars === undefined || (validRaceReport(e.cars, f) && e.cars.every((c, i) =>
        new RegExp('^' + (c.out ? 'DNF ' : '') + 'P[1-9][0-9]?$').test(e.marks[i])
        && Number(e.marks[i].split('P')[1]) <= f.field.length)))
      && Array.isArray(e.highlights) && e.highlights.every(label) && bounded(e.performance, 100)
      && [e.choice, e.plan, e.prep].every(label) && [e.earned, e.cash, e.points].every(Number.isFinite)
      && bounded(e.rank, f.field.length) && e.rank > 0;
    if (!w.events.every(eventOK) || (w.retired && !complete) || !list(w.history, w.season - Number(!complete))
      || !w.history.every((h, i) => h.season === i + 1 && label(h.winner) && label(h.review) && label(h.contract)
        && bounded(h.finish, f.field.length) && h.finish > 0 && Number.isFinite(h.points)
        && list(h.entries, f.field.length) && h.entries.every(row => label(row.name) && label(row.team))
        && bounded(h.wins, f.calendar.length) && list(h.standings, f.field.length)
        && h.standings.every(r => label(r.name) && label(r.team) && Number.isFinite(r.points) && bounded(r.wins, f.calendar.length))
        && list(h.events, f.calendar.length) && h.events.every(eventOK))) return null;
    if (!validChallenges(w, f.calendar.length) || !validMemories(w, f.calendar.length) || !validAccounts(w, f.calendar.length)) return null;
    if (job === 'manager' && hasSquad(w)) {
      if (w.depth === undefined) w.depth = createDepth(f, w);
      else if (!validDepth(w, f, w.depth)) return null;
    } else if (w.depth !== undefined) return null;
    if (w.specialty !== undefined && !specialties(w).some(s => s.id === w.specialty && s.rank > 0)) return null;
    if (w.trait !== undefined && !careerTraits(w).some(t => t.id === w.trait && t.unlocked)) return null;
    if (w.live?.halftime !== undefined) {
      if (complete || !w.live.halftime || !list(w.live.stages, 0)) return null;
      const played = openingHalf(f, w, w.live.plan);
      if (!played || JSON.stringify(played) !== JSON.stringify(w.live.halftime)) return null;
    }
    return w;
  } catch { return null; }
}

export type StoreResult = 'written' | 'moved' | 'failed';
export function openSlot(f: SportFormat, job: Job, readStorage: () => FenceStore = () => window.localStorage) {
  const key = saveKey(f.id, job);
  const fence = createSaveFence(readStorage);
  fence.adopt(key);
  let raw: string | null = null;
  let blocked = false;
  try { raw = readStorage().getItem(key); } catch { blocked = true; }
  const initial = raw === null ? null : readWorld(raw, f, job);
  const damaged = raw !== null && !initial;
  return {
    initial, blocked, damaged, key,
    write(next: World | null): StoreResult {
      if (blocked || damaged && next) return 'failed';
      let data: string | null = null;
      try {
        if (next) {
          const json = JSON.stringify(next);
          // Keep short careers cheap to update. Long schedules share a storage
          // quota with other sports and benefit from the repeated event keys.
          data = json.length > 65536 ? 'lz1:' + LZString.compressToUTF16(json) : json;
          if (!readWorld(data, f, job)) return 'failed';
        }
      } catch { return 'failed'; }
      let changed = false;
      const outcome = fence.write(key, () => {
        try {
          const store = readStorage();
          if (store.getItem(key) !== raw) { changed = true; return false; }
          if (data === null) store.removeItem(key);
          else store.setItem(key, data);
          if (store.getItem(key) !== data) return false;
          raw = data;
          return true;
        } catch { return false; }
      }, true);
      return changed ? 'moved' : outcome;
    },
  };
}
