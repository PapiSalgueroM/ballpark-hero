import type { SPAIN_1950_SECOND_ROUND_LINEUPS } from './clubManagerSpain1950SecondRoundLineups';

type Lineup = typeof SPAIN_1950_SECOND_ROUND_LINEUPS[number];

const EL_ALCAZAR = 'https://patrimoniodigital.castillalamancha.es/bidicam/en/catalogo_imagenes/grupo.do?interno=S&path=1552482#page=';
const WORLD_FOOTBALL = 'https://www.worldfootball.net/match-report/co97/spain-primera-division/';
const players = (...names: string[]) => names.map(name => ({ name }));

// Starting membership as reported for October 1.
export const SPAIN_1950_FOURTH_ROUND_LINEUPS: readonly Lineup[] = [
  {
    home: 'Real Murcia',
    away: 'CF Barcelona',
    homeXI: players('Gómez', 'Cobo', 'Aramberri', 'Bernabé', 'Almagro', 'Tito Blanco',
      'Tito II', 'Aretio', 'Calsita', 'Hériz', 'De la Vega'),
    awayXI: players('Velasco', 'Calvet', 'Szegedi', 'Segarra', 'Martín', 'Gonzalvo III',
      'Basora', 'Marcos Aurelio', 'César', 'Aloy', 'Nicolau'),
    sources: [EL_ALCAZAR + '5', 'https://goldelmurcia.es/archivo-grana/partidos/2105'],
  },
  {
    home: 'Real Valladolid Deportivo',
    away: 'Atlético de Madrid',
    homeXI: players('Saso', 'Lesmes I', 'Babot', 'Lesmes II', 'Ortega', 'Lasala',
      'Tatono', 'Coque', 'Munné', 'Aldecoa', 'Pepín'),
    awayXI: players('Marcel Domingo', 'Tinte', 'Aparicio', 'Cobo', 'Silva', 'Hernández',
      'Juncosa', 'Mascaró', 'Pérez Payá', 'Carlsson', 'Escudero'),
    sources: ['https://www.infoatleti.es/partido/19501001', WORLD_FOOTBALL + 'ma1881469/real-valladolid_atletico-madrid/',
      EL_ALCAZAR + '6'],
  },
  {
    home: 'Real Santander',
    away: 'Atlético de Bilbao',
    homeXI: players('Juanito', 'Lorín', 'Amorebieta', 'Ruiz', 'Herrero', 'Felipe',
      'Revuelta', 'Bermúdez', 'Mariano', 'Elizondo', 'Echeveste'),
    awayXI: players('Lezama', 'Celaya', 'Areta I', 'Canito', 'Manolín', 'Nando',
      'Iriondo', 'Venancio', 'Zarra', 'Panizo', 'Gainza'),
    sources: [EL_ALCAZAR + '5', 'https://www.athletic-club.eus/en/teams/athletic-club/1950-51/liga/matches/racing-vs-athletic-club/1_431/',
      'https://donfutbolisto.com/de/spiel/santander-atletico-de-bilbao-primera-division-01-10-1950/',
      'https://www.statmuse.com/fc/match/10-1-1950-rsc-vs-ath-19322'],
  },
  {
    home: 'Celta de Vigo',
    away: 'Sevilla FC',
    homeXI: players('Simón', 'Gaitós', 'Lolín', 'Otero', 'Servando', 'Yayo',
      'Atienza', 'Santiago Vázquez', 'Mekerle', 'Sobrado', 'Juan Vázquez'),
    awayXI: players('Busto', 'Guillamón', 'Antúnez', 'Venys', 'Ramoní', 'Enrique',
      'Bomba', 'Arza', 'Cabrera', 'Pineda', 'Campos'),
    sources: [EL_ALCAZAR + '5', WORLD_FOOTBALL + 'ma1881463/celta-de-vigo_sevilla-fc/'],
  },
  {
    home: 'CD Málaga',
    away: 'Deportivo de La Coruña',
    homeXI: players('López', 'Rubio', 'Arnau', 'González', 'Becerril', 'Loli',
      'Azcue', 'Bazán', 'Gutiérrez', 'Torres', 'Chao'),
    awayXI: players('Acuña', 'García', 'Ponte', 'Millán', 'Waldo Botana', 'Carlitos',
      'Corcuera', 'Oswaldo', 'Rafael Franco', 'Tino', 'Gómez'),
    sources: [EL_ALCAZAR + '5', WORLD_FOOTBALL + 'ma1881464/malaga-cf_deportivo-a-coruna/'],
  },
  {
    home: 'RCD Español',
    away: 'CD Alcoyano',
    homeXI: players('Soler', 'Casas', 'Parra', 'Perdomo', 'Bolinches', 'Diego',
      'Grau', 'Piquín', 'Marcet', 'Artigas', 'Egea'),
    awayXI: players('Quiles', 'Suárez', 'Catá', 'Blanco', 'Alvarín', 'Pintor',
      'Quisco', 'Vinuesa', 'Mundo', 'Nasio', 'Pototo'),
    sources: [EL_ALCAZAR + '5', 'https://donfutbolisto.com/pt/jogo/espanol-alcoyano-primera-division-01-10-1950/'],
  },
  {
    home: 'Real Sociedad',
    away: 'UD Lérida',
    homeXI: players('Eizaguirre', 'Murillo', 'Suárez', 'Marculeta II', 'Ontoria', 'Artigas',
      'Epi', 'Barinaga', 'Caeiro', 'Igoa', 'Basabe'),
    awayXI: players('Rivero', 'Telechea', 'Ramón', 'Carrillo', 'Giménez', 'Esquerda',
      'Nogués', 'Martínez', 'Pellicer', 'Bidegain', 'Fustero'),
    sources: [EL_ALCAZAR + '5', 'https://www.bdfutbol.com/es/p/p.php?id=3229'],
  },
  {
    home: 'Real Madrid',
    away: 'Valencia CF',
    homeXI: players('Juan Alonso', 'Clemente', 'Hon', 'Navarro', 'Miguel Muñoz', 'Narro',
      'Olmedo', 'Luciano', 'Pahiño', 'Molowny', 'Arsuaga'),
    awayXI: players('Pérez', 'Asensi', 'Monzó', 'Díaz', 'Santacatalina', 'Puchades',
      'Gago', 'Pasieguito', 'Fuertes', 'Taltavull', 'Seguí'),
    sources: [EL_ALCAZAR + '6', 'https://www.bdfutbol.com/es/p/p.php?id=3230',
      'https://www.statmuse.com/fc/match/10-1-1950-rma-vs-val-19324'],
  },
];
