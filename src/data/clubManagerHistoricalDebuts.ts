export const HISTORICAL_DEBUT_EDITION = 'historical-debuts-v1';

// Senior debut club, date and birth date. Ratings are game estimates.
export const CLUB_MANAGER_HISTORICAL_DEBUTS = [
  // asmonaco.com/fr/joueurs/kylian-mbappe and UEFA's February 2016 player profile.
  { id: 'mbappe', name: 'Kylian Mbappé', club: 'Monaco', nation: 'France',
    debutDate: 20151202, birthDate: 19981220, role: 'ST', rating: 65 },
  // fcbarcelona.com/en/football/first-team/news/3246834/ and Cadena SER, 20 November 2025.
  { id: 'yamal', name: 'Lamine Yamal', club: 'Barcelona', nation: 'Spain',
    debutDate: 20230429, birthDate: 20070713, role: 'RW', rating: 64 },
] as const;

export interface HistoricalDebutIntake {
  edition: typeof HISTORICAL_DEBUT_EDITION;
  admitted: Array<typeof CLUB_MANAGER_HISTORICAL_DEBUTS[number]['id']>;
}
