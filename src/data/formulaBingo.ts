// Final drivers' standings from 1950 through 2025, checked against Formula 1 and
// Jolpica. formulaBingo.test.ts regenerates every field from the verified archive
// in scripts/data/f1ChampionsVerified2026-09.json. Exclude sprints and partial seasons.
export interface RacingDriver {
  name: string;
  wins: number;
  peak: number;
  seasons: number;
  second: number;
  topThree: number;
  titles: number[];
  winYears: number[];
}

export const racingDrivers: RacingDriver[] = [
  { name: 'Alain Prost', wins: 51, peak: 7, seasons: 13, second: 4, topThree: 8, titles: [1985, 1986, 1989, 1993], winYears: [1981, 1982, 1983, 1984, 1985, 1986, 1987, 1988, 1989, 1990, 1993] },
  { name: 'Alan Jones', wins: 12, peak: 5, seasons: 10, second: 0, topThree: 3, titles: [1980], winYears: [1977, 1979, 1980, 1981] },
  { name: 'Alberto Ascari', wins: 13, peak: 6, seasons: 6, second: 1, topThree: 3, titles: [1952, 1953], winYears: [1951, 1952, 1953] },
  { name: 'Ayrton Senna', wins: 41, peak: 8, seasons: 11, second: 2, topThree: 6, titles: [1988, 1990, 1991], winYears: [1985, 1986, 1987, 1988, 1989, 1990, 1991, 1992, 1993] },
  { name: 'Carlos Reutemann', wins: 12, peak: 4, seasons: 11, second: 1, topThree: 4, titles: [], winYears: [1974, 1975, 1977, 1978, 1980, 1981] },
  { name: 'Charles Leclerc', wins: 8, peak: 3, seasons: 8, second: 1, topThree: 2, titles: [], winYears: [2019, 2022, 2024] },
  { name: 'Damon Hill', wins: 22, peak: 8, seasons: 8, second: 2, topThree: 4, titles: [1996], winYears: [1993, 1994, 1995, 1996, 1998] },
  { name: 'Daniel Ricciardo', wins: 8, peak: 3, seasons: 14, second: 0, topThree: 2, titles: [], winYears: [2014, 2016, 2017, 2018, 2021] },
  { name: 'David Coulthard', wins: 13, peak: 3, seasons: 15, second: 1, topThree: 5, titles: [], winYears: [1995, 1997, 1998, 1999, 2000, 2001, 2002, 2003] },
  { name: 'Denny Hulme', wins: 8, peak: 2, seasons: 10, second: 0, topThree: 3, titles: [1967], winYears: [1967, 1968, 1969, 1972, 1973, 1974] },
  { name: 'Emerson Fittipaldi', wins: 14, peak: 5, seasons: 11, second: 2, topThree: 4, titles: [1972, 1974], winYears: [1970, 1972, 1973, 1974, 1975] },
  { name: 'Felipe Massa', wins: 11, peak: 6, seasons: 15, second: 1, topThree: 2, titles: [], winYears: [2006, 2007, 2008] },
  { name: 'Fernando Alonso', wins: 32, peak: 7, seasons: 22, second: 3, topThree: 6, titles: [2005, 2006], winYears: [2003, 2005, 2006, 2007, 2008, 2010, 2011, 2012, 2013] },
  { name: 'Gerhard Berger', wins: 10, peak: 2, seasons: 14, second: 0, topThree: 2, titles: [], winYears: [1986, 1987, 1988, 1989, 1991, 1992, 1994, 1997] },
  { name: 'Graham Hill', wins: 14, peak: 4, seasons: 18, second: 3, topThree: 5, titles: [1962, 1968], winYears: [1962, 1963, 1964, 1965, 1968, 1969] },
  { name: 'Jack Brabham', wins: 14, peak: 5, seasons: 16, second: 1, topThree: 4, titles: [1959, 1960, 1966], winYears: [1959, 1960, 1966, 1967, 1970] },
  { name: 'Jackie Stewart', wins: 27, peak: 6, seasons: 9, second: 2, topThree: 6, titles: [1969, 1971, 1973], winYears: [1965, 1966, 1968, 1969, 1970, 1971, 1972, 1973] },
  { name: 'Jacky Ickx', wins: 8, peak: 3, seasons: 13, second: 2, topThree: 2, titles: [], winYears: [1968, 1969, 1970, 1971, 1972] },
  { name: 'Jacques Villeneuve', wins: 11, peak: 7, seasons: 11, second: 1, topThree: 2, titles: [1997], winYears: [1996, 1997] },
  { name: 'James Hunt', wins: 10, peak: 6, seasons: 7, second: 0, topThree: 1, titles: [1976], winYears: [1975, 1976, 1977] },
  { name: 'Jenson Button', wins: 15, peak: 6, seasons: 18, second: 1, topThree: 3, titles: [2009], winYears: [2006, 2009, 2010, 2011, 2012] },
  { name: 'Jim Clark', wins: 25, peak: 7, seasons: 9, second: 1, topThree: 5, titles: [1963, 1965], winYears: [1962, 1963, 1964, 1965, 1966, 1967, 1968] },
  { name: 'Jody Scheckter', wins: 10, peak: 3, seasons: 9, second: 1, topThree: 4, titles: [1979], winYears: [1974, 1975, 1976, 1977, 1979] },
  { name: 'Juan Manuel Fangio', wins: 24, peak: 6, seasons: 8, second: 2, topThree: 7, titles: [1951, 1954, 1955, 1956, 1957], winYears: [1950, 1951, 1953, 1954, 1955, 1956, 1957] },
  { name: 'Kimi Räikkönen', wins: 21, peak: 7, seasons: 19, second: 2, topThree: 6, titles: [2007], winYears: [2003, 2004, 2005, 2007, 2008, 2009, 2012, 2013, 2018] },
  { name: 'Lando Norris', wins: 11, peak: 7, seasons: 7, second: 1, topThree: 2, titles: [2025], winYears: [2024, 2025] },
  { name: 'Lewis Hamilton', wins: 105, peak: 11, seasons: 19, second: 3, topThree: 11, titles: [2008, 2014, 2015, 2017, 2018, 2019, 2020], winYears: [2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2024] },
  { name: 'Mario Andretti', wins: 12, peak: 6, seasons: 14, second: 0, topThree: 2, titles: [1978], winYears: [1971, 1976, 1977, 1978] },
  { name: 'Mark Webber', wins: 9, peak: 4, seasons: 12, second: 0, topThree: 3, titles: [], winYears: [2009, 2010, 2011, 2012] },
  { name: 'Max Verstappen', wins: 71, peak: 19, seasons: 11, second: 1, topThree: 7, titles: [2021, 2022, 2023, 2024], winYears: [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025] },
  { name: 'Michael Schumacher', wins: 91, peak: 13, seasons: 19, second: 2, topThree: 12, titles: [1994, 1995, 2000, 2001, 2002, 2003, 2004], winYears: [1992, 1993, 1994, 1995, 1996, 1997, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005, 2006] },
  { name: 'Mika Häkkinen', wins: 20, peak: 8, seasons: 11, second: 1, topThree: 3, titles: [1998, 1999], winYears: [1997, 1998, 1999, 2000, 2001] },
  { name: 'Nelson Piquet', wins: 23, peak: 4, seasons: 14, second: 1, topThree: 6, titles: [1981, 1983, 1987], winYears: [1980, 1981, 1982, 1983, 1984, 1985, 1986, 1987, 1990, 1991] },
  { name: 'Nico Rosberg', wins: 23, peak: 9, seasons: 11, second: 2, topThree: 3, titles: [2016], winYears: [2012, 2013, 2014, 2015, 2016] },
  { name: 'Nigel Mansell', wins: 31, peak: 9, seasons: 15, second: 3, topThree: 4, titles: [1992], winYears: [1985, 1986, 1987, 1989, 1990, 1991, 1992, 1994] },
  { name: 'Niki Lauda', wins: 25, peak: 5, seasons: 13, second: 1, topThree: 4, titles: [1975, 1977, 1984], winYears: [1974, 1975, 1976, 1977, 1978, 1982, 1984, 1985] },
  { name: 'Oscar Piastri', wins: 9, peak: 7, seasons: 3, second: 0, topThree: 1, titles: [], winYears: [2024, 2025] },
  { name: 'Ronnie Peterson', wins: 10, peak: 4, seasons: 9, second: 2, topThree: 3, titles: [], winYears: [1973, 1974, 1976, 1978] },
  { name: 'Rubens Barrichello', wins: 11, peak: 4, seasons: 19, second: 2, topThree: 4, titles: [], winYears: [2000, 2002, 2003, 2004, 2009] },
  { name: 'Sebastian Vettel', wins: 53, peak: 13, seasons: 16, second: 3, topThree: 8, titles: [2010, 2011, 2012, 2013], winYears: [2008, 2009, 2010, 2011, 2012, 2013, 2015, 2017, 2018, 2019] },
  { name: 'Stirling Moss', wins: 16, peak: 4, seasons: 11, second: 4, topThree: 7, titles: [], winYears: [1955, 1956, 1957, 1958, 1959, 1960, 1961] },
  { name: 'Valtteri Bottas', wins: 10, peak: 4, seasons: 12, second: 2, topThree: 4, titles: [], winYears: [2017, 2019, 2020, 2021] },
];
