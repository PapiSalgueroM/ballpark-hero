import { GermanPlayoff } from './GermanPlayoff';
import { GermanSecondTierTable } from './GermanSecondTierTable';
import { recordedGermanPlayoff } from '@/lib/soccerBundesligaPlayoff';
import { useState } from 'react';
import { COUNTRIES, countryLeague, recordedTitles, titleSeasons } from '@/lib/soccerLeagueChampions';

const label = (year: number) => `${year}-${String(year + 1).slice(-2)}`;
const select = 'mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground';

export function LeagueChampions({ through }: { through: number | null }) {
  const editions = titleSeasons(through);
  const [selectedYear, selectYear] = useState<number | null>(null);
  const [nation, selectNation] = useState<typeof COUNTRIES[number]>('England');
  if (!editions.length) return null;
  const shown = editions.find(row => row.year === selectedYear) ?? editions[0];
  const from = label(editions[editions.length - 1].year);
  const playoff = nation === 'Germany' && recordedGermanPlayoff(shown.year);
  const ranking = recordedTitles(shown.year, nation);
  return (
    <details data-league-archive className="my-2 min-w-0 rounded-xl border border-border px-3 text-xs text-foreground">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">League champions · Real history</summary>
      <p className="mb-3 leading-relaxed text-muted-foreground">
        Real top-flight results from {from} to {label(editions[0].year)}. Your save can play out differently.
      </p>
      <label className="block font-semibold">
        Season
        <select aria-label="Champions by season" className={select} value={shown.year}
          onChange={event => selectYear(Number(event.target.value))}>
          {editions.map(row => <option key={row.year} value={row.year}>{label(row.year)}</option>)}
        </select>
      </label>
      <dl className="my-3 divide-y divide-border" aria-live="polite">
        {COUNTRIES.map((country, index) => (
          <div key={country} data-champions-country={country} className="flex items-center justify-between gap-2 py-2">
            <dt className="shrink-0">
              <span className="block font-semibold">{countryLeague(country, shown.year)}</span>
              <span className="text-muted-foreground">{country}</span>
            </dt>
            <dd className="min-w-0 break-words text-right font-semibold">
              {shown.titles[index] ?? <span className="text-muted-foreground">No title awarded</span>}
            </dd>
          </div>
        ))}
      </dl>
      <label className="block font-semibold">
        Title count · {from} to {label(shown.year)}
        <select aria-label="Count titles by country" value={nation} className={select}
          onChange={event => {
            const value = COUNTRIES.find(c => c === event.target.value);
            if (value) selectNation(value);
          }}>
          {COUNTRIES.map(country => <option key={country}>{country}</option>)}
        </select>
      </label>
      {playoff && <GermanPlayoff tie={playoff} historical />}
      {nation === 'Germany' && shown.year >= 2005 && shown.year < 2008 && (
        <p className="my-3">The bottom three went down automatically. There was no playoff.</p>
      )}
      {nation === 'Germany' && <GermanSecondTierTable key={shown.year} year={shown.year} />}
      <ul aria-label="Titles in this period" className="my-3 space-y-1.5">
        {ranking.map(([club, count]) => (
          <li key={club} className="flex items-center justify-between gap-3">
            <span className="min-w-0 break-words">{club}</span>
            <b className="tabular-nums text-primary">{count}</b>
          </li>
        ))}
      </ul>
    </details>
  );
}
