// The expanded 2026/27 draw codes come from the AFC's dated league-phase fixture book.
// https://assets.the-afc.com/2026-27_ACL_Elite/Downloads/Match_Schedule/261111-ACL-Elite-LS---Match-Schedule-%28updated%29.pdf
export const AFC_2027_CLUBS = {
  A1: 'Al Ain', A2: 'Shabab Al Ahli', A3: 'Al Gharafa', A4: 'Pakhtakor',
  B1: 'Esteghlal', B2: 'Al Nassr', B3: 'Tractor', B4: 'Al Qadsiah',
  C1: 'Al Sadd', C2: 'Neftchi Fergana', C3: 'Al Wasl', C4: 'Al Shamal',
  D1: 'Al Ahli', D2: 'Air Force SC', D3: 'Al Hilal', D4: 'Al Ittihad',
  E1: 'Buriram United', E2: 'Daejeon Hana Citizen', E3: 'Port FC', E4: 'Công An Hà Nội',
  F1: 'Kashima Antlers', F2: 'Vissel Kobe', F3: 'Beijing Guoan', F4: 'Kyoto Sanga',
  G1: 'Jeonbuk Motors', G2: 'Newcastle Jets', G3: 'Pohang Steelers', G4: 'Ratchaburi',
  H1: 'Shanghai Port', H2: "Johor Darul Ta'zim", H3: 'Kashiwa Reysol', H4: 'Gamba Osaka',
} as const;

type ClubCode = keyof typeof AFC_2027_CLUBS;
export type Afc2027Club = (typeof AFC_2027_CLUBS)[ClubCode];
export type Afc2027Region = 'West' | 'East';

export interface Afc2027Fixture {
  region: Afc2027Region;
  round: number;
  date: string;
  home: Afc2027Club;
  away: Afc2027Club;
}

export interface Afc2027Window {
  start: string;
  end: string;
}

