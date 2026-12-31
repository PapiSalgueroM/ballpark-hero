// Founding a club needs these names before the league engine is loaded.
// Keep the lists independent of the simulator and preserve their order
// since it also controls the generated players for returning clubs.
// Lega Pro Prima Divisione, 2011/12. The other four places in group B
// belong to the clubs relegated in the save, not the historical losers.
// https://it.wikipedia.org/wiki/Lega_Pro_Prima_Divisione_2011-2012
export const prima2011 = [
  'Avellino', 'Benevento', 'Carpi', 'Como', 'Foggia', 'Foligno', 'Lumezzane', 'Monza', 'Pavia',
  'Pisa', 'Pro Vercelli', 'Reggiana', 'Sorrento', 'SPAL', 'Taranto', 'Ternana', 'Tritium', 'Viareggio',
  'Andria BAT', 'Barletta', 'Bassano', 'Carrarese', 'Cremonese', 'Feralpisalò', 'Latina',
  'Pergocrema', 'Prato', 'Siracusa', 'Spezia', 'Südtirol', 'Trapani', 'Virtus Lanciano',
];

export const entrants2012 = ['Treviso', 'San Marino', 'Cuneo', 'Perugia', 'Catanzaro', 'Paganese', 'Virtus Entella'];
export const entrants2013 = ['Savona', 'Venezia', 'Pro Patria', "L'Aquila", 'Pontedera', 'Salernitana'];
export const primaArrivals = [...entrants2012, ...entrants2013];
export const primaClubs = [...prima2011, ...primaArrivals];
