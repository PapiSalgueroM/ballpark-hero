// The real draw guides the regional split. The save decides who qualifies.
// https://it.wikipedia.org/wiki/Lega_Pro_2014-2015
export const lega2014Groups = [
  ['AlbinoLeffe', 'Alessandria', 'Arezzo', 'Bassano', 'Como', 'Cremonese', 'Feralpisalò', 'Giana Erminio',
    'Lumezzane', 'Mantova', 'Monza', 'Novara', 'Pavia', 'Pordenone', 'Pro Patria', 'Real Vicenza', 'Renate', 'Südtirol', 'Torres', 'Venezia'],
  ['Ancona', 'Ascoli', 'Carrarese', 'Forlì', 'Grosseto', 'Gubbio', "L'Aquila", 'Lucchese', 'Pisa', 'Pistoiese',
    'Pontedera', 'Prato', 'Pro Piacenza', 'Reggiana', 'San Marino', 'Savona', 'SPAL', 'Santarcangelo', 'Teramo', 'Tuttocuoio'],
  ['Aversa Normanna', 'Barletta', 'Benevento', 'Casertana', 'Catanzaro', 'Cosenza', 'Foggia', 'Ischia Isolaverde', 'Juve Stabia',
    'Lecce', 'Lupa Roma', 'Martina', 'Matera', 'Melfi', 'Messina', 'Paganese', 'Reggina', 'Salernitana', 'Savoia', 'Vigor Lamezia'],
];

// 18 Seconda Divisione survivors and nine Serie D winners. Bassano, Foggia,
// Monza and SPAL already exist. The four vacant places go to qualifying,
// without repeating historical licence refusals or administrative reprieves.
// Keep this name sequence separate from the 2011-13 squad generator.
export const legaArrivals = [
  'Alessandria', 'Ancona', 'Casertana', 'Cosenza', 'Forlì', 'Giana Erminio', 'Ischia Isolaverde',
  'Lucchese', 'Lupa Roma', 'Mantova', 'Matera', 'Melfi', 'Messina', 'Pistoiese', 'Pordenone', 'Pro Piacenza',
  'Real Vicenza', 'Renate', 'Santarcangelo', 'Savoia', 'Teramo', 'Tuttocuoio', 'Vigor Lamezia',
];

// 2015/16 regional allocation. Licence decisions apply to the archive only.
// https://it.wikipedia.org/wiki/Lega_Pro_2015-2016
export const lega2015Groups = [
  ['AlbinoLeffe', 'Alessandria', 'Bassano', 'Cittadella', 'Cremonese', 'Cuneo', 'Feralpisalò', 'Giana Erminio',
    'Lumezzane', 'Mantova', 'Padova', 'Pavia', 'Pordenone', 'Pro Patria', 'Pro Piacenza', 'Reggiana', 'Renate', 'Südtirol'],
  ['Ancona', 'Arezzo', 'Carrarese', "L'Aquila", 'Lucchese', 'Lupa Roma', 'Maceratese', 'Pisa', 'Pistoiese',
    'Pontedera', 'Prato', 'Rimini', 'Santarcangelo', 'Savona', 'Siena', 'SPAL', 'Teramo', 'Tuttocuoio'],
  ['Akragas', 'Benevento', 'Casertana', 'Catania', 'Catanzaro', 'Cosenza', 'Fidelis Andria', 'Foggia', 'Ischia Isolaverde',
    'Juve Stabia', 'Lecce', 'Lupa Castelli Romani', 'Martina', 'Matera', 'Melfi', 'Messina', 'Monopoli', 'Paganese'],
];

// Cuneo, Padova and Siena already have identities in the pyramid. Andria
// BAT stays with its career history. Fidelis Andria is the new registration.
export const lega2015Arrivals = ['Akragas', 'Fidelis Andria', 'Lupa Castelli Romani', 'Maceratese', 'Monopoli', 'Rimini'];

// 2016/17 registrations. Racing Roma was Lupa Castelli Romani, not
// the other Roman club in group A. Use one career identity across years.
export const lega2016Groups = [
  ['Alessandria', 'Arezzo', 'Carrarese', 'Como', 'Cremonese', 'Giana Erminio', 'Livorno', 'Lucchese', 'Lupa Roma',
    'Olbia', 'Piacenza', 'Pistoiese', 'Pontedera', 'Prato', 'Pro Piacenza', 'Racing Roma', 'Renate', 'Siena', 'Tuttocuoio', 'Viterbese Castrense'],
  ['AlbinoLeffe', 'Ancona', 'Bassano', 'Fano', 'Feralpisalò', 'Forlì', 'Gubbio', 'Lumezzane', 'Maceratese', 'Mantova',
    'Modena', 'Padova', 'Parma', 'Pordenone', 'Reggiana', 'Sambenedettese', 'Santarcangelo', 'Südtirol', 'Teramo', 'Venezia'],
  ['Akragas', 'Casertana', 'Catania', 'Catanzaro', 'Cosenza', 'Fidelis Andria', 'Foggia', 'Fondi', 'Juve Stabia',
    'Lecce', 'Matera', 'Melfi', 'Messina', 'Monopoli', 'Paganese', 'Reggina', 'Siracusa', 'Taranto', 'Vibonese', 'Virtus Francavilla'],
];