// DangJournal corroborates the past fixtures and the AFC's PDF corroborates
// the remaining league fixtures, including the December 27 rescheduling.
// https://www.dangjournal.com/afc-champions-league-elite-2026-27-results-fixtures-schedule/
const rows: readonly (readonly [Afc2027Region, number, string, ClubCode, ClubCode])[] = [
  ['West', 1, '2026-09-14', 'C2', 'D2'],
  ['West', 1, '2026-09-14', 'A2', 'B3'],
  ['West', 1, '2026-09-14', 'C4', 'D4'],
  ['West', 1, '2026-09-14', 'D1', 'A4'],
  ['West', 1, '2026-09-14', 'B1', 'C1'],
  ['West', 1, '2026-09-14', 'B4', 'C3'],
  ['West', 1, '2026-09-15', 'A1', 'B2'],
  ['West', 1, '2026-09-15', 'D3', 'A3'],

  ['West', 2, '2026-10-12', 'A4', 'B4'],
  ['West', 2, '2026-10-12', 'B3', 'C4'],
  ['West', 2, '2026-10-12', 'C3', 'D1'],
  ['West', 2, '2026-10-12', 'D2', 'A1'],
  ['West', 2, '2026-10-12', 'A3', 'B1'],
  ['West', 2, '2026-10-12', 'B2', 'C2'],
  ['West', 2, '2026-10-13', 'C1', 'D3'],
  ['West', 2, '2026-10-13', 'D4', 'A2'],

  ['West', 3, '2026-10-26', 'C2', 'D4'],
  ['West', 3, '2026-10-26', 'D1', 'A3'],
  ['West', 3, '2026-10-26', 'A1', 'B3'],
  ['West', 3, '2026-10-26', 'D2', 'A4'],
  ['West', 3, '2026-10-26', 'B4', 'C1'],
  ['West', 3, '2026-10-27', 'A2', 'B1'],
  ['West', 3, '2026-10-27', 'C4', 'D3'],
  ['West', 3, '2026-12-27', 'B2', 'C3'],

  ['West', 4, '2026-11-02', 'A4', 'B2'],
  ['West', 4, '2026-11-02', 'B3', 'C2'],
  ['West', 4, '2026-11-02', 'C3', 'D2'],
  ['West', 4, '2026-11-02', 'C1', 'D1'],
  ['West', 4, '2026-11-02', 'D4', 'A1'],
  ['West', 4, '2026-11-02', 'A3', 'B4'],
  ['West', 4, '2026-11-03', 'B1', 'C4'],
  ['West', 4, '2026-11-03', 'D3', 'A2'],

  ['West', 5, '2026-11-23', 'C2', 'D3'],
  ['West', 5, '2026-11-23', 'A1', 'B1'],
  ['West', 5, '2026-11-23', 'B3', 'C3'],
  ['West', 5, '2026-11-23', 'C4', 'D1'],
  ['West', 5, '2026-11-23', 'D4', 'A4'],
  ['West', 5, '2026-11-23', 'D2', 'A3'],
  ['West', 5, '2026-11-24', 'A2', 'B4'],
  ['West', 5, '2026-11-24', 'B2', 'C1'],

  ['West', 6, '2026-12-07', 'A4', 'B3'],
  ['West', 6, '2026-12-07', 'C3', 'D4'],
  ['West', 6, '2026-12-07', 'B4', 'C4'],
  ['West', 6, '2026-12-07', 'B1', 'C2'],
  ['West', 6, '2026-12-07', 'D3', 'A1'],
  ['West', 6, '2026-12-07', 'C1', 'D2'],
  ['West', 6, '2026-12-08', 'A3', 'B2'],
  ['West', 6, '2026-12-08', 'D1', 'A2'],

  ['West', 7, '2027-02-08', 'A4', 'B1'],
  ['West', 7, '2027-02-08', 'B3', 'C1'],
  ['West', 7, '2027-02-08', 'A1', 'B4'],
  ['West', 7, '2027-02-08', 'D2', 'A2'],
  ['West', 7, '2027-02-08', 'B2', 'C4'],
  ['West', 7, '2027-02-08', 'D4', 'A3'],
  ['West', 7, '2027-02-09', 'C2', 'D1'],
  ['West', 7, '2027-02-09', 'C3', 'D3'],

  ['West', 8, '2027-02-15', 'D1', 'A1'],
  ['West', 8, '2027-02-15', 'C1', 'D4'],
  ['West', 8, '2027-02-15', 'B1', 'C3'],
  ['West', 8, '2027-02-15', 'A2', 'B2'],
  ['West', 8, '2027-02-15', 'A3', 'B3'],
  ['West', 8, '2027-02-15', 'D3', 'A4'],
  ['West', 8, '2027-02-15', 'C4', 'D2'],
  ['West', 8, '2027-02-15', 'B4', 'C2'],

  ['East', 1, '2026-09-15', 'F1', 'G2'],
  ['East', 1, '2026-09-15', 'E2', 'F4'],
  ['East', 1, '2026-09-15', 'H4', 'E4'],
  ['East', 1, '2026-09-15', 'G4', 'H1'],
  ['East', 1, '2026-09-15', 'H2', 'E1'],
  ['East', 1, '2026-09-15', 'F3', 'G3'],
  ['East', 1, '2026-09-16', 'G1', 'H3'],
  ['East', 1, '2026-09-16', 'E3', 'F2'],

  ['East', 2, '2026-10-13', 'G2', 'H4'],
  ['East', 2, '2026-10-13', 'F4', 'G4'],
  ['East', 2, '2026-10-13', 'G3', 'H2'],
  ['East', 2, '2026-10-13', 'H1', 'E2'],
  ['East', 2, '2026-10-13', 'E1', 'F3'],
  ['East', 2, '2026-10-13', 'E4', 'F1'],
  ['East', 2, '2026-10-14', 'F2', 'G1'],
  ['East', 2, '2026-10-14', 'H3', 'E3'],

  ['East', 3, '2026-10-27', 'H1', 'E4'],
  ['East', 3, '2026-10-27', 'H2', 'E3'],
  ['East', 3, '2026-10-27', 'E2', 'F2'],
  ['East', 3, '2026-10-27', 'F4', 'G2'],
  ['East', 3, '2026-10-27', 'F3', 'G1'],
  ['East', 3, '2026-10-27', 'G4', 'H3'],
  ['East', 3, '2026-10-28', 'F1', 'G3'],
  ['East', 3, '2026-10-28', 'H4', 'E1'],

  ['East', 4, '2026-11-03', 'G2', 'H1'],
  ['East', 4, '2026-11-03', 'G1', 'H2'],
  ['East', 4, '2026-11-03', 'F2', 'G4'],
  ['East', 4, '2026-11-03', 'H3', 'E2'],
  ['East', 4, '2026-11-03', 'E3', 'F3'],
  ['East', 4, '2026-11-03', 'E4', 'F4'],
  ['East', 4, '2026-11-04', 'G3', 'H4'],
  ['East', 4, '2026-11-04', 'E1', 'F1'],

  ['East', 5, '2026-11-24', 'G2', 'H3'],
  ['East', 5, '2026-11-24', 'E2', 'F3'],
  ['East', 5, '2026-11-24', 'F4', 'G3'],
  ['East', 5, '2026-11-24', 'H1', 'E1'],
  ['East', 5, '2026-11-24', 'G4', 'H2'],
  ['East', 5, '2026-11-24', 'E4', 'F2'],
  ['East', 5, '2026-11-25', 'F1', 'G1'],
  ['East', 5, '2026-11-25', 'H4', 'E3'],

  ['East', 6, '2026-12-01', 'F2', 'G2'],
  ['East', 6, '2026-12-01', 'H3', 'E4'],
  ['East', 6, '2026-12-01', 'G3', 'H1'],
  ['East', 6, '2026-12-01', 'H2', 'E2'],
  ['East', 6, '2026-12-01', 'F3', 'G4'],
  ['East', 6, '2026-12-01', 'E1', 'F4'],
  ['East', 6, '2026-12-02', 'G1', 'H4'],
  ['East', 6, '2026-12-02', 'E3', 'F1'],

  ['East', 7, '2027-02-09', 'G2', 'H2'],
  ['East', 7, '2027-02-09', 'H1', 'E3'],
  ['East', 7, '2027-02-09', 'E2', 'F1'],
  ['East', 7, '2027-02-09', 'F4', 'G1'],
  ['East', 7, '2027-02-09', 'G4', 'H4'],
  ['East', 7, '2027-02-09', 'E4', 'F3'],
  ['East', 7, '2027-02-10', 'F2', 'G3'],
  ['East', 7, '2027-02-10', 'H3', 'E1'],

  ['East', 8, '2027-02-16', 'F1', 'G4'],
  ['East', 8, '2027-02-16', 'G1', 'H1'],
  ['East', 8, '2027-02-16', 'E1', 'F2'],
  ['East', 8, '2027-02-16', 'H2', 'E4'],
  ['East', 8, '2027-02-16', 'E3', 'F4'],
  ['East', 8, '2027-02-16', 'F3', 'G2'],
  ['East', 8, '2027-02-16', 'H4', 'E2'],
  ['East', 8, '2027-02-16', 'G3', 'H3'],
];

export const AFC_2027_FIXTURES: Afc2027Fixture[] = rows.map(([region, round, date, home, away]) => ({
  region, round, date, home: AFC_2027_CLUBS[home], away: AFC_2027_CLUBS[away],
}));

// Published March regions and scheduled Finals window from the December AFC calendar.
// https://www.the-afc.com/en/more/football_calendar.html
export const AFC_2027_ROUND_OF_16_WINDOWS = {
  West: [{ start: '2027-03-01', end: '2027-03-02' }, { start: '2027-03-15', end: '2027-03-16' }],
  East: [{ start: '2027-03-09', end: '2027-03-10' }, { start: '2027-03-16', end: '2027-03-17' }],
} as const;

export const AFC_2027_FINALS_WINDOW = { start: '2027-04-23', end: '2027-05-01' } as const;
export const AFC_2027_FINAL_DRAW = '2027-03-23';
