import type { Position } from '@/types/game';

interface OpeningReserve2026 {
  readonly name: string;
  readonly club: string;
  readonly birthDate: string;
  readonly position: Position;
  readonly registration: 'u21' | 'senior';
}

// Selected players registered on the 3 September 2026 opening lists.
// Evidence and dated loan notes are in docs/audits/PREMIER-LEAGUE-OPENING-RESERVES-2026-12-09.md.
export const OPENING_RESERVES_2026 = [
  { name: 'Tom King', club: 'Everton', birthDate: '1995-03-09', position: 'GK', registration: 'senior' },
  { name: 'Braiden Graham', club: 'Everton', birthDate: '2007-11-07', position: 'ST', registration: 'u21' },
  { name: 'Martin Sherif', club: 'Everton', birthDate: '2006-06-10', position: 'ST', registration: 'u21' },
  { name: 'George Pickford', club: 'Everton', birthDate: '2007-02-06', position: 'GK', registration: 'u21' },
  { name: 'Douglass Lukjanciks', club: 'Everton', birthDate: '2007-10-09', position: 'GK', registration: 'u21' },
  { name: 'William Tamen', club: 'Everton', birthDate: '2006-05-12', position: 'CB', registration: 'u21' },

  { name: 'Alex Cairns', club: 'Leeds United', birthDate: '1993-01-04', position: 'GK', registration: 'senior' },
  { name: 'Rhys Chadwick', club: 'Leeds United', birthDate: '2007-02-19', position: 'CAM', registration: 'u21' },
  { name: 'Alfie Cresswell', club: 'Leeds United', birthDate: '2007-07-15', position: 'CM', registration: 'u21' },
  { name: 'Jayden Lienou', club: 'Leeds United', birthDate: '2008-04-08', position: 'LB', registration: 'u21' },
  { name: 'Rory Mahady', club: 'Leeds United', birthDate: '2006-08-16', position: 'GK', registration: 'u21' },

  { name: 'Lucas Herrington', club: 'Hull City', birthDate: '2007-09-05', position: 'CB', registration: 'u21' },
  { name: 'Dillon Phillips', club: 'Hull City', birthDate: '1995-06-11', position: 'GK', registration: 'senior' },
  { name: 'Matt Crooks', club: 'Hull City', birthDate: '1994-01-20', position: 'CM', registration: 'senior' },

  { name: 'Jules Ahoka', club: 'Sunderland', birthDate: '2006-05-08', position: 'CM', registration: 'u21' },
  { name: 'Finn Geragusian', club: 'Sunderland', birthDate: '2007-10-28', position: 'ST', registration: 'u21' },
  { name: 'Timur Tutierov', club: 'Sunderland', birthDate: '2005-06-11', position: 'LW', registration: 'u21' },
  { name: 'Archie Lightfoot', club: 'Sunderland', birthDate: '2008-06-24', position: 'LB', registration: 'u21' },
  { name: 'Simon Moore', club: 'Sunderland', birthDate: '1990-05-19', position: 'GK', registration: 'senior' },

  { name: 'Tom Heaton', club: 'Manchester United', birthDate: '1986-04-15', position: 'GK', registration: 'senior' },
  { name: 'William Murdock', club: 'Manchester United', birthDate: '2007-05-26', position: 'GK', registration: 'u21' },

  { name: 'Brandon Austin', club: 'Tottenham', birthDate: '1999-01-08', position: 'GK', registration: 'senior' },

  { name: 'Teddy Sharman-Lowe', club: 'Chelsea', birthDate: '2003-03-30', position: 'GK', registration: 'senior' },

  { name: 'Marcus Bettinelli', club: 'Manchester City', birthDate: '1992-05-24', position: 'GK', registration: 'senior' },
  { name: 'Kaden Braithwaite', club: 'Manchester City', birthDate: '2008-02-08', position: 'CB', registration: 'u21' },
  { name: 'Ryan McAidoo', club: 'Manchester City', birthDate: '2008-06-24', position: 'RW', registration: 'u21' },
] as const satisfies readonly OpeningReserve2026[];
