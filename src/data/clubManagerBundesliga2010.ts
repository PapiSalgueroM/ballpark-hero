import type { BakedPlayer } from './clubManagerRosters';
import { openingPlayers10, type Row } from './clubManagerUdinese2010';

export const BUNDESLIGA_2010 = 20100912;

// DFB ID and shirt, January age. Existing prices stay in the previous
// edition. Pairs are dated player-scores quotes in euros, single numbers
// are peer estimates in millions of pounds. See clubManagerBundesliga2010.py.
export const german10: Readonly<Record<string, Row[]>> = {
  'Hannover 96': [
    [14540, 1, 'Florian Fromlowitz', 'GK', 'Germany', 23, null],
    [12944, 3, 'Leon Andreasen', 'CM', 'Denmark', 26, null],
    [18809, 4, 'Emanuel Pogatetz', 'CB', 'Austria', 26, null],
    [14544, 5, 'Mario Eggimann', 'CB', 'Switzerland', 28, 2.5],
    [14543, 6, 'Steven Cherundolo', 'RB', 'USA', 30, null],
    [14558, 7, 'Sérgio da Silva Pinto', 'CM', 'Germany', 29, null, ['LM', 'RM']],
    [22208, 11, 'Didier Ya Konan', 'ST', 'Ivory Coast', 25, null],
    [3216, 13, 'Jan Schlaudraff', 'CF', 'Germany', 26, null, ['CAM', 'RM', 'ST']],
    [3117, 15, 'Constant Djakpa', 'LB', 'Ivory Coast', 23, null, [], 'Bayer Leverkusen'],
    [22386, 17, 'Moritz Stoppelkamp', 'LW', 'Germany', 23, null, ['RM', 'RW']],
    [14548, 19, 'Christian Schulz', 'CB', 'Germany', 26, null, ['LB']],
    [94113, 20, 'Ron-Robert Zieler', 'GK', 'Germany', 20, [21327, 300000]],
    [3119, 21, 'Karim Haggui', 'CB', 'Tunisia', 25, null],
    [9730, 22, 'Valdet Rama', 'LW', 'Albania', 22, null],
    [14944, 23, 'Sofian Chahed', 'RB', 'Tunisia', 26, null, ['RM']],
    [27905, 25, 'Mohammed Abdellaoue', 'ST', 'Norway', 24, null],
    [16487, 28, 'Lars Stindl', 'RM', 'Germany', 21, [48298, 1750000], ['CAM', 'CM', 'LM', 'RW']],
    [9105, 30, 'Carlitos', 'RM', 'Portugal', 27, [17352, 1000000]],
    [3488, 32, 'Mikael Forssell', 'ST', 'Finland', 28, null],
    [14970, 33, 'Manuel Schmiedebach', 'CDM', 'Germany', 21, null, ['CM', 'LM', 'RM']],
    [14547, 34, 'Konstantin Rausch', 'LB', 'Germany', 19, null, ['LM', 'LW']],
    [129763, 35, 'Christopher Avevor', 'CB', 'Germany', 17, [94174, 100000]],
  ],
  'Mainz': [
    [415, 2, 'Bo Svensson', 'CB', 'Denmark', 30, [14974, 1250000]],
    [24382, 3, 'Malik Fathi', 'LB', 'Germany', 26, null, ['CDM', 'CM'], 'Spartak Moscow'],
    [414, 4, 'Nikolce Noveski', 'CB', 'North Macedonia', 30, null],
    [24746, 6, 'Marco Caligiuri', 'RM', 'Germany', 25, [6287, 1400000], ['CM', 'RB']],
    [13452, 7, 'Eugen Polanski', 'CDM', 'Poland', 23, null, ['CM', 'LM', 'RM']],
    [26168, 8, 'Radoslav Zabavník', 'LB', 'Slovakia', 29, null, ['RB']],
    [24752, 9, 'Sami Allagui', 'ST', 'Tunisia', 23, null, ['CAM']],
    [28327, 10, 'Jan Simak', 'CAM', 'Czech Republic', 31, null],
    [156189, 14, 'André Schürrle', 'LW', 'Germany', 19, null, ['LM', 'ST']],
    [445, 15, 'Jan Kirchhoff', 'CB', 'Germany', 19, [49734, 200000], ['CDM', 'RM']],
    [420, 16, 'Florian Heller', 'RM', 'Germany', 27, null, ['LW', 'RB', 'ST']],
    [66840, 17, 'Haruna Babangida', 'RW', 'Nigeria', 27, null],
    [1470, 18, 'Lewis Holtby', 'CM', 'Germany', 19, null, ['CAM', 'LW', 'RM', 'RW', 'ST'], 'Schalke 04'],
    [426, 19, 'Elkin Soto', 'CM', 'Colombia', 29, null, ['LM']],
    [422, 21, 'Miroslav Karhan', 'CDM', 'Slovakia', 33, 2.3, ['CM', 'RM']],
    [20269, 22, 'Christian Fuchs', 'LB', 'Austria', 23, null, ['LM', 'RB'], 'Bochum'],
    [3135, 23, 'Marcel Risse', 'RM', 'Germany', 20, null, ['RW', 'ST'], 'Bayer Leverkusen'],
    [20271, 25, 'Andreas Ivanschitz', 'CAM', 'Austria', 26, null, ['LM', 'RM'], 'Panathinaikos'],
    [411, 26, 'Niko Bungert', 'CB', 'Germany', 23, null, ['RB']],
    [78189, 28, 'Ádám Szalai', 'ST', 'Hungary', 22, null, ['LW']],
    [410, 29, 'Christian Wetklo', 'GK', 'Germany', 29, [1363, 400000]],
    [3054, 33, 'Heinz Müller', 'GK', 'Germany', 31, null],
  ],
  'Nürnberg': [
    [245, 1, 'Raphael Schäfer', 'GK', 'Germany', 30, null],
    [21252, 2, 'Timmy Simons', 'CDM', 'Belgium', 33, null, ['CM', 'LM', 'RM']],
    [478, 3, 'Per Nilsson', 'CB', 'Sweden', 27, [18100, 1250000]],
    [253, 5, 'Andreas Wolf', 'CB', 'Germany', 27, null],
    [297, 6, 'Dominic Maroh', 'CB', 'Slovenia', 22, null],
    [1883, 8, 'Christian Eigler', 'RW', 'Germany', 26, null, ['LM', 'LW', 'RM', 'ST']],
    [56204, 10, 'Albert Bunjaku', 'ST', 'Kosovo', 26, null, ['LM', 'LW']],
    [259, 11, 'Marek Mintál', 'CAM', 'Slovakia', 32, null],
    [3143, 13, 'Jens Hegeler', 'RM', 'Germany', 21, [51168, 900000], ['CM', 'LM', 'RW'], 'Bayer Leverkusen'],
    [222458, 14, 'Róbert Mak', 'LM', 'Slovakia', 18, [92180, 250000], ['LW', 'RW', 'ST']],
    [256, 16, 'Juri Judt', 'RB', 'Germany', 23, 2.9],
    [265, 17, 'Mike Frantz', 'CDM', 'Germany', 23, null, ['LM', 'LW', 'RW']],
    [18406, 18, 'Almog Cohen', 'CM', 'Israel', 21, [56711, 350000], ['LM', 'RM']],
    [247, 20, 'Pascal Bieler', 'LB', 'Germany', 23, 2.3],
    [112350, 22, 'İlkay Gündoğan', 'CM', 'Germany', 19, null, ['CAM', 'LM', 'RM']],
    [28361, 23, 'Julian Schieber', 'ST', 'Germany', 20, null, ['LW'], 'Stuttgart'],
    [250, 25, 'Javier Pinola', 'LB', 'Argentina', 26, null],
    [2820, 29, 'Rubin Okotie', 'ST', 'Austria', 22, [31493, 1750000]],
    [273, 30, 'Alexander Stephan', 'GK', 'Germany', 23, [21345, 400000]],
    [3247, 37, 'Mehmet Ekici', 'CAM', 'Turkey', 19, null, ['CM', 'LM', 'LW', 'RM', 'RW', 'ST'], 'Bayern Munich'],
    [330, 38, 'Philipp Wollscheid', 'CB', 'Germany', 20, [53173, 200000]],
  ],
  'Köln': [
    [168, 1, 'Faryd Mondragón', 'GK', 'Colombia', 38, null],
    [170, 2, 'Miso Brecko', 'RB', 'Slovenia', 25, null, ['LB']],
    [175, 3, 'Youssef Mohamad', 'CB', 'Lebanon', 29, null],
    [28325, 5, 'Martin Lanig', 'CDM', 'Germany', 25, null, ['CAM', 'CM', 'LM', 'RM']],
    [189, 6, 'Taner Yalçın', 'CDM', 'Germany', 19, null, ['CAM', 'CM']],
    [16484, 7, 'Sebastian Freis', 'RM', 'Germany', 24, [25468, 1750000], ['RW', 'ST']],
    [21146, 8, 'Petit', 'CDM', 'Portugal', 33, null, ['CM', 'LM', 'RM']],
    [3206, 10, 'Lukas Podolski', 'ST', 'Germany', 24, null, ['CAM', 'LW']],
    [193, 11, 'Milivoje Novakovic', 'ST', 'Slovenia', 30, null],
    [28921, 12, 'Andrezinho', 'RB', 'Brazil', 28, 1.5],
    [84919, 16, 'Christopher Schorch', 'RB', 'Germany', 20, 1.5],
    [188, 17, 'Kevin Pezzoni', 'CB', 'Germany', 20, 2.0, ['LM']],
    [106697, 19, 'Mato Jajalo', 'CDM', 'Bosnia and Herzegovina', 21, null, [], 'Siena'],
    [190, 20, 'Adil Chihi', 'RW', 'Morocco', 21, null],
    [179, 21, 'Pedro Geromel', 'CB', 'Brazil', 24, null],
    [186, 22, 'Fabrice Ehret', 'LB', 'France', 30, null, ['LW']],
    [173, 23, 'Kevin McKenna', 'CB', 'Canada', 29, 1.6],
    [111486, 25, 'Adam Matuschyk', 'CDM', 'Poland', 20, null, ['CAM', 'CM', 'LM']],
    [157460, 27, 'Christian Clemens', 'RW', 'Germany', 18, null, ['LM', 'LW', 'RM']],
    [111475, 32, 'Stephan Salger', 'LB', 'Germany', 19, 1.5],
    [90829, 34, 'Miro Varvodić', 'GK', 'Croatia', 20, 2.0],
  ],
  'St. Pauli': [
    [10647, 2, 'Florian Lechner', 'RB', 'Germany', 28, 1.5, ['LB']],
    [40915, 4, 'Fabio Morena', 'CB', 'Germany', 29, 1.6],
    [10466, 5, 'Carlos Zambrano', 'CB', 'Peru', 20, null, [], 'Schalke 04'],
    [111398, 6, 'Bastian Oczipka', 'LB', 'Germany', 20, null, ['LW'], 'Bayer Leverkusen'],
    [10659, 7, 'Rouwen Hennings', 'CAM', 'Germany', 22, [16311, 1200000], ['LW', 'RM', 'RW', 'ST']],
    [10652, 8, 'Florian Bruns', 'CDM', 'Germany', 30, null, ['LW', 'RM', 'RW']],
    [10658, 9, 'Marius Ebbers', 'ST', 'Germany', 31, 2.1, ['CM', 'LW']],
    [24750, 10, 'Charles Takyi', 'CAM', 'Ghana', 25, null, ['CM', 'RW']],
    [10646, 11, 'Ralph Gunesch', 'CB', 'Germany', 26, 2.3, ['LB', 'RB']],
    [7506, 13, 'Gerald Asamoah', 'ST', 'Germany', 31, [258, 1500000], ['CAM', 'CM', 'LW', 'RW'], 'Schalke 04'],
    [26800, 16, 'Markus Thorandt', 'CB', 'Germany', 28, null, ['RB']],
    [10649, 17, 'Fabian Boll', 'RM', 'Germany', 30, 1.2, ['CM', 'LM']],
    [29226, 18, 'Max Kruse', 'CF', 'Germany', 21, null, ['CAM', 'CM', 'LW', 'RM', 'RW']],
    [1462, 20, 'Matthias Lehmann', 'CDM', 'Germany', 26, null, ['CAM', 'CM', 'LM', 'RM']],
    [14601, 22, 'Fin Bartels', 'RW', 'Germany', 22, null, ['LM', 'LW', 'RB', 'ST']],
    [3155, 23, 'Deniz Naki', 'CF', 'Germany', 20, null, ['CAM', 'LW']],
    [41125, 24, 'Carsten Rothenbach', 'RB', 'Germany', 29, null],
    [10641, 25, 'Mathias Hain', 'GK', 'Germany', 37, 0.6],
    [167, 26, 'Thomas Kessler', 'GK', 'Germany', 23, null, [], 'Köln'],
    [12953, 28, 'Moritz Volz', 'RB', 'Germany', 26, null, ['LB']],
    [10653, 30, 'Dennis Daube', 'RM', 'Germany', 20, 0.5, ['LM']],
  ],
};