export const lega2016Arrivals = ['Fano', 'Fondi', 'Olbia', 'Sambenedettese', 'Vibonese', 'Virtus Francavilla', 'Viterbese Castrense'];
export const lega2016Names = [...lega2016Arrivals, 'Racing Roma'];

// 2017/18 registration, before Modena's exclusion. Preserve the existing
// Bassano, Siena and Fondi identities when a career crosses that summer.
export const lega2017Groups = [
  ['Alessandria', 'Arezzo', 'Arzachena', 'Carrarese', 'Cuneo', 'Gavorrano', 'Giana Erminio', 'Livorno',
    'Lucchese', 'Monza', 'Olbia', 'Piacenza', 'Pisa', 'Pistoiese', 'Pontedera', 'Prato', 'Pro Piacenza', 'Siena', 'Viterbese Castrense'],
  ['AlbinoLeffe', 'Bassano', 'Fano', 'Feralpisalò', 'Fermana', 'Gubbio', 'Mestre', 'Modena', 'Padova', 'Pordenone',
    'Ravenna', 'Reggiana', 'Renate', 'Sambenedettese', 'Santarcangelo', 'Südtirol', 'Teramo', 'Triestina', 'Vicenza'],
  ['Akragas', 'Bisceglie', 'Casertana', 'Catania', 'Catanzaro', 'Cosenza', 'Fidelis Andria', 'Fondi', 'Juve Stabia',
    'Lecce', 'Matera', 'Monopoli', 'Paganese', 'Reggina', 'Rende', 'Sicula Leonzio', 'Siracusa', 'Trapani', 'Virtus Francavilla'],
];

export const lega2017Arrivals = ['Arzachena', 'Bisceglie', 'Fermana', 'Gavorrano', 'Mestre', 'Ravenna', 'Rende', 'Sicula Leonzio'];
export const lega2017Aliases: ReadonlyMap<string, string> = new Map([
  ['Bassano Virtus', 'Bassano'], ['Robur Siena', 'Siena'], ['Racing Fondi', 'Fondi'],
  ['Viterbese', 'Viterbese Castrense'], ['Racing Roma', 'Lupa Castelli Romani'],
]);
export const lega2017Names = [...lega2017Arrivals, ...lega2017Aliases.keys()];

// 101/L, 11 September 2018. The archive uses Vicenza for L.R. Vicenza
// (formerly Bassano). A career keeps both original registrations distinct.
export const juventusReserve = 'Juventus U23';
export const lega2018Groups = [
  ['Albissola', 'Alessandria', 'Arezzo', 'Arzachena', 'Carrarese', 'Cuneo', 'Gozzano', juventusReserve, 'Lucchese',
    'Novara', 'Olbia', 'Piacenza', 'Pisa', 'Pistoiese', 'Pontedera', 'Pro Patria', 'Pro Piacenza', 'Pro Vercelli', 'Siena', 'Virtus Entella'],
  ['AlbinoLeffe', 'Fano', 'Feralpisalò', 'Fermana', 'Giana Erminio', 'Gubbio', 'Imolese', 'Monza', 'Pordenone', 'Ravenna',
    'Renate', 'Rimini', 'Sambenedettese', 'Südtirol', 'Teramo', 'Ternana', 'Triestina', 'Vicenza', 'Virtus Verona', 'Vis Pesaro'],
  ['Bisceglie', 'Casertana', 'Catania', 'Catanzaro', 'Cavese', 'Juve Stabia', 'Matera', 'Monopoli', 'Paganese', 'Potenza',
    'Rende', 'Rieti', 'Sicula Leonzio', 'Siracusa', 'Trapani', 'Reggina', 'Vibonese', 'Virtus Francavilla', 'Viterbese Castrense'],
];
export const lega2018Arrivals = ['Albissola', 'Arezzo', 'Cavese', 'Gozzano', 'Imolese', 'Potenza', 'Rieti', 'Virtus Verona', 'Vis Pesaro'];
export const lega2018Names = [...lega2018Arrivals, juventusReserve, 'L.R. Vicenza', 'Virtusvecomp Verona'];
