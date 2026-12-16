// Eight licensed clubs and the dated 2027 circuit fixture book.
// https://www.oceaniafootball.com/match-schedule-announced-for-2027-ofc-pro-league/
// https://www.ofcproleague.com/media/ljdjrir2/ofc-pro-league-2027-fixtures.pdf
// The updated Christchurch pairings are also in the November venue announcement.
// https://www.oceaniafootball.com/christchurch-to-welcome-ofc-pro-league-in-2027/
export const OFC_2027_CLUBS = {
  AFC: 'Auckland FC',
  BFC: 'Bula FC',
  HEK: 'PNG Hekari FC',
  SOK: 'Solomon Kings FC',
  SIU: 'South Island United',
  SMB: 'South Melbourne FC',
  TAU: 'Tahiti United',
  VAU: 'Vanuatu United FC',
} as const;

type ClubCode = keyof typeof OFC_2027_CLUBS;

export const OFC_2027_CIRCUIT: readonly (readonly [month: number, day: number, clubA: ClubCode, clubB: ClubCode])[] = [
  [1, 22, 'VAU', 'SOK'], [1, 22, 'SMB', 'AFC'],
  [1, 24, 'TAU', 'SIU'], [1, 24, 'HEK', 'BFC'],
  [1, 25, 'AFC', 'VAU'], [1, 25, 'SMB', 'SOK'],
  [1, 27, 'BFC', 'TAU'], [1, 27, 'HEK', 'SIU'],
  [1, 28, 'SOK', 'AFC'], [1, 28, 'SMB', 'VAU'],
  [1, 30, 'BFC', 'SIU'], [1, 30, 'HEK', 'TAU'],

  [2, 13, 'AFC', 'TAU'], [2, 13, 'SOK', 'BFC'],
  [2, 14, 'SIU', 'VAU'], [2, 14, 'SMB', 'HEK'],
  [2, 16, 'AFC', 'SOK'], [2, 16, 'TAU', 'BFC'],
  [2, 17, 'VAU', 'HEK'], [2, 17, 'SMB', 'SIU'],
  [2, 20, 'SOK', 'SIU'], [2, 20, 'TAU', 'SMB'],
  [2, 21, 'HEK', 'AFC'], [2, 21, 'BFC', 'VAU'],

  [3, 6, 'TAU', 'VAU'], [3, 6, 'SOK', 'HEK'],
  [3, 7, 'SMB', 'BFC'], [3, 7, 'SIU', 'AFC'],
  [3, 9, 'HEK', 'VAU'], [3, 9, 'SOK', 'TAU'],
  [3, 10, 'AFC', 'SMB'], [3, 10, 'SIU', 'BFC'],
  [3, 12, 'TAU', 'HEK'], [3, 12, 'SOK', 'VAU'],
  [3, 13, 'BFC', 'AFC'], [3, 13, 'SIU', 'SMB'],

  [4, 6, 'VAU', 'BFC'], [4, 6, 'SIU', 'SOK'],
  [4, 7, 'SMB', 'TAU'], [4, 7, 'AFC', 'HEK'],
  [4, 10, 'TAU', 'SOK'], [4, 10, 'AFC', 'BFC'],
  [4, 11, 'VAU', 'SMB'], [4, 11, 'SIU', 'HEK'],

  [5, 1, 'SOK', 'SMB'], [5, 1, 'BFC', 'HEK'],
  [5, 2, 'SIU', 'TAU'], [5, 2, 'VAU', 'AFC'],
  [5, 4, 'HEK', 'SOK'], [5, 4, 'BFC', 'SMB'],
  [5, 5, 'AFC', 'SIU'], [5, 5, 'VAU', 'TAU'],
  [5, 7, 'HEK', 'SMB'], [5, 7, 'BFC', 'SOK'],
  [5, 8, 'TAU', 'AFC'], [5, 8, 'VAU', 'SIU'],
];
