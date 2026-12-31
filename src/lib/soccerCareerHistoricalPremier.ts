import { historicalMembers, priorStrength } from './soccerCareerHistoricalField';

// Six opponents are present as source aliases only. Naming one here never
// adds them to the job market or imports a current squad into an old season.
const opponents = new Map([
  ['blackpool', 'Blackpool'], ['huddersfield town', 'Huddersfield Town'],
  ['leicester city', 'Leicester City'], ['luton town', 'Luton Town'],
  ['reading', 'Reading'], ['wigan athletic', 'Wigan Athletic'],
]);

export function historicalPremierMembers(year: number, club: string) {
  return historicalMembers('Premier League', year, club, opponents);
}

export function historicalPremierStrength(year: number, previous?: readonly string[]) {
  return priorStrength(previous ?? referenceOrder[year - 1] ?? [], 20);
}

// Verified positions, in order, from scripts/data/leagueSeasons/premier-league.json.
// scripts/qa/historicalPremier.mjs checks these against the original 420 rows.
const referenceOrder: Readonly<Record<number, readonly string[]>> = {
  2004: ['Chelsea', 'Arsenal', 'Man United', 'Everton', 'Liverpool', 'Bolton Wanderers', 'Middlesbrough', 'Man City', 'Tottenham', 'Aston Villa', 'Charlton Athletic', 'Birmingham City', 'Fulham', 'Newcastle', 'Blackburn Rovers', 'Portsmouth', 'West Brom', 'Crystal Palace', 'Norwich City', 'Southampton'],
  2005: ['Chelsea', 'Man United', 'Liverpool', 'Arsenal', 'Tottenham', 'Blackburn Rovers', 'Newcastle', 'Bolton Wanderers', 'West Ham', 'Wigan Athletic', 'Everton', 'Fulham', 'Charlton Athletic', 'Middlesbrough', 'Man City', 'Aston Villa', 'Portsmouth', 'Birmingham City', 'West Brom', 'Sunderland'],
  2006: ['Man United', 'Chelsea', 'Liverpool', 'Arsenal', 'Tottenham', 'Everton', 'Bolton Wanderers', 'Reading', 'Portsmouth', 'Blackburn Rovers', 'Aston Villa', 'Middlesbrough', 'Newcastle', 'Man City', 'West Ham', 'Fulham', 'Wigan Athletic', 'Sheffield United', 'Charlton Athletic', 'Watford'],
  2007: ['Man United', 'Chelsea', 'Arsenal', 'Liverpool', 'Everton', 'Aston Villa', 'Blackburn Rovers', 'Portsmouth', 'Man City', 'West Ham', 'Tottenham', 'Newcastle', 'Middlesbrough', 'Wigan Athletic', 'Sunderland', 'Bolton Wanderers', 'Fulham', 'Reading', 'Birmingham City', 'Derby County'],
  2008: ['Man United', 'Liverpool', 'Chelsea', 'Arsenal', 'Everton', 'Aston Villa', 'Fulham', 'Tottenham', 'West Ham', 'Man City', 'Wigan Athletic', 'Stoke City', 'Bolton Wanderers', 'Portsmouth', 'Blackburn Rovers', 'Sunderland', 'Hull City', 'Newcastle', 'Middlesbrough', 'West Brom'],
  2009: ['Chelsea', 'Man United', 'Arsenal', 'Tottenham', 'Man City', 'Aston Villa', 'Liverpool', 'Everton', 'Birmingham City', 'Blackburn Rovers', 'Stoke City', 'Fulham', 'Sunderland', 'Bolton Wanderers', 'Wolves', 'Wigan Athletic', 'West Ham', 'Burnley', 'Hull City', 'Portsmouth'],
  2010: ['Man United', 'Chelsea', 'Man City', 'Arsenal', 'Tottenham', 'Liverpool', 'Everton', 'Fulham', 'Aston Villa', 'Sunderland', 'West Brom', 'Newcastle', 'Stoke City', 'Bolton Wanderers', 'Blackburn Rovers', 'Wigan Athletic', 'Wolves', 'Birmingham City', 'Blackpool', 'West Ham'],
  2011: ['Man City', 'Man United', 'Arsenal', 'Tottenham', 'Newcastle', 'Chelsea', 'Everton', 'Liverpool', 'Fulham', 'West Brom', 'Swansea City', 'Norwich City', 'Sunderland', 'Stoke City', 'Wigan Athletic', 'Aston Villa', 'QPR', 'Bolton Wanderers', 'Blackburn Rovers', 'Wolves'],
  2012: ['Man United', 'Man City', 'Chelsea', 'Arsenal', 'Tottenham', 'Everton', 'Liverpool', 'West Brom', 'Swansea City', 'West Ham', 'Norwich City', 'Fulham', 'Stoke City', 'Southampton', 'Aston Villa', 'Newcastle', 'Sunderland', 'Wigan Athletic', 'Reading', 'QPR'],
  2013: ['Man City', 'Liverpool', 'Chelsea', 'Arsenal', 'Everton', 'Tottenham', 'Man United', 'Southampton', 'Stoke City', 'Newcastle', 'Crystal Palace', 'Swansea City', 'West Ham', 'Sunderland', 'Aston Villa', 'Hull City', 'West Brom', 'Norwich City', 'Fulham', 'Cardiff City'],
  2014: ['Chelsea', 'Man City', 'Arsenal', 'Man United', 'Tottenham', 'Liverpool', 'Southampton', 'Swansea City', 'Stoke City', 'Crystal Palace', 'Everton', 'West Ham', 'West Brom', 'Leicester City', 'Newcastle', 'Sunderland', 'Aston Villa', 'Hull City', 'Burnley', 'QPR'],
  2015: ['Leicester City', 'Arsenal', 'Tottenham', 'Man City', 'Man United', 'Southampton', 'West Ham', 'Liverpool', 'Stoke City', 'Chelsea', 'Everton', 'Swansea City', 'Watford', 'West Brom', 'Crystal Palace', 'Bournemouth', 'Sunderland', 'Newcastle', 'Norwich City', 'Aston Villa'],
  2016: ['Chelsea', 'Tottenham', 'Man City', 'Liverpool', 'Arsenal', 'Man United', 'Everton', 'Southampton', 'Bournemouth', 'West Brom', 'West Ham', 'Leicester City', 'Stoke City', 'Crystal Palace', 'Swansea City', 'Burnley', 'Watford', 'Hull City', 'Middlesbrough', 'Sunderland'],
  2017: ['Man City', 'Man United', 'Tottenham', 'Liverpool', 'Chelsea', 'Arsenal', 'Burnley', 'Everton', 'Leicester City', 'Newcastle', 'Crystal Palace', 'Bournemouth', 'West Ham', 'Watford', 'Brighton', 'Huddersfield Town', 'Southampton', 'Swansea City', 'Stoke City', 'West Brom'],
  2018: ['Man City', 'Liverpool', 'Chelsea', 'Tottenham', 'Arsenal', 'Man United', 'Wolves', 'Everton', 'Leicester City', 'West Ham', 'Watford', 'Crystal Palace', 'Newcastle', 'Bournemouth', 'Burnley', 'Southampton', 'Brighton', 'Cardiff City', 'Fulham', 'Huddersfield Town'],
  2019: ['Liverpool', 'Man City', 'Man United', 'Chelsea', 'Leicester City', 'Tottenham', 'Wolves', 'Arsenal', 'Sheffield United', 'Burnley', 'Southampton', 'Everton', 'Newcastle', 'Crystal Palace', 'Brighton', 'West Ham', 'Aston Villa', 'Bournemouth', 'Watford', 'Norwich City'],
  2020: ['Man City', 'Man United', 'Liverpool', 'Chelsea', 'Leicester City', 'West Ham', 'Tottenham', 'Arsenal', 'Leeds United', 'Everton', 'Aston Villa', 'Newcastle', 'Wolves', 'Crystal Palace', 'Southampton', 'Brighton', 'Burnley', 'Fulham', 'West Brom', 'Sheffield United'],
  2021: ['Man City', 'Liverpool', 'Chelsea', 'Tottenham', 'Arsenal', 'Man United', 'West Ham', 'Leicester City', 'Brighton', 'Wolves', 'Newcastle', 'Crystal Palace', 'Brentford', 'Aston Villa', 'Southampton', 'Everton', 'Leeds United', 'Burnley', 'Watford', 'Norwich City'],
  2022: ['Man City', 'Arsenal', 'Man United', 'Newcastle', 'Liverpool', 'Brighton', 'Aston Villa', 'Tottenham', 'Brentford', 'Fulham', 'Crystal Palace', 'Chelsea', 'Wolves', 'West Ham', 'Bournemouth', 'Nottingham Forest', 'Everton', 'Leicester City', 'Leeds United', 'Southampton'],
  2023: ['Man City', 'Arsenal', 'Liverpool', 'Aston Villa', 'Tottenham', 'Chelsea', 'Newcastle', 'Man United', 'West Ham', 'Crystal Palace', 'Brighton', 'Bournemouth', 'Fulham', 'Wolves', 'Everton', 'Brentford', 'Nottingham Forest', 'Luton Town', 'Burnley', 'Sheffield United'],
  2024: ['Liverpool', 'Arsenal', 'Man City', 'Chelsea', 'Newcastle', 'Aston Villa', 'Nottingham Forest', 'Brighton', 'Bournemouth', 'Brentford', 'Fulham', 'Crystal Palace', 'Everton', 'West Ham', 'Man United', 'Wolves', 'Tottenham', 'Leicester City', 'Ipswich Town', 'Southampton'],
};
