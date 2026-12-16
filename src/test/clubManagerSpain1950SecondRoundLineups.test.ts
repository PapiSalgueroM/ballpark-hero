import { describe, expect, it } from 'vitest';
import { SPAIN_1950_LEAGUE_CALENDAR } from '@/data/clubManagerSpain1950Calendar';
import { SPAIN_1950_SECOND_ROUND_LINEUPS } from '@/data/clubManagerSpain1950SecondRoundLineups';

const matchSheets = [
  [
    'Atlético de Madrid', 'CF Barcelona',
    'Marcel Domingo|Tinte|Lozano|Mújica|Hernández|Estruch|Escudero|Carlsson|Mascaró|Juncosa|Durán',
    'Ramallets|Martín|Curta|Calvet|Aloy|Marcos Aurelio|Szegedi|Gonzalvo III|Nicolau|Basora|César',
  ],
  [
    'Real Murcia', 'Atlético de Bilbao',
    'Gómez|Cobo|Mateu|Salas|Almagro|Tito Blanco|Tito II|Juanete|Calsita|Hériz|De la Vega',
    'Lezama|Areta I|Celaya|Canito|Nando|Manolín|Gainza|Panizo|Venancio|Iriondo|Zarra',
  ],
  [
    'Real Valladolid Deportivo', 'Sevilla FC',
    'Saso|Pepín|Babot|Lesmes|Lesmes II|Coque|Lasala|Ortega|Aldecoa|Munné|Ara',
    'Busto|Venys|Antúnez|Guillamón|Enrique|Ramoní|Alconero|Campos|Pineda|Oñoro|Araujo',
  ],
  [
    'Real Santander', 'Deportivo de La Coruña',
    'Juanito|Ruiz|Amorebieta|Teruel|Alsúa II|Pin|Elizondo|Bermúdez|Echeveste|Mariano|Revuelta',
    'Acuña|Millán|Ponte|Moll|Oswaldo|Carlitos|Juananco|Waldo Botana|Tino|Franco|Corcuera',
  ],
  [
    'Celta de Vigo', 'CD Alcoyano',
    'Simón|Alonso|Villar|Otero|Lolín|Sobrado|Servando|Juan Vázquez|Mekerle|Hermida|Atienza',
    'Quiles|Cata|Suárez|Nasio|Cerdá|Alvarín|Pintor|Blanco|Pototo|Pierita|Quisco',
  ],
  [
    'CD Málaga', 'UD Lérida',
    'López|Arnau|González|Maciá|Torres|Loli|Becerril|Gutiérrez|Azcue|Muñiz|Bazán',
    'Rivero|Telechea|Rigau|Pellicer|Esquerda|Carrillo|Bidegain|Giménez|Ramón|Gausí|Fustero',
  ],
  [
    'RCD Español', 'Valencia CF',
    'Soler|Celma|Parra|Perdomo|Bolinches|Diego|Grau|Piquín|Marcet|Artigas|Segarra',
    'Pérez|Díaz|Monzó|Santacatalina|Puchades|Pasieguito|Seguí|Gago|Taltavull|Asensi|Fuertes',
  ],
  [
    'Real Sociedad', 'Real Madrid',
    'Eizaguirre|Marculeta II|Suárez|Murillo|Artigas|Ontoria|Basabe|Igoa|Caeiro|Pérez|Epi',
    'Juan Alonso|Navarro|Hon|Pont|Montalvo|Olmedo|Narro|Miguel Muñoz|Cabrera|Nemes|Pahiño',
  ],
] as const;

type Lineup = typeof SPAIN_1950_SECOND_ROUND_LINEUPS[number];

function expectMatchSheet(lineup: Lineup, homeNames: string, awayNames: string) {
  for (const [starters, names] of [[lineup.homeXI, homeNames], [lineup.awayXI, awayNames]] as const) {
    const actualNames = starters.map(({ name }) => name);
    expect(actualNames).toHaveLength(11);
    expect(new Set(actualNames.map(name => name.normalize('NFC').toLowerCase())).size).toBe(11);
    expect(actualNames.sort()).toEqual(names.split('|').sort());
  }
  const sourceHosts = lineup.sources.map(source => new URL(source).hostname);
  expect(new Set(sourceHosts).size).toBeGreaterThanOrEqual(2);
}

describe('1950-51 Spanish Primera División second round lineups', () => {
  it('covers all eight fixtures on September 17', () => {
    const matchday = SPAIN_1950_LEAGUE_CALENDAR.find(({ round }) => round === 2);
    expect(matchday?.date).toBe('1950-09-17');
    const documentedFixtures = SPAIN_1950_SECOND_ROUND_LINEUPS.map(({ home, away }) => ({ home, away }));
    expect(documentedFixtures).toEqual(matchSheets.map(([home, away]) => ({ home, away })));
    expect(matchday?.fixtures).toEqual(documentedFixtures);
  });

  it.each(matchSheets)('holds two sourced starting elevens for %s vs %s', (home, away, homeNames, awayNames) => {
    const lineup = SPAIN_1950_SECOND_ROUND_LINEUPS.find(match => match.home === home && match.away === away);
    expect(lineup).toBeDefined();
    expectMatchSheet(lineup!, homeNames, awayNames);
  });

  it('records only the two independently corroborated goalkeeper roles', () => {
    expect(SPAIN_1950_SECOND_ROUND_LINEUPS.flatMap(({ homeXI, awayXI }) =>
      [...homeXI, ...awayXI].filter(({ line }) => line !== undefined),
    )).toEqual([{ name: 'Gómez', line: 'GK' }, { name: 'Lezama', line: 'GK' }]);
  });

  it('rejects a duplicate, an uncorroborated starter, and a one-domain match sheet', () => {
    const [lineup] = SPAIN_1950_SECOND_ROUND_LINEUPS;
    const [, , homeNames, awayNames] = matchSheets[0];
    const correctedNames = lineup.homeXI.slice(1);
    expect(() => expectMatchSheet({ ...lineup, homeXI: [correctedNames[0], ...correctedNames] }, homeNames, awayNames))
      .toThrow();
    expect(() => expectMatchSheet({ ...lineup, homeXI: [{ name: 'Pérez Payá' }, ...correctedNames] }, homeNames, awayNames))
      .toThrow();
    expect(() => expectMatchSheet({ ...lineup, sources: [lineup.sources[0], lineup.sources[0]] }, homeNames, awayNames))
      .toThrow();
  });
});
