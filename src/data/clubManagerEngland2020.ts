import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// England, 31 October 2020. See docs/SOCCER-ACCEPTANCE.md, batch 158.
// Do not infer membership from current_club_id in historical prices.
// Player ID, registration, position, country at the time, 1 January age,
// 13 October valuation (thousands of euros). Null denotes a youth estimate.
type Registration = readonly [number, string, BakedPlayer['p'], string, number, number | null];
const additions: Record<string, Registration[]> = {
  'Aston Villa': [
    [413403, 'Ezri Konsa', 'CB', 'England', 22, 12000],
    [233124, 'Kortney Hause', 'CB', 'England', 24, 6500],
    [324358, 'Ollie Watkins', 'ST', 'England', 24, 30000],
    [425334, 'Matty Cash', 'RB', 'England', 22, 12000],
    [412660, 'Keinan Davis', 'ST', 'England', 21, 2300],
    [503749, 'Jacob Ramsey', 'CM', 'England', 18, null],
  ],
  Burnley: [
    [74810, 'Ben Mee', 'CB', 'England', 30, 8000],
    [111114, 'Kevin Long', 'CB', 'Ireland', 29, 1600],
    [396174, 'Jimmy Dunne', 'CB', 'Ireland', 22, 200],
    [40613, 'Jack Cork', 'CM', 'England', 30, 8000],
    [15773, 'Phil Bardsley', 'RB', 'Scotland', 34, 800],
    [285033, 'Will Norris', 'GK', 'England', 26, 250],
    [397102, 'Josh Benson', 'CM', 'England', 20, null],
    [49755, 'Dale Stephens', 'CM', 'England', 30, 4800],
  ],
  Newcastle: [[148262, 'Jeff Hendrick', 'CM', 'Ireland', 27, 9000]],
  // Returned 31 July. The last available price was on 8 April.
  'Schalke 04': [[245537, 'Nabil Bentaleb', 'CDM', 'Algeria', 25, 4000]],
  // Alavés price dated 8 October.
  'Alavés': [[176591, 'Jota Peleteiro', 'RW', 'Spain', 28, 2500]],
};

// Newest October edition only. Newcastle listed 25 seniors and the younger
// Longstaff was on the U21 list. Willems returned to Frankfurt in June.
// His last valuation was 16 September. See batch 159 for the registrations.
const october: Record<string, Registration[]> = {
  Newcastle: [
    [183318, 'Jamaal Lascelles', 'CB', 'England', 26, 14500],
    [135343, 'Fabian Schär', 'CB', 'Switzerland', 28, 13000],
    [142389, 'Mark Gillespie', 'GK', 'England', 27, 400],
    [346018, 'Jamal Lewis', 'LB', 'Northern Ireland', 21, 15000],
    [146795, 'Ryan Fraser', 'LW', 'Scotland', 25, 16000],
    [199527, 'Jacob Murphy', 'RM', 'England', 24, 3500],
  ],
  'Eintracht Frankfurt': [[146258, 'Jetro Willems', 'LB', 'Netherlands', 25, 4500]],
};

const departures: Record<string, string[]> = {
  'Aston Villa': ['Jota Peleteiro', 'Jonathan Kodjia', 'Borja Bastón', 'Ørjan Nyland', 'Ally Samatta'],
  Burnley: ['Jeff Hendrick', 'Aaron Lennon'],
  Brighton: ['Dale Stephens'],
  Newcastle: ['Nabil Bentaleb'],
};

export function england20Seller(club: string) {
  return Object.prototype.hasOwnProperty.call(additions, club) || Object.prototype.hasOwnProperty.call(departures, club);
}

export function estimatedMidfielder20(club: string) {
  return Object.prototype.hasOwnProperty.call(additions, club) ? additions[club].find(r => r[5] === null)?.[1] : undefined;
}

// The October transfers link this squad to Newcastle, Valladolid and Lazio.
// Values from 8 October, except Atienza (29 June 2019) and Escalante (29 October).
const spanish: Record<string, Registration[]> = {
  Eibar: [
    [71548, 'Anaitz Arbilla', 'CB', 'Spain', 32, 1500],
    [203043, 'Pedro Bigas', 'CB', 'Spain', 29, 2000],
    [337922, 'Esteban Burgos', 'CB', 'Argentina', 27, 800],
    [93936, 'Kike García', 'ST', 'Spain', 30, 2400],
    [39907, 'Pape Diop', 'CDM', 'Senegal', 33, 1000],
    [81988, 'Sergi Enrich', 'ST', 'Spain', 29, 2500],
    [223890, 'Rober Correa', 'RB', 'Spain', 27, 600],
    [480955, 'Miguel Atienza', 'CM', 'Spain', 20, 150],
    [79352, 'Quique González', 'ST', 'Spain', 29, 800],
    [199299, 'Damian Kądzior', 'RW', 'Poland', 27, 2000],
  ],
  Lazio: [[266795, 'Gonzalo Escalante', 'CM', 'Argentina', 26, 3200]],
  Valladolid: [[60890, 'Fabián Orellana', 'RW', 'Chile', 33, 1500]],
};