const roles = new Map<string, NonNullable<Row[7]>>();
export const germanLoans10 = Object.entries(german10).flatMap(([club, rows]) =>
  rows.flatMap(([id, , name, position, nation, age, , other, parent]) => {
    if (other?.length) roles.set(JSON.stringify(['era2010', club, name, position, 2010 - age, 0]), other);
    // Hegeler and Zambrano both had a second season at their borrowing clubs.
    const endDate = id === 3143 || id === 10466 ? '2012-06-30' : '2011-06-30';
    return parent ? [{ club, name, position, nation, age, other: other ?? [], parent, endDate } as const] : [];
  }));

export function germanRoles10(club: string, years: number, p: {
  name: string; position: string; age: number; worldRosterKey?: string; generated?: boolean;
}) {
  if (p.generated) return;
  return roles.get(p.worldRosterKey ?? JSON.stringify(['era2010', club, p.name, p.position, 2010 + years - p.age, 0]));
}

export function estimatesGerman10(club: string) {
  return german10[club]?.filter(row => typeof row[6] === 'number').map(row => row[2]);
}

export function withGerman10(base: Record<string, BakedPlayer[]>) {
  const result = { ...base };
  for (const [club, players] of Object.entries(german10)) {
    result[club] = openingPlayers10(base, club, players).sort((a, b) => b.v - a.v);
  }
  return result;
}
