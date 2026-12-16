import { isoDate, type CalDate } from '@/lib/calDate';

// Concacaf named 26 clubs on December 7. MLS corroborates the field and round windows.
// https://www.concacaf.com/competitions/champions-cup/news/2027-concacaf-champions-cup-qualified-clubs
// https://www.mlssoccer.com/news/concacaf-champions-cup-2027-tracker-qualified-teams
export const CONCACAF_2027_PREVIEW = {
  publishedOn: '2026-12-07',
  entrants: 27,
  draw: '2026-12-21',
  field: [
    ['Canadian Championship', ['Forge FC']],
    ['Canadian Premier League', ['Cavalry FC', 'Atlético Ottawa']],
    ['Concacaf Caribbean Cup', ['Mount Pleasant FA', 'Portmore United FC', 'Violette AC']],
    ['Concacaf Central American Cup', ['LD Alajuelense', 'CS Cartaginés', 'Club Olimpia Deportivo', 'FC Motagua', 'CD Marathón', 'Deportivo Saprissa']],
    ['Leagues Cup', ['Deportivo Toluca FC', 'CF Monterrey', 'Club León']],
    ['Liga MX', ['Cruz Azul', 'Tigres UANL', 'Pumas UNAM', 'Club América', 'CD Guadalajara', 'CF Pachuca']],
    ['MLS', ['Nashville SC', 'Vancouver Whitecaps FC', 'Inter Miami CF', 'New England Revolution']],
    ['U.S. Open Cup', ['St. Louis CITY SC']],
  ],
  byes: ['Cruz Azul', 'Deportivo Toluca FC', 'LD Alajuelense', 'Mount Pleasant FA'],
  // The four Round One windows are listed without assigning any legs to them.
  // https://www.concacaf.com/competitions/champions-cup/news/key-dates-and-draw-procedures-for-2027-concacaf-champions-cup-confirmed
  // https://images.concacaf.com/image/private/fl_attachment/prd/olne9zhjy9zpo1viklif.pdf#page=7
  rounds: [
    ['Round One', [['2027-02-02', '2027-02-04'], ['2027-02-09', '2027-02-11'], ['2027-02-16', '2027-02-18'], ['2027-02-23', '2027-02-25']]],
    ['Round of 16', [['2027-03-09', '2027-03-11'], ['2027-03-16', '2027-03-18']]],
    ['Quarterfinals', [['2027-04-06', '2027-04-08'], ['2027-04-13', '2027-04-15']]],
    ['Semifinals', [['2027-04-27', '2027-04-29'], ['2027-05-04', '2027-05-06']]],
    ['Final', [['2027-06-05', '2027-06-05']]],
  ],
} as const;

export function concacaf2027PreviewOn(day: CalDate) {
  return isoDate(day) >= CONCACAF_2027_PREVIEW.publishedOn ? CONCACAF_2027_PREVIEW : undefined;
}
