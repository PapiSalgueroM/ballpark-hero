import type { CMPlayer } from '@/lib/clubManager';

/**
 * The first recorded senior season and club in the Career Ladder archive.
 * Select only youth graduates at a represented club, with at least one senior
 * appearance in that season. Never use later clubs or senior statistics as the
 * simulated career. Ages are at the player's introduction. Ratings, values,
 * contracts and potential are game estimates. See historicalIntakes.test.tsx.
 */
type Intake = readonly [season: number, club: string, name: string, age: number,
  position: CMPlayer['position'], nation: string, rating: number, ceiling: number];

// Keep the original calendar for saves that already opted into it.
const firstEdition: readonly Intake[] = [
  [2006, 'Schalke 04', 'Manuel Neuer', 20, 'GK', 'Germany', 71, 93],
  [2007, 'Lille', 'Eden Hazard', 16, 'LW', 'Belgium', 65, 92],
  [2008, 'Barcelona', 'Sergio Busquets', 20, 'CDM', 'Spain', 73, 91],
  [2008, 'Sunderland', 'Jordan Henderson', 18, 'CM', 'England', 63, 85],
  [2009, 'Atlético Madrid', 'David de Gea', 18, 'GK', 'Spain', 68, 91],
  [2009, 'Borussia Dortmund', 'Mario Götze', 17, 'CAM', 'Germany', 68, 89],
  [2010, 'Hamburg', 'Heung-min Son', 18, 'LW', 'Korea, South', 66, 91],
  [2010, 'Real Madrid', 'Álvaro Morata', 18, 'ST', 'Spain', 66, 86],
  [2011, 'Liverpool', 'Raheem Sterling', 17, 'LW', 'England', 66, 89],
  [2014, 'Cagliari', 'Nicolò Barella', 18, 'CM', 'Italy', 64, 89],
  [2015, 'Monaco', 'Kylian Mbappé', 16, 'ST', 'France', 69, 95],
  [2015, 'AC Milan', 'Gianluigi Donnarumma', 16, 'GK', 'Italy', 72, 91],
  [2015, 'Borussia Dortmund', 'Christian Pulisic', 17, 'RW', 'United States', 66, 86],
  [2015, 'Manchester United', 'Marcus Rashford', 18, 'ST', 'England', 68, 88],
  [2015, 'Rennes', 'Ousmane Dembélé', 18, 'RW', 'France', 68, 91],
  [2015, 'Real Sociedad', 'Mikel Oyarzabal', 18, 'LW', 'Spain', 66, 86],
  [2015, 'Villarreal', 'Rodri', 19, 'CDM', 'Spain', 68, 92],
  [2016, 'West Ham', 'Declan Rice', 18, 'CDM', 'England', 66, 89],
  [2016, 'Fiorentina', 'Federico Chiesa', 18, 'RW', 'Italy', 67, 87],
  [2016, 'Liverpool', 'Trent Alexander-Arnold', 18, 'RB', 'England', 67, 89],
  [2017, 'Real Madrid', 'Achraf Hakimi', 18, 'RB', 'Morocco', 68, 89],
  [2017, 'Manchester City', 'Phil Foden', 17, 'CAM', 'England', 68, 90],
  [2018, 'Arsenal', 'Bukayo Saka', 17, 'RW', 'England', 67, 91],
  [2018, 'PSG', 'Moussa Diaby', 19, 'RW', 'France', 68, 86],
  [2019, 'Bayer Leverkusen', 'Florian Wirtz', 17, 'CAM', 'Germany', 69, 93],
  [2019, 'Bayern Munich', 'Jamal Musiala', 17, 'CAM', 'Germany', 69, 93],
  [2020, 'Manchester City', 'Cole Palmer', 18, 'CAM', 'England', 65, 90],
  [2021, 'Lyon', 'Bradley Barcola', 19, 'LW', 'France', 67, 87],
  [2022, 'Barcelona', 'Lamine Yamal', 15, 'RW', 'Spain', 67, 95],
  [2022, 'PSG', 'Warren Zaïre-Emery', 16, 'CM', 'France', 68, 89],
  [2023, 'Barcelona', 'Pau Cubarsí', 16, 'CB', 'Spain', 68, 90],
];

// First league appearance for the listed club. The archive does not
// include every loan, lower division or reserve-team appearance.
const additions: readonly Intake[] = [
  [2009, 'Real Sociedad', 'Antoine Griezmann', 18, 'LW', 'France', 67, 92],
  [2010, 'Valencia', 'Isco', 18, 'CAM', 'Spain', 66, 89],
  [2010, 'Lens', 'Raphaël Varane', 17, 'CB', 'France', 68, 90],
  [2013, 'Aston Villa', 'Jack Grealish', 18, 'LW', 'England', 64, 86],
];

export const HISTORICAL_INTAKES: readonly Intake[] = [...firstEdition, ...additions].sort((a, b) => a[0] - b[0]);

export function historicalCalendar(edition: 1 | 2 = 2) {
  return edition === 1 ? firstEdition : HISTORICAL_INTAKES;
}
