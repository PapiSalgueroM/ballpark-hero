import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HistoricalMatchesScreen } from '@/components/club-manager/HistoricalMatchesScreen';
import { SPAIN_1950_LEAGUE_CALENDAR } from '@/data/clubManagerSpain1950Calendar';
import { SPAIN_1950_THIRD_ROUND_LINEUPS } from '@/data/clubManagerSpain1950ThirdRoundLineups';
import {
  beginHistoricalMatch, historicalMatchSaveKey, playHistoricalPeriod, readHistoricalMatch, SPAIN_1950_MATCH,
  SPAIN_1950_SECOND_ROUND_MATCHES, SPAIN_1950_THIRD_ROUND_MATCHES,
} from '@/lib/clubManagerHistoricalMatch';
import { SAVE_KEY } from '@/lib/clubManagerSaveKeys';

const reference = [
  ['Atlético de Madrid', 'Real Murcia', 'Marcel Domingo|Tinte|Mújica|Lozano|Hernández|Estruch|Juncosa|Durán|Carlsson|Mascaró|Escudero',
    'Gómez|Cobo|Aramberri|Bernabé|Almagro|Tito Blanco|Tito II|Aretio|Del Toro|Hériz|De la Vega'],
  ['Atlético de Bilbao', 'Real Valladolid Deportivo', 'Lezama|Celaya|Areta I|Canito|Manolín|Nando|Iriondo|Venancio|Zarra|Panizo|Gainza',
    'Saso|Lesmes I|Babot|Lesmes II|Ortega|Lasala|Tatono|Coque|Munné|Aldekoa|Pepín'],
  ['Sevilla FC', 'Real Santander', 'Busto|Guillamón|Venys|Antúnez|Ramoní|Enrique|Oñoro|Arza|Araujo|Pineda|Campos',
    'Juanito|Teruel|Amorebieta|Lorín|Herrero|Bermúdez|Pin|Revuelta|Mariano|Alfonso|Echeveste'],
  ['Deportivo de La Coruña', 'Celta de Vigo', 'Acuña|García|Ponte|Millán|Waldo Botana|Carlitos|Oswaldo|Gómez|Corcuera|Rafael Franco|Tino',
    'Simón|Bermejo|Lolín|Otero|Alonso|Villar|Sobrado|Atienza|Santiago Vázquez|Mekerle|Juan Vázquez'],
  ['CD Alcoyano', 'CD Málaga', 'Quiles|Suárez|Catá|Blanco|Alvarín|Pintor|Cerdá|Nasio|Quisco|Pierita|Pototo',
    'López|Maciá|Arnau|González|Becerril|Loli|Bazán|Gutiérrez|Torres|Azcue|Muñiz'],
  ['UD Lérida', 'RCD Español', 'Rivero|Telechea|Carrillo|Esquerda|Pellicer|Giménez|Martínez|Bidegain|Ramón|Nogués|Fustero',
    'Soler|Casas|Parra|Perdomo|Bolinches|Veloy|Grau|Piquín|Artigas|Arcas|Egea'],
  ['Valencia CF', 'Real Sociedad', 'Pérez|Asensi|Monzó|Díaz|Santacatalina|Puchades|Pasieguito|Fuertes|Gago|Taltavull|Seguí',
    'Eizaguirre|Marculeta II|Suárez|Murillo|Ontoria|Artigas|Epi|Pérez|Caeiro|Igoa|Basabe'],
  ['CF Barcelona', 'Real Madrid', 'Velasco|Calvet|Martín|Segarra|Gonzalvo III|Szegedi|Marcos Aurelio|Aloy|Basora|César|Nicolau',
    'Juan Alonso|Azcárate|García|Navarro|Hon|Oliva|Olmedo|Macala|Pahiño|Molowny|Arsuaga'],
] as const;

function starterNames(players: readonly { name: string }[]) {
  const names = players.map(player => player.name);
  expect(names).toHaveLength(11);
  expect(new Set(names).size).toBe(11);
  return names.sort();
}

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

