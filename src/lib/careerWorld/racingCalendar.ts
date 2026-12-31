import type { SportFormat } from './format';

// Fictional venues and entrants. Cars are paired in a stable order so that a
// driver's display name never determines which pit crew or teammate they use.
type Pair = [string, string, number, string, number];
function grid(pairs: Pair[]): SportFormat['field'] {
  return pairs.flatMap(([team, name, rating, second, strength]) => [
    { team, name, rating }, { team, name: second, rating: strength },
  ]);
}

export const grandPrixGrid = grid([
  ['Kestrel Dynamics', 'Nico Fiori', 80, 'Alba Serrat', 81],
  ['Aurelia Works', 'Leo Dalmont', 92, 'Mateo Navas', 87],
  ['Vela Motorsport', 'Jade Ito', 90, 'Nils Eklund', 89],
  ['Riva Automobili', 'Enzo Valeri', 87, 'Pietro Rizzi', 85],
  ['Arrowhead Sport', 'Theo Laroche', 86, 'Erin Farlow', 83],
  ['Nordhavn', 'Kasper Bjerre', 82, 'Ari Niemi', 80],
  ['Obsidian GP', 'Ivo De Smet', 80, 'Katja Hahn', 78],
  ['Reef Engineering', 'Dylan Lorne', 79, 'Oscar Linden', 76],
  ['Sora Racing', 'Rei Fujino', 77, 'Lina Shim', 75],
  ['Lagoa GP', 'Hugo Telles', 75, 'Joana Freire', 73],
  ['Highline Autosport', 'Sam Idris', 73, 'Lucas Wynn', 71],
]);

export const stockGrid = grid([
  ['Harper Speed Shop', 'Will Fenner', 80, 'Della Marsh', 81],
  ['Copper Creek', 'Wyatt Haskell', 91, 'Trevor Birch', 87],
  ['Boulder Ridge', 'Rachel Alden', 90, 'Rudy Shaw', 89],
  ['Tidewater Autosport', 'Wade Irving', 88, 'Brennan Rich', 86],
  ['Sandhill Racing', 'Reese Jarvis', 87, 'Cooper Shawley', 84],
  ['Thunder Row', 'Cole Weaver', 86, 'Addison Gates', 82],
  ['Fork Road', 'Tess Hardy', 84, 'Clay Kendrick', 83],
  ['Wilder Brothers', 'Shane Ladd', 82, 'Bart Lyle', 81],
  ['Beacon Motors', 'Harvey Clay', 80, 'Clint Rollins', 79],
  ['Hampton Garage', 'Daryl Peach', 79, 'Elliot Boyle', 81],
  ['Evergreen Stock Cars', 'Jackson Webb', 79, 'Lana Holland', 77],
  ['Chandler Competition', 'Louis Tate', 78, 'Jesse Hawke', 77],
  ['Limestone Power', 'Gavin Green', 76, 'Cora Dawson', 77],
  ['Dust Bowl Racing', 'Donny Blake', 75, 'Noah Dixon', 74],
  ['Maple Run', 'Faye Walton', 74, 'Mark Winslow', 76],
  ['Horizon Chassis', 'Troy Chaney', 73, 'Eric Lawton', 72],
  ['Payne County', 'Lou Torres', 72, 'Ray Hickey', 71],
  ['South Bank', 'Jack Voss', 70, 'Penny Archer', 69],
]);

export interface Track {
  name: string;
  kind: 'street' | 'technical' | 'high speed' | 'short oval' | 'intermediate' | 'superspeedway' | 'road course';
  laps: number;
  wear: 1 | 2 | 3;
  sprint?: boolean;
  stages?: number;
}

function gp(name: string, kind: Track['kind'], laps: number, wear: Track['wear'], sprint = false): Track {
  return { name: name + ' GP', kind, laps, wear, sprint };
}

