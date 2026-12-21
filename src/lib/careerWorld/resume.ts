import { formats } from './catalog';
import { careers, modes, saveKey, worldPath } from './directory';
import { endOfSeason, seasonLimit } from './engine';
import { readWorld } from './storage';

// Shared by the directory and the home shelf. Never open a write fence for a
// preview, and never send a player to a damaged or completed slot.
export function activeCareers(storage: Pick<Storage, 'getItem'> | null) {
  if (!storage) return [];
  return formats.flatMap(f => modes.flatMap(job => {
    try {
      const key = saveKey(f.id, job);
      const data = storage.getItem(key);
      const w = data && readWorld(data, f, job);
      if (!w || w.retired || (endOfSeason(f, w) && w.season === seasonLimit(w))) return [];
      const upcoming = f.calendar[w.events.length];
      const half = w.live?.halftime;
      const next = half ? `${upcoming} · Halftime ${half.us}–${half.them} vs ${half.rival}`
        : w.live ? upcoming + ' in progress' : upcoming ?? 'Season review';
      return [{ id: f.id, sport: f.name, job, name: w.name, season: w.season,
        progress: w.events.length + '/' + f.calendar.length, next, key,
        icon: careers.find(game => game.id === f.id)?.icon, path: worldPath(f.id, job) }];
    } catch { return []; }
  }));
}