it('admits exactly the eight documented September 24 matches, each with independent provenance', () => {
  const day = SPAIN_1950_LEAGUE_CALENDAR.find(matchday => matchday.round === 3)!;
  expect(day.date).toBe('1950-09-24');
  expect(SPAIN_1950_THIRD_ROUND_MATCHES.map(({ home, away, date }) => ({ home, away, date }))).toEqual(
    day.fixtures.map(({ home, away }) => ({ home, away, date: '1950-09-24' })),
  );
  expect(new Set(SPAIN_1950_THIRD_ROUND_MATCHES.map(historicalMatchSaveKey)).size).toBe(8);
  expect(SPAIN_1950_THIRD_ROUND_LINEUPS).toHaveLength(8);
  for (const [index, [home, away, homeNames, awayNames]] of reference.entries()) {
    const lineup = SPAIN_1950_THIRD_ROUND_LINEUPS[index];
    expect(lineup).toMatchObject({ home, away });
    expect(starterNames(lineup.homeXI)).toEqual(homeNames.split('|').sort());
    expect(starterNames(lineup.awayXI)).toEqual(awayNames.split('|').sort());
    expect(new Set(lineup.sources.map(source => new URL(source).hostname)).size).toBeGreaterThanOrEqual(2);
  }
});

it('refuses an unsaved third-round half, then reloads its exact replay alongside the two earlier rounds', async () => {
  const second = SPAIN_1950_SECOND_ROUND_MATCHES.find(match => match.home === 'Real Murcia')!;
  const startingWorld = 'a'.repeat(32);
  const earlier = [SPAIN_1950_MATCH, second].map(fixture => [
    historicalMatchSaveKey(fixture), JSON.stringify(playHistoricalPeriod(beginHistoricalMatch(startingWorld, 'home', fixture), 0, 'attack')),
  ] as const);
  for (const [key, value] of earlier) localStorage.setItem(key, value);
  localStorage.setItem(SAVE_KEY, 'ordinary career sentinel');
  const fixture = SPAIN_1950_THIRD_ROUND_MATCHES.find(match => match.home === 'CF Barcelona')!;
  const key = historicalMatchSaveKey(fixture);
  expect(key).toBe('dukb-cm-historical-match-v1:spain-1950-round-3-cf-barcelona');
  const view = render(<HistoricalMatchesScreen onBack={() => {}} />);
  const openMatch = () => {
    fireEvent.click(view.getByText('Spanish First Division round 3 · 24 September 1950'));
    fireEvent.click(view.getByRole('button', { name: 'CF Barcelona vs Real Madrid' }));
  };
  openMatch();
  fireEvent.click(view.getByText('Original starting lineups'));
  const home = within(view.getByRole('list', { name: 'CF Barcelona starting XI' }));
  const away = within(view.getByRole('list', { name: 'Real Madrid starting XI' }));
  expect(home.getByText('Szegedi')).toBeVisible();
  expect(away.getByText('Hon')).toBeVisible();
  expect(away.queryByText('Pont')).toBeNull();
  fireEvent.click(view.getByRole('button', { name: 'Manage Real Madrid' }));
  const firstHalf = await view.findByRole('button', { name: 'Play first half' });
  const kickoff = localStorage.getItem(key)!;
  expect(readHistoricalMatch(kickoff, fixture)?.managed).toBe('away');
  expect(readHistoricalMatch(kickoff, second)).toBeNull();
  const put = Storage.prototype.setItem;
  let refuse = true;
  let attempted: string | undefined;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key && refuse) { attempted = value; return; }
    return put.call(this, name, value);
  });
  fireEvent.click(firstHalf);
  expect(await view.findByText('This action could not be saved. Try again.')).toBeVisible();
  expect(localStorage.getItem(key)).toBe(kickoff);
  expect(readHistoricalMatch(attempted!, fixture)?.halves).toHaveLength(1);
  refuse = false;
  fireEvent.click(firstHalf);
  const secondHalf = await view.findByRole('button', { name: 'Play second half' });
  expect(localStorage.getItem(key)).toBe(attempted);
  fireEvent.click(secondHalf);
  await waitFor(() => expect(readHistoricalMatch(localStorage.getItem(key)!, fixture)?.halves).toHaveLength(2));
  const full = localStorage.getItem(key)!;
  const archive = await view.findByRole('link', { name: 'Match archive' });
  expect(archive.parentElement).toHaveTextContent(/^Recorded result CF Barcelona 7-2 Real Madrid./);
  fireEvent.click(view.getByRole('button', { name: 'Back to historical matches' }));
  openMatch();
  expect(view.getByLabelText('Simulated score')).toHaveTextContent('Full-time');
  expect(localStorage.getItem(key)).toBe(full);
  for (const [oldKey, value] of earlier) expect(localStorage.getItem(oldKey)).toBe(value);
  expect(localStorage.getItem(SAVE_KEY)).toBe('ordinary career sentinel');
});
