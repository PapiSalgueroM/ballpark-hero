import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { LeagueChampions } from '@/components/soccer/LeagueChampions';
import { eraTitleEligible } from '@/lib/soccerCareerEraTitles';
import { ledgerLeague } from '@/lib/soccerCareerLeague';
import { COUNTRIES, countryLeague, managerArchiveYear, playerArchiveYear, recordedTitles, titleSeasons } from '@/lib/soccerLeagueChampions';

afterEach(cleanup);

it('matches all 180 league names and all 178 title winners to the historical season fields', () => {
  const editions = titleSeasons(2025);
  expect(editions.map(row => row.year)).toEqual(Array.from({ length: 36 }, (_, i) => 2025 - i));
  const vacant: string[] = [];
  for (const { year, titles } of editions) {
    COUNTRIES.forEach((country, i) => {
      const club = titles[i];
      const current = countryLeague(country, 2025);
      const field = ledgerLeague(current, year)!;
      expect(field.name).toBe(countryLeague(country, year));
      if (!club) { vacant.push(year + ' ' + country); return; }
      if (club === 'Montpellier') {
        expect(field.others.some(ids => ids.split('|').includes('montpellier'))).toBe(true);
      } else expect(eraTitleEligible(club === 'Paris Saint-Germain' ? 'PSG' : club, current, year)).toBe(true);
    });
  }
  expect(vacant).toEqual(['2004 Italy', '1992 France']);
  expect(editions[0].titles).toEqual(['Arsenal', 'Barcelona', 'Inter Milan', 'Bayern Munich', 'Paris Saint-Germain']);
  expect(editions[editions.length - 1].titles).toEqual(['Arsenal', 'Barcelona', 'Sampdoria', 'Kaiserslautern', 'Marseille']);
  expect(editions.find(row => row.year === 2005)?.titles[2]).toBe('Inter Milan');
});

it('counts only awarded trophies up to each selected season', () => {
  for (const { year, titles } of titleSeasons(2025)) for (const [i, country] of COUNTRIES.entries()) {
    const previous = new Map(recordedTitles(year - 1, country));
    if (titles[i]) previous.set(titles[i]!, (previous.get(titles[i]!) ?? 0) + 1);
    expect(new Map(recordedTitles(year, country))).toEqual(previous);
  }
  expect(recordedTitles(2025, 'England')[0]).toEqual(['Manchester United', 13]);
  expect(new Map(recordedTitles(2014, 'England')).has('Leicester City')).toBe(false);
  expect(new Map(recordedTitles(2015, 'England')).get('Leicester City')).toBe(1);
});

it('stops at the last finished season without assuming dates missing from an old save', () => {
  expect(managerArchiveYear(2015, 1, false)).toBe(2014);
  expect(managerArchiveYear(2015, 1, true)).toBe(2015);
  expect(managerArchiveYear(2015, 2, false)).toBe(2015);
  expect(managerArchiveYear(undefined, 1, false)).toBeNull();
  expect(managerArchiveYear(2010, 0, false)).toBeNull();
  expect(playerArchiveYear([{ type: 'youth', year: 2006 }, { type: 'playing' }])).toBeNull();
  expect(playerArchiveYear([{ type: 'playing', year: 2005 }, { type: 'playing', year: 2004 }])).toBe(2005);
  expect(titleSeasons(2072)).toEqual(titleSeasons(2025));
  for (const year of [null, 1989, NaN, 2001.5]) expect(titleSeasons(year)).toEqual([]);
});

it('switches years and countries, excludes future results and handles a switch to an older save', () => {
  const { rerender, container } = render(<LeagueChampions through={2020} />);
  const choose = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
  const count = (text: string) => within(screen.getByLabelText('Titles in this period')).getByText(text).parentElement!;
  expect(screen.queryByText('2021-22')).toBeNull();
  choose('Champions by season', '1992');
  expect(screen.getByText('No title awarded')).toBeInTheDocument();
  choose('Count titles by country', 'France');
  expect(count('Marseille')).toHaveTextContent('2');
  choose('Champions by season', '2015');
  expect(screen.getByText('Leicester City')).toBeInTheDocument();
  rerender(<LeagueChampions through={1990} />);
  expect(screen.getByLabelText('Champions by season')).toHaveValue('1990');
  expect(screen.getByText('First Division')).toBeInTheDocument();
  expect(screen.queryByText('Leicester City')).toBeNull();
  rerender(<LeagueChampions through={null} />);
  expect(container).toBeEmptyDOMElement();
});
