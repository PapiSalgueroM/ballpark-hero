import type { OpeningPlayer } from '@/lib/soccerClubSquadTypes';

// Chelsea's September 3, 2026 depth chart. See docs/audits/CHELSEA-SOCCER-CAREER-OPENING-2026-12-09.md.
// Row order identifies the pinned source record. Ratings use existing game estimates where available.
export const CHELSEA_OPENING_2026: readonly OpeningPlayer[] = [
  { name: 'Emiliano Martínez', pos: 'GK', birthDate: '1992-09-02', rating: 79 },
  { name: 'Teddy Sharman-Lowe', pos: 'GK', birthDate: '2003-03-30', rating: 64 },
  { name: 'Gabriel Slonina', pos: 'GK', birthDate: '2004-05-15' },
  { name: 'Mike Penders', pos: 'GK', birthDate: '2005-07-31', rating: 82 },

  { name: 'Marco Palestra', pos: 'RB', birthDate: '2005-03-03', rating: 83 },
  { name: 'Reece James', pos: 'RB', birthDate: '1999-12-08', rating: 87 },
  { name: 'Malo Gusto', pos: 'RB', birthDate: '2003-05-19', rating: 84 },
  { name: 'Josh Acheampong', pos: 'RB', birthDate: '2006-05-05', rating: 82 },
  { name: 'Wesley Fofana', pos: 'CB', birthDate: '2000-12-17', rating: 83 },
  { name: 'Maxence Lacroix', pos: 'CB', birthDate: '2000-04-06', rating: 85 },
  { name: 'Levi Colwill', pos: 'CB', birthDate: '2003-02-26', rating: 86 },
  { name: 'Aarón Anselmino', pos: 'CB', birthDate: '2005-04-29', rating: 78 },
  { name: 'Tayo Subuloye', pos: 'CB', birthDate: '2007-12-18' },
  { name: 'Jorrel Hato', pos: 'LB', birthDate: '2006-03-07', rating: 84 },
  { name: 'Pep Chavarría', pos: 'LB', birthDate: '1998-04-10', rating: 77 },
  { name: 'Denner', pos: 'LB', birthDate: '2008-02-25' },

  { name: 'Moisés Caicedo', pos: 'CDM', birthDate: '2001-11-02', rating: 90 },
  { name: 'Roméo Lavia', pos: 'CDM', birthDate: '2004-01-06', rating: 82 },
  { name: 'Valentín Barco', pos: 'CM', birthDate: '2004-07-23', rating: 84 },
  { name: 'Jordan Henderson', pos: 'CM', birthDate: '1990-06-17', rating: 65 },
  { name: 'Mahdi Nicoll-Jazuli', pos: 'CM', birthDate: '2010-01-06' },
  { name: 'Reggie Watson', pos: 'CM', birthDate: '2010-01-26' },
  { name: 'Cole Palmer', pos: 'CAM', birthDate: '2002-05-06', rating: 91 },
  { name: 'Morgan Rogers', pos: 'CAM', birthDate: '2002-07-26', rating: 89 },

  { name: 'Pedro Neto', pos: 'RW', birthDate: '2000-03-09', rating: 87 },
  { name: 'Estêvão', pos: 'RW', birthDate: '2007-04-24', rating: 89 },
  { name: 'Geovany Quenda', pos: 'RW', birthDate: '2007-04-30', rating: 85 },
  { name: 'Jamie Gittens', pos: 'LW', birthDate: '2004-08-08', rating: 84 },
  { name: 'João Pedro', pos: 'ST', birthDate: '2001-09-26', rating: 89 },
  { name: 'Emmanuel Emegha', pos: 'ST', birthDate: '2003-02-03', rating: 83 },
  { name: 'Danny Welbeck', pos: 'ST', birthDate: '1990-11-26', rating: 72 },
];
