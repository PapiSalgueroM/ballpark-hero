import { isoDate, type CalDate } from '@/lib/calDate';

// CONMEBOL's August 25 calendar gives scheduled matchweeks and draw dates.
// https://www.afa.com.ar/arbitros/posts/la-agenda-de-la-afa
// https://spanish.xinhuanet.com/20260826/7218febd4ec747f8b5ace73e43a59782/c.html
const PUBLISHED_ON = '2026-08-25';
const ROUNDS = [
  { label: 'First qualifying round', dates: ['2027-02-03', '2027-02-10'] },
  { label: 'Second qualifying round', dates: ['2027-02-17', '2027-02-24'] },
  { label: 'Third qualifying round', dates: ['2027-03-03', '2027-03-10'] },
  { label: 'Group draw', dates: ['2027-03-17'] },
  { label: 'Group matchweeks', dates: ['2027-04-07', '2027-05-26'], range: true },
  { label: 'Round of 16 draw', dates: ['2027-06-02'] },
  { label: 'Round of 16', dates: ['2027-08-11', '2027-08-18'] },
  { label: 'Quarterfinals', dates: ['2027-09-08', '2027-09-15'] },
  { label: 'Semifinals', dates: ['2027-10-13', '2027-10-20'] },
  { label: 'Final', dates: ['2027-11-27'] },
] satisfies { label: string; dates: [string, string?]; range?: boolean }[];

// The separate preliminary draw was announced on December 9.
// https://ge.globo.com/google/amp/pr/futebol/libertadores/noticia/2026/12/09/sorteio-da-fase-previa-da-libertadores-2027-veja-data-e-horario.ghtml
// https://www.directvsports.com/futbol/conmebol-confirmo-dia-y-horario-para-el-sorteo-de-las-fases-preliminares-de-copa-libertadores-y-sudamericana-2027-20261209-0059.html
const DRAW_PUBLISHED_ON = '2026-12-09';
const PRELIMINARY_DRAW = '2026-12-17';

export function libertadores2027CalendarOn(day: CalDate) {
  const date = isoDate(day);
  if (date < PUBLISHED_ON) return undefined;
  return { rounds: ROUNDS, preliminaryDraw: date >= DRAW_PUBLISHED_ON ? PRELIMINARY_DRAW : undefined };
}
