// DFB match records checked against the RSSSF results and the previous
// Bundesliga and DFB-Pokal. See docs/GERMAN-SUPERCUP.md. The real entrants
// are used only on first arrival, never to replace a played season's clubs.
export interface GermanOpeningEdition {
  date: string;
  champion: string;
  cup: string;
  runnerUp: string;
  ground: string;
  /** A past result shown only on appointment, never on rollover. */
  beforeAppointment?: string;
  venue: 'n' | 'c' | 'w';
}

const editions: Readonly<Record<number, GermanOpeningEdition>> = {
  2010: { date: '2010-08-07', champion: 'Bayern Munich', cup: 'Bayern Munich', runnerUp: 'Schalke 04', venue: 'n', ground: 'Impuls Arena',
    beforeAppointment: 'Bayern Munich beat Schalke 04 2-0.' },
  2011: { date: '2011-07-23', champion: 'Borussia Dortmund', cup: 'Schalke 04', runnerUp: 'Bayer Leverkusen', venue: 'w', ground: 'Veltins-Arena' },
  2012: { date: '2012-08-12', champion: 'Borussia Dortmund', cup: 'Borussia Dortmund', runnerUp: 'Bayern Munich', venue: 'w', ground: 'Allianz Arena' },
  2013: { date: '2013-07-27', champion: 'Bayern Munich', cup: 'Bayern Munich', runnerUp: 'Borussia Dortmund', venue: 'w', ground: 'Signal Iduna Park' },
  2014: { date: '2014-08-13', champion: 'Bayern Munich', cup: 'Bayern Munich', runnerUp: 'Borussia Dortmund', venue: 'w', ground: 'Signal Iduna Park' },
  2015: { date: '2015-08-01', champion: 'Bayern Munich', cup: 'Wolfsburg', runnerUp: 'Wolfsburg', venue: 'w', ground: 'Volkswagen Arena',
    beforeAppointment: 'Wolfsburg drew 1-1 with Bayern Munich and won 5-4 on penalties.' },
  2016: { date: '2016-08-14', champion: 'Bayern Munich', cup: 'Bayern Munich', runnerUp: 'Borussia Dortmund', venue: 'w', ground: 'Signal Iduna Park' },
  2017: { date: '2017-08-05', champion: 'Bayern Munich', cup: 'Borussia Dortmund', runnerUp: 'RB Leipzig', venue: 'w', ground: 'Signal Iduna Park' },
  2018: { date: '2018-08-12', champion: 'Bayern Munich', cup: 'Eintracht Frankfurt', runnerUp: 'Schalke 04', venue: 'w', ground: 'Commerzbank-Arena' },
  2019: { date: '2019-08-03', champion: 'Bayern Munich', cup: 'Bayern Munich', runnerUp: 'Borussia Dortmund', venue: 'w', ground: 'Signal Iduna Park' },
  2020: { date: '2020-09-30', champion: 'Bayern Munich', cup: 'Bayern Munich', runnerUp: 'Borussia Dortmund', venue: 'c', ground: 'Allianz Arena' },
  2021: { date: '2021-08-17', champion: 'Bayern Munich', cup: 'Borussia Dortmund', runnerUp: 'RB Leipzig', venue: 'w', ground: 'Signal Iduna Park' },
  2022: { date: '2022-07-30', champion: 'Bayern Munich', cup: 'RB Leipzig', runnerUp: 'Borussia Dortmund', venue: 'w', ground: 'Red Bull Arena' },
  2023: { date: '2023-08-12', champion: 'Bayern Munich', cup: 'RB Leipzig', runnerUp: 'Borussia Dortmund', venue: 'c', ground: 'Allianz Arena' },
  2024: { date: '2024-08-17', champion: 'Bayer Leverkusen', cup: 'Bayer Leverkusen', runnerUp: 'Stuttgart', venue: 'c', ground: 'BayArena' },
  2025: { date: '2025-08-16', champion: 'Bayern Munich', cup: 'Stuttgart', runnerUp: 'Bayer Leverkusen', venue: 'w', ground: 'MHPArena' },
  2026: { date: '2026-08-22', champion: 'Bayern Munich', cup: 'Bayern Munich', runnerUp: 'Borussia Dortmund', venue: 'w', ground: 'Signal Iduna Park' },
};

export function germanOpeningEdition(year: number) {
  return Number.isInteger(year) ? editions[year] ?? null : null;
}

export function historicalGermanDate(year: number) {
  const edition = germanOpeningEdition(year);
  if (!edition) return null;
  const [, month, day] = edition.date.split('-').map(Number);
  return `${day} ${['July', 'August', 'September'][month - 7]} ${year}`;
}
