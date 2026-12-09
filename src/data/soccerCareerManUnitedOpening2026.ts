import type { Position } from '@/types/game';

interface OpeningPlayer {
  readonly name: string;
  readonly pos: Position;
  readonly birthDate: string;
  readonly rating?: number;
}

// United's available September 3, 2026 depth chart. See docs/audits/MAN-UNITED-SOCCER-CAREER-OPENING-2026-12-09.md.
// Ratings are existing game estimates from Club Manager's 2026 squad and reserve model.
export const MAN_UNITED_OPENING_2026: readonly OpeningPlayer[] = [
  { name: 'Senne Lammens', pos: 'GK', birthDate: '2002-07-07', rating: 83 },
  { name: 'Karl Darlow', pos: 'GK', birthDate: '1990-10-08' },
  { name: 'Tom Heaton', pos: 'GK', birthDate: '1986-04-15', rating: 64 },
  { name: 'Dermot Mee', pos: 'GK', birthDate: '2002-11-20' },
  { name: 'William Murdock', pos: 'GK', birthDate: '2007-05-26', rating: 59 },

  { name: 'Diogo Dalot', pos: 'RB', birthDate: '1999-03-18', rating: 83 },
  { name: 'Noussair Mazraoui', pos: 'RB', birthDate: '1997-11-14', rating: 81 },
  { name: 'Matthijs de Ligt', pos: 'CB', birthDate: '1999-08-12', rating: 85 },
  { name: 'Harry Maguire', pos: 'CB', birthDate: '1993-03-05', rating: 77 },
  { name: 'Lisandro Martínez', pos: 'CB', birthDate: '1998-01-18', rating: 85 },
  { name: 'Ayden Heaven', pos: 'CB', birthDate: '2006-09-22', rating: 81 },
  { name: 'Leny Yoro', pos: 'CB', birthDate: '2005-11-13', rating: 86 },
  { name: 'Luke Shaw', pos: 'LB', birthDate: '1995-07-12', rating: 77 },
  { name: 'Patrick Dorgu', pos: 'LB', birthDate: '2004-10-26', rating: 84 },
  { name: 'Harry Amass', pos: 'LB', birthDate: '2007-03-16', rating: 73 },
  { name: 'Diego León', pos: 'LB', birthDate: '2007-04-03', rating: 72 },

  { name: 'Carlos Baleba', pos: 'CDM', birthDate: '2004-01-03', rating: 87 },
  { name: 'Manuel Ugarte', pos: 'CDM', birthDate: '2001-04-11', rating: 82 },
  { name: 'Andrey Santos', pos: 'CM', birthDate: '2004-05-03', rating: 86 },
  { name: 'Kobbie Mainoo', pos: 'CM', birthDate: '2005-04-19', rating: 86 },
  { name: 'Youri Tielemans', pos: 'CM', birthDate: '1997-05-07', rating: 84 },
  { name: 'Bruno Fernandes', pos: 'CAM', birthDate: '1994-09-08', rating: 85 },
  { name: 'Mason Mount', pos: 'CAM', birthDate: '1999-01-10', rating: 83 },

  { name: 'Amad Diallo', pos: 'RW', birthDate: '2002-07-11', rating: 86 },
  { name: 'Bryan Mbeumo', pos: 'RW', birthDate: '1999-08-07', rating: 89 },
  { name: 'Shea Lacey', pos: 'RW', birthDate: '2007-04-14' },
  { name: 'Marcus Rashford', pos: 'LW', birthDate: '1997-10-31', rating: 85 },
  { name: 'Matheus Cunha', pos: 'ST', birthDate: '1999-05-27', rating: 88 },
  { name: 'Benjamin Sesko', pos: 'ST', birthDate: '2003-05-31', rating: 88 },
  { name: 'Joshua Zirkzee', pos: 'ST', birthDate: '2001-05-22', rating: 82 },
];
