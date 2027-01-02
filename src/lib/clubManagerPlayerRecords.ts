import { historicalArrivalSearch, seasonLabel, worldYear, type CareerState, type FreeAgent } from '@/lib/clubManager';
import type { clubPlayerSearch } from '@/lib/clubPlayerSearch';

type Lookup = ReturnType<typeof clubPlayerSearch>;
type RecordRow = { name: string; title: string; detail: string; review?: boolean };

function departure(player: FreeAgent) {
  if (player.trimmed) return 'Released to meet the squad limit';
  if (player.rivalExit) return 'Mutual release from ' + player.rivalExit.club;
  if (player.reason === 'expired') return 'Contract expired';
  if (player.reason === 'released') return 'Released';
  return 'Unattached';
}

// Never infer retirement from a missing transfer or an old release. When
// there are active transfer listings, still offer the free-agent shortcut.
export function playerRecords(career: CareerState, lookup: Lookup, freeOnly = false) {
  const rows: RecordRow[] = [];
  const free = (career.freeAgents ?? []).filter(p => lookup.matches(p.name));
  for (const p of free) {
    rows.push({ name: p.name, title: 'Free agent', detail: [
      p.position, 'Age ' + p.age, departure(p), 'Season ' + p.since, p.generated && 'Generated',
    ].filter(Boolean).join(' · ') });
  }
  if (freeOnly) return { rows, freeCount: free.length };
  const recent = new Set<string>();
  for (const p of [...(career.retiredLastSummer ?? []), ...(career.freeAgentsRetired ?? [])]) {
    if (!lookup.matches(p.name)) continue;
    recent.add(p.name);
    rows.push({ name: p.name, title: 'Retired last summer', detail: 'Age ' + p.age + ' · ' + p.rating + ' OVR' });
  }
  for (const name of new Set(career.retiredNames ?? [])) {
    if (!recent.has(name) && lookup.matches(name)) rows.push({ name, title: 'Retired', detail: 'Season unavailable' });
  }
  for (const p of career.freeAgentsLeft ?? []) {
    if (lookup.matches(p.name)) rows.push({ name: p.name, title: 'Left the simulated leagues', detail: 'Last summer · Age ' + p.age });
  }
  const year = worldYear(career);
  const active = career.historicalIntake?.active;
  for (const { name, season, club } of historicalArrivalSearch(career, lookup.matches)) {
    const status = year > season ? 'This class has passed. Earlier seasons stay as played.'
      : !active ? 'Historical arrivals are off. Enable by the end of the listed season.'
      : year < season ? 'Scheduled for a future class.'
      : club === career.clubName ? 'Review his contract before this season ends.'
      : 'Check this season’s class for his registration.';
    rows.push({ name, title: 'Historical arrivals', detail: club + ' · ' + seasonLabel(season) + ' · ' + status, review: year <= season });
  }
  return { rows, freeCount: free.length };
}