// Valladolid, 31 October 2020. Use the 8 October prices for the additions.
// Exclude the January arrivals. The two loans have separate ownership records.
const castile: Record<string, Registration[]> = {
  Valladolid: [
    [188838, 'Bruno González', 'CB', 'Spain', 29, 800],
    [221321, 'Joaquín Fernández', 'CB', 'Spain', 23, 3000],
    [235412, 'Jawad El Yamiq', 'CB', 'Morocco', 27, 1200],
    [51667, 'Kiko Olivas', 'CB', 'Spain', 31, 1500],
    [37403, 'Roberto', 'GK', 'Spain', 33, 800],
    [247652, 'Shon Weissman', 'ST', 'Israel', 23, 6000],
    [142027, 'Pablo Hervías', 'RB', 'Spain', 26, 800],
    [202984, 'Roque Mesa', 'CM', 'Spain', 30, 4000],
    [527698, 'Kike Pérez', 'CM', 'Spain', 22, 600],
    [481084, 'Marcos André', 'ST', 'Brazil', 23, 900],
    [358115, 'Luis Pérez', 'RB', 'Spain', 24, 900],
    [65331, 'Míchel Herrero', 'CM', 'Spain', 31, 1500],
    [404688, 'Waldo Rubio', 'LW', 'Spain', 24, 1000],
    [139434, 'Raúl Carnero', 'LB', 'Spain', 30, 800],
  ],
  Getafe: [[251106, 'Enes Ünal', 'ST', 'Turkey', 22, 9000]],
  Huesca: [[199369, 'Sandro Ramírez', 'ST', 'Spain', 24, 3000]],
  Barcelona: [[351892, 'Matheus Fernandes', 'CDM', 'Brazil', 21, 3000]],
};

// The 31 January transfer of Cabaco links the two centre-back groups.
// Keep prices at 8 October and winter arrivals off the October team sheets.
const getafeAndLevante: Record<string, Registration[]> = {
  Getafe: [
    [302991, 'Erick Cabaco', 'CB', 'Uruguay', 24, 3000],
    [71559, 'Xabi Etxeita', 'CB', 'Spain', 32, 1000],
    [248330, 'Chema Rodríguez', 'CB', 'Spain', 27, 1000],
    [158795, 'David Timor', 'CDM', 'Spain', 30, 1500],
    [246335, 'Rubén Yáñez', 'GK', 'Spain', 26, 300],
  ],
  Valencia: [[263860, 'Jason Remeseiro', 'RW', 'Spain', 25, 3000]],
  Levante: [
    [257851, 'Rúben Vezo', 'CB', 'Portugal', 25, 6000],
    [175323, 'Óscar Duarte', 'CB', 'Costa Rica', 30, 700],
    [158791, 'Sergio Postigo', 'CB', 'Spain', 31, 1200],
    [387129, 'Róber Pier', 'CB', 'Spain', 24, 1200],
    [299715, 'Koke Vegas', 'GK', 'Spain', 24, 500],
    [455181, 'Jorge de Frutos', 'RW', 'Spain', 22, 2500],
    [422460, 'Dani Gómez', 'ST', 'Spain', 21, 1500],
    [349856, 'Son', 'RB', 'Spain', 25, 700],
    [145769, 'Sergio León', 'ST', 'Spain', 30, 2000],
    [245014, 'Enis Bardhi', 'CM', 'North Macedonia', 24, 20000],
    [125931, 'Toño García', 'LB', 'Spain', 30, 800],
    [205569, 'Mickaël Malsa', 'CDM', 'Martinique', 24, 2500],
    [129679, 'Cheick Doukouré', 'CDM', "Cote d'Ivoire", 27, 500],
  ],
};

export function autumnRegistrations20(base: Record<string, BakedPlayer[]>, newcastle: boolean, eibar: boolean, valladolid: boolean, getafe: boolean) {
  const out = { ...base };
  for (const [club, names] of Object.entries(departures)) {
    out[club] = out[club].filter(row => !names.includes(row.n));
  }
  if (newcastle) {
    // Rose and Atsu are off the English list and Willems is back in Germany. The three outgoing
    // loans are handled separately with their real owners and dates.
    out.Newcastle = out.Newcastle.filter(p => p.n !== 'Danny Rose' && p.n !== 'Christian Atsu' && p.n !== 'Jetro Willems')
      .map(p => p.n === 'Joelinton' ? { ...p, p: 'ST', nation: 'Brazil' } : p);
  }
  const updates = newcastle ? [...Object.entries(additions), ...Object.entries(october)] : Object.entries(additions);
  if (eibar) {
    const left = ['Álvaro Tejero', 'Pablo de Blasis', 'Gonzalo Escalante', 'Fabián Orellana'];
    out.Eibar = out.Eibar.filter(p => !left.includes(p.n));
    updates.push(...Object.entries(spanish));
  }
  if (valladolid) {
    const returned = ['Sandro Ramírez', 'Pedro Porro', 'Enes Ünal', 'Matheus Fernandes'];
    out.Valladolid = out.Valladolid.filter(p => !returned.includes(p.n));
    updates.push(...Object.entries(castile));
  }
  if (getafe) {
    // Kenedy and Deyverson move via the loan list. The other loans out
    // retain their owners and lose the playing registration for one season.
    const left = ['Jason Remeseiro', 'Peter Etebo', 'Fayçal Fajr', 'Antunes', 'Amath Ndiaye'];
    out.Getafe = out.Getafe.filter(p => !left.includes(p.n));
    out.Levante = out.Levante.filter(p => p.n !== 'Erick Cabaco' && p.n !== 'Hernâni');
    updates.push(...Object.entries(getafeAndLevante));
  }
  for (const [club, rows] of updates) {
    // The first published Ramsey and Benson prices are in December. Use a
    // peer at the cutoff (Burnley midfielder Mace Goodridge, ID 382552).
    const players = rows.map(([, n, p, nation, a, euros]) => {
      const usd = usdOfEur((euros ?? 200) * 1000);
      return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd) };
    });
    out[club] = [...out[club], ...players].sort((a, b) => b.v - a.v);
  }
  return out;
}
