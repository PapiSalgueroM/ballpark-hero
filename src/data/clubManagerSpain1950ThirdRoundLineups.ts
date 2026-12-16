import type { SPAIN_1950_SECOND_ROUND_LINEUPS } from './clubManagerSpain1950SecondRoundLineups';

type Lineup = typeof SPAIN_1950_SECOND_ROUND_LINEUPS[number];

const EL_ALCAZAR = 'https://patrimoniodigital.castillalamancha.es/bidicam/en/catalogo_imagenes/grupo.do?interno=S&path=1552476#page=';
const WORLD_FOOTBALL = 'https://www.worldfootball.net/match-report/co97/spain-primera-division/';
const players = (...names: string[]) => names.map(name => ({ name }));

// Membership follows the September 24 match sheets. Positions and reserves are omitted.
export const SPAIN_1950_THIRD_ROUND_LINEUPS: readonly Lineup[] = [
  {
    home: 'Atlético de Madrid',
    away: 'Real Murcia',
    homeXI: players('Marcel Domingo', 'Tinte', 'Mújica', 'Lozano', 'Estruch', 'Hernández',
      'Juncosa', 'Durán', 'Carlsson', 'Mascaró', 'Escudero'),
    awayXI: players('Gómez', 'Cobo', 'Aramberri', 'Bernabé', 'Almagro', 'Tito Blanco',
      'Tito II', 'Aretio', 'Del Toro', 'Hériz', 'De la Vega'),
    sources: [EL_ALCAZAR + '6', 'https://www.infoatleti.es/partido/19500924',
      'https://goldelmurcia.es/archivo-grana/partidos/2103'],
  },
  {
    home: 'Atlético de Bilbao',
    away: 'Real Valladolid Deportivo',
    homeXI: players('Lezama', 'Celaya', 'Areta I', 'Canito', 'Manolín', 'Nando',
      'Iriondo', 'Venancio', 'Zarra', 'Panizo', 'Gainza'),
    awayXI: players('Saso', 'Lesmes I', 'Babot', 'Lesmes II', 'Ortega', 'Lasala',
      'Tatono', 'Coque', 'Munné', 'Aldekoa', 'Pepín'),
    sources: [EL_ALCAZAR + '7', 'https://www.athletic-club.eus/en/teams/athletic-club/1950-51/matches/1_430/',
      'https://es.besoccer.com/partido/athletic-bilbao/valladolid/195118/alineaciones'],
  },
  {
    home: 'Sevilla FC',
    away: 'Real Santander',
    homeXI: players('Busto', 'Guillamón', 'Antúnez', 'Venys', 'Ramoní', 'Enrique',
      'Oñoro', 'Arza', 'Araujo', 'Pineda', 'Campos'),
    awayXI: players('Juanito', 'Teruel', 'Amorebieta', 'Lorín', 'Herrero', 'Bermúdez',
      'Revuelta', 'Pin', 'Mariano', 'Alfonso', 'Echeveste'),
    sources: [EL_ALCAZAR + '7', WORLD_FOOTBALL + 'ma1881462/sevilla-fc_racing-santander/'],
  },
  {
    home: 'Deportivo de La Coruña',
    away: 'Celta de Vigo',
    homeXI: players('Acuña', 'García', 'Ponte', 'Millán', 'Waldo Botana', 'Carlitos',
      'Corcuera', 'Oswaldo', 'Rafael Franco', 'Tino', 'Gómez'),
    awayXI: players('Simón', 'Bermejo', 'Lolín', 'Otero', 'Alonso', 'Villar',
      'Atienza', 'Santiago Vázquez', 'Mekerle', 'Sobrado', 'Juan Vázquez'),
    sources: [EL_ALCAZAR + '7', WORLD_FOOTBALL + 'ma1881459/deportivo-a-coruna_celta-de-vigo/'],
  },
  {
    home: 'CD Alcoyano',
    away: 'CD Málaga',
    homeXI: players('Quiles', 'Suárez', 'Catá', 'Blanco', 'Alvarín', 'Pintor',
      'Quisco', 'Cerdá', 'Nasio', 'Pierita', 'Pototo'),
    awayXI: players('López', 'Maciá', 'Arnau', 'González', 'Becerril', 'Loli',
      'Azcue', 'Bazán', 'Gutiérrez', 'Torres', 'Muñiz'),
    sources: [EL_ALCAZAR + '7', WORLD_FOOTBALL + 'ma1881457/cd-alcoyano_malaga-cf/',
      'https://www.bdfutbol.com/en/p/p.php?id=3216'],
  },
  {
    home: 'UD Lérida',
    away: 'RCD Español',
    homeXI: players('Rivero', 'Telechea', 'Ramón', 'Carrillo', 'Giménez', 'Esquerda',
      'Nogués', 'Martínez', 'Pellicer', 'Bidegain', 'Fustero'),
    awayXI: players('Soler', 'Casas', 'Parra', 'Perdomo', 'Bolinches', 'Veloy',
      'Grau', 'Piquín', 'Arcas', 'Artigas', 'Egea'),
    sources: [EL_ALCAZAR + '7', WORLD_FOOTBALL + 'ma1881460/lleida-cf_rcd-espanyol/'],
  },
  {
    home: 'Valencia CF',
    away: 'Real Sociedad',
    homeXI: players('Pérez', 'Asensi', 'Monzó', 'Díaz', 'Santacatalina', 'Puchades',
      'Gago', 'Pasieguito', 'Taltavull', 'Fuertes', 'Seguí'),
    awayXI: players('Eizaguirre', 'Murillo', 'Suárez', 'Marculeta II', 'Ontoria', 'Artigas',
      'Epi', 'Pérez', 'Caeiro', 'Igoa', 'Basabe'),
    sources: [EL_ALCAZAR + '7', WORLD_FOOTBALL + 'ma1881455/valencia-cf_real-sociedad/'],
  },
  {
    home: 'CF Barcelona',
    away: 'Real Madrid',
    homeXI: players('Velasco', 'Calvet', 'Martín', 'Segarra', 'Gonzalvo III', 'Szegedi',
      'Basora', 'Marcos Aurelio', 'César', 'Aloy', 'Nicolau'),
    awayXI: players('Juan Alonso', 'Azcárate', 'García', 'Navarro', 'Hon', 'Oliva',
      'Macala', 'Olmedo', 'Pahiño', 'Molowny', 'Arsuaga'),
    sources: [EL_ALCAZAR + '6', 'https://www.statmuse.com/fc/match/9-24-1950-fcb-vs-rma-19313',
      'https://players.fcbarcelona.com/ca/partit/3219-barcelona-real-madrid'],
  },
];