export const grandPrixTour = [
  gp('Coral Coast', 'street', 58, 2),
  gp('Pearl Delta', 'technical', 56, 3, true),
  gp('Shiro Pass', 'high speed', 53, 3),
  gp('Crescent Bay', 'street', 51, 1),
  gp('Dune Valley', 'technical', 57, 3, true),
  gp('Atlantic Quays', 'street', 57, 2, true),
  gp('Laurentian Isles', 'high speed', 70, 1),
  gp('Riviera Harbour', 'street', 78, 1),
  gp('Costa Azul', 'technical', 66, 3, true),
  gp('Danube Ring', 'technical', 70, 2),
  gp('Styrian Summit', 'high speed', 71, 2, true),
  gp('Fenland', 'high speed', 52, 3),
  gp('Ardenne Ridge', 'high speed', 44, 2, true),
  gp('Dune Park', 'technical', 72, 3),
  gp('Lombardy Pines', 'high speed', 53, 1),
  gp('Castile', 'street', 57, 2, true),
  gp('Caspian Gate', 'street', 51, 1),
  gp('Orchid Harbour', 'street', 62, 2, true),
  gp('Hill Country', 'technical', 56, 3),
  gp('Mesa Grande', 'high speed', 71, 1),
  gp('Serra Azul', 'technical', 71, 2, true),
  gp('Neon Valley', 'street', 50, 1),
  gp('Falcon Sands', 'high speed', 57, 3, true),
  gp('Sunset Marina', 'technical', 58, 2),
];

function stock(name: string, kind: Track['kind'], laps: number, wear: Track['wear'], stages = 3): Track {
  return { name, kind, laps, wear, stages };
}

export const stockTour = [
  stock('Pelican Beach 500', 'superspeedway', 200, 1),
  stock('Peach Loop 400', 'superspeedway', 260, 2),
  stock('Mission Hills', 'road course', 95, 2),
  stock('Red Mesa 400', 'intermediate', 267, 2),
  stock('Saguaro 312', 'short oval', 312, 2),
  stock('Flint River 400', 'intermediate', 300, 3),
  stock('Bell Foundry 500', 'short oval', 500, 2),
  stock('Ridge County 400', 'short oval', 400, 3),
  stock('Cypress Flats 500', 'superspeedway', 188, 1),
  stock('Lone Peak 400', 'intermediate', 267, 2),
  stock('Wheatland 400', 'intermediate', 267, 2),
  stock('Crow Hollow 400', 'short oval', 400, 3),
  stock('Hickory Lake 600', 'intermediate', 400, 3, 4),
  stock('Pine Summit 400', 'intermediate', 160, 1),
  stock('Lake Shore 400', 'intermediate', 200, 2),
  stock('Fog Valley', 'road course', 110, 3),
  stock('Mill Street', 'road course', 75, 1),
  stock('Peach Loop Night 400', 'superspeedway', 260, 2),
  stock('Sandstone 300', 'short oval', 300, 2),
  stock('Founders Square 400', 'intermediate', 160, 1),
  stock('Prairie Mile 350', 'intermediate', 350, 2),
  stock('Heartland 350', 'short oval', 400, 3),
  stock('Limestone Glen', 'road course', 90, 2),
  stock('Ridge County Night 400', 'short oval', 400, 3),
  stock('Port Rail 300', 'intermediate', 240, 2),
  stock('Pelican Beach 400', 'superspeedway', 160, 1),
  stock('Flint River 500', 'intermediate', 375, 3),
  stock('Bell Foundry Night 500', 'short oval', 500, 2),
  stock('Red Mesa Night 400', 'intermediate', 267, 2),
  stock('Wheatland Fall 400', 'intermediate', 267, 2),
  stock('Hickory Lake Infield', 'road course', 109, 2),
  stock('Cypress Flats Fall 500', 'superspeedway', 188, 1),
  stock('Crow Hollow Night 400', 'short oval', 400, 3),
  stock('Saguaro Fall 312', 'short oval', 312, 2),
  stock('Clay Furnace 500', 'short oval', 500, 2),
  stock('Sunset Keys 400', 'intermediate', 267, 3),
];
