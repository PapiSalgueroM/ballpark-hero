import { describe, expect, it } from 'vitest';
import { SPAIN_1950_OPENING } from '@/data/clubManagerSpain1950Opening';
import { SPAIN_1950_OPENING_LINEUPS } from '@/data/clubManagerSpain1950Lineups';

// Match sheet membership with the reconciled period names. Order differs across sources.
const openingMatchSheets = [
  [
    'CD Alcoyano', 'Real Santander',
    'Quiles|Cata|Suárez|Nasio|Cerdá|Alvarín|Pintor|Pitarch|Pototo|Pierita|Quisco',
    'Juanito|Ruiz|Amorebieta|Teruel|Alsúa II|Pin|Elizondo|Bermúdez|Echeveste|Mariano|Revuelta',
  ],
  [
    'Atlético de Bilbao', 'Atlético de Madrid',
    'Cayetano|Areta I|Celaya|Canito|Nando|Manolín|Gainza|Artetxe|Venancio|Iriondo|Zarra',
    'Marcel Domingo|Tinte|Lozano|Mújica|Hernández|Polo|Escudero|Carlsson|Mascaró|Juncosa|Pérez Payá',
  ],
  [
    'CF Barcelona', 'Real Sociedad',
    'Ramallets|Martín|Curta|Calvet|Aloy|Marcos Aurelio|Szegedi|Gonzalvo III|Nicolau|Basora|César',
    'Eizaguirre|Marculeta II|Suárez|Murillo|Ontoria|Artigas|Basabe|Igoa|Hériz|Pérez|Epi',
  ],
  [
    'Deportivo de La Coruña', 'Real Valladolid Deportivo',
    'Acuña|Millán|Ponte|Gómez|Moll|Oswaldo|Carlitos|Juananco|Waldo Botana|Corcuera|Tino',
    'Saso|Pepín|Babot|Lesmes|Lesmes II|Coque|Lasala|Ortega|Aldecoa|Munné|Ara',
  ],
  [
    'UD Lérida', 'Celta de Vigo',
    'Rivero|Pellicer|Esquerda|Carrillo|Telechea|Rigau|Bidegain|Roca|Fustero|Ramón|Gausí',
    'Simón|Alonso|Villar|Otero|Lolín|Sobrado|Servando|Juan Vázquez|Mekerle|Hermida|Atienza',
  ],
  [
    'Real Madrid', 'RCD Español',
    'Juan Alonso|Navarro|Oliva|Pont|Clemente|Montalvo|Olmedo|Miguel Muñoz|Arsuaga|Macala|Pahiño',
    'Soler|Perdomo|Fernando|Artigas|Marcet|Piquín|Grau|Diego|Celma|Bolinches|Arcas',
  ],
  [
    'Sevilla FC', 'Real Murcia',
    'Busto|Venys|Antúnez|Guillamón|Ramoní|Alconero|Campos|Doménech|Oñoro|Araujo|Arza',
    'Martí|Salas|Mateu|Cobo|Sierra|Hériz|Juanete|Ruiz|Tito Blanco|De la Vega|Almagro',
  ],
  [
    'Valencia CF', 'CD Málaga',
    'Pérez|Díaz|Monzó|Pasieguito|Puchades|Santacatalina|Seguí|Fuertes|Taltavull|Gago|Asensi',
    'López|González|Arnau|Maciá|Torres|Gutiérrez|Robles|Loli|Muñiz|Bazán|Azcue',
  ],
] as const;

describe('1950-51 Spanish Primera División opening lineups', () => {
  it('ties the eight lineup records to their distinct period-name fixtures', () => {
    expect(SPAIN_1950_OPENING.date).toBe('1950-09-10');
    expect(SPAIN_1950_OPENING_LINEUPS.map(({ home, away }) => ({ home, away })))
      .toEqual(SPAIN_1950_OPENING.fixtures);
    for (const { sources } of SPAIN_1950_OPENING_LINEUPS) {
      expect(new Set(sources.map(source => new URL(source).hostname)).size).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(openingMatchSheets)('keeps the two complete starting elevens for %s vs %s', (home, away, homeNames, awayNames) => {
    const fixture = SPAIN_1950_OPENING_LINEUPS.find(match => match.home === home && match.away === away);
    expect(fixture).toBeDefined();
    expect(fixture?.homeXI.map(({ name }) => name).sort()).toEqual(homeNames.split('|').sort());
    expect(fixture?.awayXI.map(({ name }) => name).sort()).toEqual(awayNames.split('|').sort());
    for (const starter of [...fixture!.homeXI, ...fixture!.awayXI]) {
      expect(Object.keys(starter).sort()).toEqual(starter.line === undefined ? ['name'] : ['line', 'name']);
    }
  });

  it('holds only corroborated broad roles in the Bilbao opener', () => {
    const fixture = SPAIN_1950_OPENING_LINEUPS.find(match => match.home === 'Atlético de Bilbao');
    const roles = (starters: typeof SPAIN_1950_OPENING_LINEUPS[number]['homeXI']) =>
      Object.fromEntries(starters.map(({ name, line }) => [name, line]));
    expect(roles(fixture!.homeXI)).toEqual({
      Cayetano: 'GK', Celaya: 'DEF', 'Areta I': undefined, Canito: 'DEF', 'Manolín': 'MID',
      Nando: undefined, Iriondo: 'ATT', Venancio: 'ATT', Zarra: 'ATT', Artetxe: 'ATT', Gainza: 'ATT',
    });
    expect(roles(fixture!.awayXI)).toEqual({
      'Marcel Domingo': 'GK', Tinte: undefined, Polo: undefined, Lozano: undefined,
      'Hernández': undefined, 'Mújica': undefined, Juncosa: 'ATT', 'Mascaró': undefined,
      'Pérez Payá': 'ATT', Carlsson: 'ATT', Escudero: 'ATT',
    });
  });
});
