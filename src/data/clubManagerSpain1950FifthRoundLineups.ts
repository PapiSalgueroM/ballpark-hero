import type { SPAIN_1950_SECOND_ROUND_LINEUPS } from './clubManagerSpain1950SecondRoundLineups';

export interface Spain1950KeeperChange {
  readonly side: 'home' | 'away';
  readonly starter: string;
  readonly replacement: string;
  readonly minute: number;
}

type Lineup = typeof SPAIN_1950_SECOND_ROUND_LINEUPS[number] & {
  readonly keeperChange?: Spain1950KeeperChange;
};

const EL_ALCAZAR = 'https://patrimoniodigital.castillalamancha.es/bidicam/en/catalogo_imagenes/grupo.do?interno=S&path=1552488#page=';
const players = (...names: string[]) => names.map(name => ({ name }));

// Starts and two recorded keeper changes from the October 8 match sheets.
export const SPAIN_1950_FIFTH_ROUND_LINEUPS: readonly Lineup[] = [
  {
    home: 'Real Murcia',
    away: 'Real Valladolid Deportivo',
    homeXI: players('Gómez', 'Cobo', 'Aramberri', 'Bernabé', 'Tito Blanco', 'Sierra',
      'Tito II', 'Aretio', 'Calsita', 'Alcázar', 'De la Vega'),
    awayXI: players('Saso', 'Lesmes I', 'Babot', 'Lesmes II', 'Ortega', 'Lasala',
      'Ara', 'Coque', 'Munné', 'Aldecoa', 'Pepín'),
    sources: [EL_ALCAZAR + '5', 'https://goldelmurcia.es/archivo-grana/partidos/2107',
      'https://www.worldfootball.net/match-report/co97/spain-primera-division/ma1881473/real-murcia_real-valladolid/'],
  },
  {
    home: 'Atlético de Madrid',
    away: 'Real Santander',
    homeXI: players('Marcel Domingo', 'Tinte', 'Aparicio', 'Cobo', 'Silva', 'Mújica',
      'Juncosa', 'Mascaró', 'Pérez Payá', 'Carlsson', 'Escudero'),
    awayXI: players('Juanito', 'Teruel', 'Amorebieta', 'Lorín', 'Herrero', 'Mathiesen',
      'Revuelta', 'Bermúdez', 'Felipe', 'Alsúa II', 'Echeveste'),
    keeperChange: { side: 'away', starter: 'Juanito', replacement: 'Ortega', minute: 81 },
    sources: [EL_ALCAZAR + '6', 'https://www.infoatleti.es/partido/19501008',
      'https://www.bdfutbol.com/en/p/p.php?id=3234',
      'https://www.realracingclub.es/noticias/el-real-racing-club-expresa-su-pesar-por-el-fallecimiento-de-ortega'],
  },
  {
    home: 'Atlético de Bilbao',
    away: 'Celta de Vigo',
    homeXI: players('Lezama', 'Canito', 'Areta I', 'Garay', 'Nando', 'Manolín',
      'Iriondo', 'Venancio', 'Zarra', 'Gárate', 'Gainza'),
    awayXI: players('Simón', 'Alonso', 'Lolín', 'Otero', 'Servando', 'Guimeráns',
      'Atienza', 'Santiago Vázquez', 'Mekerle', 'Sobrado', 'Juan Vázquez'),
    keeperChange: { side: 'away', starter: 'Simón', replacement: 'Lobato', minute: 20 },
    sources: ['https://www.athletic-club.eus/en/teams/athletic-club/1950-51/liga/matches/athletic-club-vs-rc-celta/1_432/',
      'https://www.bdfutbol.com/es/p/p.php?id=3233',
      'https://www.worldfootball.net/match-report/co97/spain-primera-division/ma1881478/athletic-club_celta-de-vigo/lineup/'],
  },
  {
    home: 'Sevilla FC',
    away: 'CD Málaga',
    homeXI: players('Busto', 'Guillamón', 'Antúnez', 'Venys', 'Enrique', 'Ramoní',
      'Oñoro', 'Arza', 'Herrera', 'Pineda', 'Campos'),
    awayXI: players('López', 'Maciá', 'Arnau', 'González', 'Loli', 'Becerril',
      'Azcue', 'Bazán', 'Gutiérrez', 'Torres', 'Muñiz'),
    sources: [EL_ALCAZAR + '5', 'https://www.bdfutbol.com/es/p/p.php?id=3239'],
  },
  {
    home: 'Deportivo de La Coruña',
    away: 'RCD Español',
    homeXI: players('Acuña', 'Waldo Botana', 'Ponte', 'Millán', 'Carlitos', 'Cuenca',
      'Corcuera', 'Oswaldo', 'Ponce', 'Rafael Franco', 'Tino'),
    awayXI: players('Soler', 'Casas', 'Bolinches', 'Fernando', 'Perdomo', 'Diego',
      'Grau', 'Piquín', 'Marcet', 'Artigas', 'Segarra'),
    sources: [EL_ALCAZAR + '5', 'https://www.bdfutbol.com/es/p/p.php?id=3236'],
  },
  {
    home: 'CD Alcoyano',
    away: 'Real Sociedad',
    homeXI: players('Quiles', 'Suárez', 'Catá', 'Sáenz', 'Alvarín', 'Pintor',
      'Quisco', 'Vinuesa', 'Mundo', 'Olcina', 'Pototo'),
    awayXI: players('Eizaguirre', 'Murillo', 'Suárez', 'Marculeta II', 'Ontoria', 'Artigas',
      'Epi', 'Pérez', 'Caeiro', 'Igoa', 'Castivia'),
    sources: [EL_ALCAZAR + '5', 'https://www.worldfootball.net/match-report/co97/spain-primera-division/ma1881475/cd-alcoyano_real-sociedad/'],
  },
  {
    home: 'UD Lérida',
    away: 'Real Madrid',
    homeXI: players('Rivero', 'Telechea', 'Ramón', 'Carrillo', 'Giménez', 'Esquerda',
      'Nogués', 'Martínez', 'Pellicer', 'Bidegain', 'Fustero'),
    awayXI: players('Juan Alonso', 'Pont', 'Hon', 'Navarro', 'Miguel Muñoz', 'Oliva',
      'Macala', 'Luciano', 'Pahiño', 'Narro', 'Arsuaga'),
    sources: ['https://hemeroteca-paginas.mundodeportivo.com/EMD02/HEM/1950/10/09/MD19501009-004.pdf',
      'https://www.statmuse.com/fc/match/10-8-1950-ler-vs-rma-19331', EL_ALCAZAR + '6'],
  },
  {
    home: 'CF Barcelona',
    away: 'Valencia CF',
    homeXI: players('Ramallets', 'Biosca', 'Szegedi', 'Segarra', 'Martín', 'Gonzalvo III',
      'Basora', 'Marcos Aurelio', 'César', 'Jaime Escudero', 'Manchón'),
    awayXI: players('Pérez', 'Asensi', 'Monzó', 'Díaz', 'Santacatalina', 'Puchades',
      'Gago', 'Pasieguito', 'Amadeo', 'Fuertes', 'Seguí'),
    sources: [EL_ALCAZAR + '5', 'https://www.statmuse.com/fc/match/10-8-1950-fcb-vs-val-19329'],
  },
];
