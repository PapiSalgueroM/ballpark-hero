import { UfcFighter } from '@/types/ufc';

/* Round 660: the original rows were checked on 2026-09-19 against ufc.com (official),
   Sherdog and ESPN, and ships only where two of them agree, except where the
   record's noOfficial note says why not: a fighter whose latest bout was
   outside the UFC (Jailton Almeida, rechecked 2026-09-28 after ACA 207) stands
   on Sherdog plus a news report, because ufc.com logs UFC bouts only and ESPN
   was not yet updated. Each row's check date is in the record. The record, with
   the URLs, is scripts/data/sportsFactsVerified2026-09.json and
   scripts/simSportsFacts.mjs holds this file to it. What changed in the shape:
   age is gone, because a typed age is wrong the day after a birthday, and the
   row carries the verified birth date instead (the game works the age out on
   the day you play). The pound for pound rank is gone too: the UFC has only
   published those rankings since 2013, so a career high rank for Royce Gracie
   or Ken Shamrock was invented, and no two sources record every fighter's peak.
   Daniel Cormier returned after checking both ends of his UFC career
   against independent fight histories. The knockout and submission counts
   for Michael Bisping and Matt Hughes and the birth date for Tyron Woodley
   still differ between sources.
   weightClass is the division of the fighter's last UFC bout, as the ufc.com
   event page and the Sherdog event page label it, not the division a profile
   page lists (those lag: Max Holloway's profile still said Lightweight after
   his welterweight bout at UFC 329). A catchweight bout is not a division, so
   for a fighter whose last bout was one it is the last bout fought in a
   division. yearsActive is the years of the first and latest UFC bout. */
export const ufcFighters: UfcFighter[] = [
  { name: 'Jon Jones', nationality: 'USA', weightClass: 'Heavyweight', yearsActive: '2008-2024', yearsActiveStart: 2008, yearsActiveEnd: 2024, record: '28-1-0', wins: 28, losses: 1, draws: 0, birthDate: '1987-07-19', koTko: 11, submissions: 7 },
  { name: 'Georges St-Pierre', nationality: 'Canada', weightClass: 'Middleweight', yearsActive: '2004-2017', yearsActiveStart: 2004, yearsActiveEnd: 2017, record: '26-2-0', wins: 26, losses: 2, draws: 0, birthDate: '1981-05-19', koTko: 8, submissions: 6 },
  { name: 'Anderson Silva', nationality: 'Brazil', weightClass: 'Middleweight', yearsActive: '2006-2020', yearsActiveStart: 2006, yearsActiveEnd: 2020, record: '34-11-0', wins: 34, losses: 11, draws: 0, birthDate: '1975-04-14', koTko: 22, submissions: 4 },
  { name: 'Khabib Nurmagomedov', nationality: 'Russia', weightClass: 'Lightweight', yearsActive: '2012-2020', yearsActiveStart: 2012, yearsActiveEnd: 2020, record: '29-0-0', wins: 29, losses: 0, draws: 0, birthDate: '1988-09-20', koTko: 8, submissions: 11 },
  { name: 'Demetrious Johnson', nationality: 'USA', weightClass: 'Flyweight', yearsActive: '2011-2018', yearsActiveStart: 2011, yearsActiveEnd: 2018, record: '25-4-1', wins: 25, losses: 4, draws: 1, birthDate: '1986-08-13', koTko: 5, submissions: 8 },
  { name: 'Amanda Nunes', nationality: 'Brazil', weightClass: 'Bantamweight', yearsActive: '2013-2023', yearsActiveStart: 2013, yearsActiveEnd: 2023, record: '23-5-0', wins: 23, losses: 5, draws: 0, birthDate: '1988-05-30', koTko: 13, submissions: 4 },
  { name: 'Stipe Miocic', nationality: 'USA', weightClass: 'Heavyweight', yearsActive: '2011-2024', yearsActiveStart: 2011, yearsActiveEnd: 2024, record: '20-5-0', wins: 20, losses: 5, draws: 0, birthDate: '1982-08-19', koTko: 15, submissions: 0 },
  { name: 'Max Holloway', nationality: 'USA', weightClass: 'Welterweight', yearsActive: '2012-2026', yearsActiveStart: 2012, yearsActiveEnd: 2026, record: '28-9-0', wins: 28, losses: 9, draws: 0, birthDate: '1991-12-04', koTko: 13, submissions: 2 },
  { name: 'Conor McGregor', nationality: 'Ireland', weightClass: 'Welterweight', yearsActive: '2013-2026', yearsActiveStart: 2013, yearsActiveEnd: 2026, record: '22-7-0', wins: 22, losses: 7, draws: 0, birthDate: '1988-07-14', koTko: 19, submissions: 1 },
  { name: 'Jose Aldo', nationality: 'Brazil', weightClass: 'Featherweight', yearsActive: '2011-2025', yearsActiveStart: 2011, yearsActiveEnd: 2025, record: '32-10-0', wins: 32, losses: 10, draws: 0, birthDate: '1986-09-09', koTko: 17, submissions: 1 },
  { name: 'Kamaru Usman', nationality: 'Nigeria', weightClass: 'Middleweight', yearsActive: '2015-2026', yearsActiveStart: 2015, yearsActiveEnd: 2026, record: '21-5-0', wins: 21, losses: 5, draws: 0, birthDate: '1987-05-11', koTko: 9, submissions: 1 },
  { name: 'Alexander Volkanovski', nationality: 'Australia', weightClass: 'Featherweight', yearsActive: '2016-2026', yearsActiveStart: 2016, yearsActiveEnd: 2026, record: '28-4-0', wins: 28, losses: 4, draws: 0, birthDate: '1988-09-29', koTko: 13, submissions: 3 },
  { name: 'Israel Adesanya', nationality: 'Nigeria', weightClass: 'Middleweight', yearsActive: '2018-2026', yearsActiveStart: 2018, yearsActiveEnd: 2026, record: '24-6-0', wins: 24, losses: 6, draws: 0, birthDate: '1989-07-22', koTko: 16, submissions: 0 },
  { name: 'Henry Cejudo', nationality: 'USA', weightClass: 'Bantamweight', yearsActive: '2014-2025', yearsActiveStart: 2014, yearsActiveEnd: 2025, record: '16-6-0', wins: 16, losses: 6, draws: 0, birthDate: '1987-02-09', koTko: 8, submissions: 0 },
  { name: 'Valentina Shevchenko', nationality: 'Kyrgyzstan', weightClass: 'Flyweight', yearsActive: '2015-2025', yearsActiveStart: 2015, yearsActiveEnd: 2025, record: '26-4-1', wins: 26, losses: 4, draws: 1, birthDate: '1988-03-07', koTko: 8, submissions: 7 },
  { name: 'Robert Whittaker', nationality: 'Australia', weightClass: 'Light Heavyweight', yearsActive: '2012-2026', yearsActiveStart: 2012, yearsActiveEnd: 2026, record: '28-9-0', wins: 28, losses: 9, draws: 0, birthDate: '1990-12-20', koTko: 12, submissions: 5 },
  { name: 'Tony Ferguson', nationality: 'USA', weightClass: 'Welterweight', yearsActive: '2011-2024', yearsActiveStart: 2011, yearsActiveEnd: 2024, record: '26-11-0', wins: 26, losses: 11, draws: 0, birthDate: '1984-02-12', koTko: 13, submissions: 8 },
  { name: 'Dustin Poirier', nationality: 'USA', weightClass: 'Lightweight', yearsActive: '2011-2025', yearsActiveStart: 2011, yearsActiveEnd: 2025, record: '30-10-0', wins: 30, losses: 10, draws: 0, birthDate: '1989-01-19', koTko: 16, submissions: 7 },
  { name: 'Charles Oliveira', nationality: 'Brazil', weightClass: 'Lightweight', yearsActive: '2010-2026', yearsActiveStart: 2010, yearsActiveEnd: 2026, record: '37-11-0', wins: 37, losses: 11, draws: 0, birthDate: '1989-10-17', koTko: 10, submissions: 22 },
  { name: 'Rose Namajunas', nationality: 'USA', weightClass: 'Flyweight', yearsActive: '2014-2026', yearsActiveStart: 2014, yearsActiveEnd: 2026, record: '15-8-0', wins: 15, losses: 8, draws: 0, birthDate: '1992-06-29', koTko: 2, submissions: 6 },
  { name: 'Joanna Jedrzejczyk', nationality: 'Poland', weightClass: 'Strawweight', yearsActive: '2014-2022', yearsActiveStart: 2014, yearsActiveEnd: 2022, record: '16-5-0', wins: 16, losses: 5, draws: 0, birthDate: '1987-08-18', koTko: 4, submissions: 1 },
  { name: 'Dominick Cruz', nationality: 'USA', weightClass: 'Bantamweight', yearsActive: '2011-2022', yearsActiveStart: 2011, yearsActiveEnd: 2022, record: '24-4-0', wins: 24, losses: 4, draws: 0, birthDate: '1985-03-09', koTko: 7, submissions: 1 },
  { name: 'TJ Dillashaw', nationality: 'USA', weightClass: 'Bantamweight', yearsActive: '2011-2022', yearsActiveStart: 2011, yearsActiveEnd: 2022, record: '18-5-0', wins: 18, losses: 5, draws: 0, birthDate: '1986-02-07', koTko: 8, submissions: 3 },
  { name: 'Ronda Rousey', nationality: 'USA', weightClass: 'Bantamweight', yearsActive: '2013-2016', yearsActiveStart: 2013, yearsActiveEnd: 2016, record: '13-2-0', wins: 13, losses: 2, draws: 0, birthDate: '1987-02-01', koTko: 3, submissions: 10 },
  { name: 'BJ Penn', nationality: 'USA', weightClass: 'Lightweight', yearsActive: '2001-2019', yearsActiveStart: 2001, yearsActiveEnd: 2019, record: '16-14-2', wins: 16, losses: 14, draws: 2, birthDate: '1978-12-13', koTko: 7, submissions: 6 },
  { name: 'Randy Couture', nationality: 'USA', weightClass: 'Light Heavyweight', yearsActive: '1997-2011', yearsActiveStart: 1997, yearsActiveEnd: 2011, record: '19-11-0', wins: 19, losses: 11, draws: 0, birthDate: '1963-06-22', koTko: 7, submissions: 4 },
  { name: 'Matt Serra', nationality: 'USA', weightClass: 'Welterweight', yearsActive: '2001-2010', yearsActiveStart: 2001, yearsActiveEnd: 2010, record: '11-7-0', wins: 11, losses: 7, draws: 0, birthDate: '1974-06-02', koTko: 2, submissions: 5 },
  { name: 'Frankie Edgar', nationality: 'USA', weightClass: 'Bantamweight', yearsActive: '2007-2022', yearsActiveStart: 2007, yearsActiveEnd: 2022, record: '23-11-1', wins: 23, losses: 11, draws: 1, birthDate: '1981-10-16', koTko: 6, submissions: 4 },
  { name: 'Lyoto Machida', nationality: 'Brazil', weightClass: 'Middleweight', yearsActive: '2007-2018', yearsActiveStart: 2007, yearsActiveEnd: 2018, record: '26-12-0', wins: 26, losses: 12, draws: 0, birthDate: '1978-05-30', koTko: 11, submissions: 2 },
  { name: 'Cain Velasquez', nationality: 'USA', weightClass: 'Heavyweight', yearsActive: '2008-2019', yearsActiveStart: 2008, yearsActiveEnd: 2019, record: '14-3-0', wins: 14, losses: 3, draws: 0, birthDate: '1982-07-28', koTko: 12, submissions: 0 },
  { name: 'Chris Weidman', nationality: 'USA', weightClass: 'Middleweight', yearsActive: '2011-2024', yearsActiveStart: 2011, yearsActiveEnd: 2024, record: '16-8-0', wins: 16, losses: 8, draws: 0, birthDate: '1984-06-17', koTko: 6, submissions: 4 },
  { name: 'Urijah Faber', nationality: 'USA', weightClass: 'Bantamweight', yearsActive: '2011-2019', yearsActiveStart: 2011, yearsActiveEnd: 2019, record: '35-11-0', wins: 35, losses: 11, draws: 0, birthDate: '1979-05-14', koTko: 10, submissions: 17 },
  { name: 'Anthony Pettis', nationality: 'USA', weightClass: 'Welterweight', yearsActive: '2011-2020', yearsActiveStart: 2011, yearsActiveEnd: 2020, record: '25-14-0', wins: 25, losses: 14, draws: 0, birthDate: '1987-01-27', koTko: 11, submissions: 8 },
  { name: 'Rafael dos Anjos', nationality: 'Brazil', weightClass: 'Welterweight', yearsActive: '2008-2024', yearsActiveStart: 2008, yearsActiveEnd: 2024, record: '32-17-0', wins: 32, losses: 17, draws: 0, birthDate: '1984-10-26', koTko: 5, submissions: 11 },
  { name: 'Robbie Lawler', nationality: 'USA', weightClass: 'Welterweight', yearsActive: '2002-2023', yearsActiveStart: 2002, yearsActiveEnd: 2023, record: '30-16-0', wins: 30, losses: 16, draws: 0, birthDate: '1982-03-20', koTko: 22, submissions: 1 },
  { name: 'Holly Holm', nationality: 'USA', weightClass: 'Bantamweight', yearsActive: '2015-2024', yearsActiveStart: 2015, yearsActiveEnd: 2024, record: '15-7-0', wins: 15, losses: 7, draws: 0, birthDate: '1981-10-17', koTko: 8, submissions: 0 },
  { name: 'Weili Zhang', nationality: 'China', weightClass: 'Flyweight', yearsActive: '2018-2025', yearsActiveStart: 2018, yearsActiveEnd: 2025, record: '26-4-0', wins: 26, losses: 4, draws: 0, birthDate: '1989-08-13', koTko: 11, submissions: 8 },
  { name: 'Islam Makhachev', nationality: 'Russia', weightClass: 'Welterweight', yearsActive: '2015-2026', yearsActiveStart: 2015, yearsActiveEnd: 2026, record: '29-1-0', wins: 29, losses: 1, draws: 0, birthDate: '1991-10-27', koTko: 5, submissions: 13 },
  { name: 'Leon Edwards', nationality: 'England', weightClass: 'Welterweight', yearsActive: '2014-2025', yearsActiveStart: 2014, yearsActiveEnd: 2025, record: '22-6-0', wins: 22, losses: 6, draws: 0, birthDate: '1991-08-25', koTko: 7, submissions: 3 },
  { name: 'Alex Pereira', nationality: 'Brazil', weightClass: 'Heavyweight', yearsActive: '2021-2026', yearsActiveStart: 2021, yearsActiveEnd: 2026, record: '13-4-0', wins: 13, losses: 4, draws: 0, birthDate: '1987-07-07', koTko: 11, submissions: 0 },
  { name: 'Sean O\'Malley', nationality: 'USA', weightClass: 'Bantamweight', yearsActive: '2017-2026', yearsActiveStart: 2017, yearsActiveEnd: 2026, record: '20-3-0', wins: 20, losses: 3, draws: 0, birthDate: '1994-10-24', koTko: 13, submissions: 1 },
  { name: 'Ilia Topuria', nationality: 'Georgia', weightClass: 'Lightweight', yearsActive: '2020-2026', yearsActiveStart: 2020, yearsActiveEnd: 2026, record: '17-1-0', wins: 17, losses: 1, draws: 0, birthDate: '1997-01-21', koTko: 7, submissions: 8 },
  { name: 'Dricus du Plessis', nationality: 'South Africa', weightClass: 'Middleweight', yearsActive: '2020-2026', yearsActiveStart: 2020, yearsActiveEnd: 2026, record: '24-3-0', wins: 24, losses: 3, draws: 0, birthDate: '1994-01-14', koTko: 9, submissions: 11 },
  { name: 'Merab Dvalishvili', nationality: 'Georgia', weightClass: 'Bantamweight', yearsActive: '2017-2025', yearsActiveStart: 2017, yearsActiveEnd: 2025, record: '21-5-0', wins: 21, losses: 5, draws: 0, birthDate: '1991-01-10', koTko: 3, submissions: 2 },
  { name: 'Tom Aspinall', nationality: 'England', weightClass: 'Heavyweight', yearsActive: '2020-2025', yearsActiveStart: 2020, yearsActiveEnd: 2025, record: '15-3-0', wins: 15, losses: 3, draws: 0, birthDate: '1993-04-11', koTko: 12, submissions: 3 },
  { name: 'Belal Muhammad', nationality: 'USA', weightClass: 'Welterweight', yearsActive: '2016-2026', yearsActiveStart: 2016, yearsActiveEnd: 2026, record: '24-6-0', wins: 24, losses: 6, draws: 0, birthDate: '1988-07-09', koTko: 5, submissions: 1 },
  { name: 'Ciryl Gane', nationality: 'France', weightClass: 'Heavyweight', yearsActive: '2019-2026', yearsActiveStart: 2019, yearsActiveEnd: 2026, record: '14-2-0', wins: 14, losses: 2, draws: 0, birthDate: '1990-05-06', koTko: 7, submissions: 3 },
  { name: 'Jiří Procházka', nationality: 'Czech Republic', weightClass: 'Light Heavyweight', yearsActive: '2020-2026', yearsActiveStart: 2020, yearsActiveEnd: 2026, record: '32-6-1', wins: 32, losses: 6, draws: 1, birthDate: '1992-10-14', koTko: 28, submissions: 3 },
  { name: 'Sean Strickland', nationality: 'USA', weightClass: 'Middleweight', yearsActive: '2014-2026', yearsActiveStart: 2014, yearsActiveEnd: 2026, record: '31-7-0', wins: 31, losses: 7, draws: 0, birthDate: '1991-02-27', koTko: 12, submissions: 4 },
  { name: 'Justin Gaethje', nationality: 'USA', weightClass: 'Lightweight', yearsActive: '2017-2026', yearsActiveStart: 2017, yearsActiveEnd: 2026, record: '28-5-0', wins: 28, losses: 5, draws: 0, birthDate: '1988-11-14', koTko: 21, submissions: 1 },
  { name: 'Brandon Moreno', nationality: 'Mexico', weightClass: 'Flyweight', yearsActive: '2016-2026', yearsActiveStart: 2016, yearsActiveEnd: 2026, record: '24-10-2', wins: 24, losses: 10, draws: 2, birthDate: '1993-12-07', koTko: 5, submissions: 11 },
  { name: 'Deiveson Figueiredo', nationality: 'Brazil', weightClass: 'Bantamweight', yearsActive: '2017-2026', yearsActiveStart: 2017, yearsActiveEnd: 2026, record: '25-7-1', wins: 25, losses: 7, draws: 1, birthDate: '1987-12-18', koTko: 9, submissions: 9 },
  { name: 'Petr Yan', nationality: 'Russia', weightClass: 'Bantamweight', yearsActive: '2018-2025', yearsActiveStart: 2018, yearsActiveEnd: 2025, record: '20-5-0', wins: 20, losses: 5, draws: 0, birthDate: '1993-02-11', koTko: 7, submissions: 1 },
  { name: 'Aljamain Sterling', nationality: 'USA', weightClass: 'Featherweight', yearsActive: '2014-2026', yearsActiveStart: 2014, yearsActiveEnd: 2026, record: '26-5-0', wins: 26, losses: 5, draws: 0, birthDate: '1989-07-31', koTko: 3, submissions: 8 },
  { name: 'Colby Covington', nationality: 'USA', weightClass: 'Welterweight', yearsActive: '2014-2024', yearsActiveStart: 2014, yearsActiveEnd: 2024, record: '17-5-0', wins: 17, losses: 5, draws: 0, birthDate: '1988-02-22', koTko: 4, submissions: 4 },
  { name: 'Derrick Lewis', nationality: 'USA', weightClass: 'Heavyweight', yearsActive: '2014-2026', yearsActiveStart: 2014, yearsActiveEnd: 2026, record: '29-14-0', wins: 29, losses: 14, draws: 0, birthDate: '1985-02-07', koTko: 24, submissions: 1 },
  { name: 'Francis Ngannou', nationality: 'Cameroon', weightClass: 'Heavyweight', yearsActive: '2015-2022', yearsActiveStart: 2015, yearsActiveEnd: 2022, record: '19-3-0', wins: 19, losses: 3, draws: 0, birthDate: '1986-09-05', koTko: 14, submissions: 4 },
  { name: 'Michael Chandler', nationality: 'USA', weightClass: 'Lightweight', yearsActive: '2021-2026', yearsActiveStart: 2021, yearsActiveEnd: 2026, record: '23-11-0', wins: 23, losses: 11, draws: 0, birthDate: '1986-04-24', koTko: 11, submissions: 7 },
  { name: 'Jamahal Hill', nationality: 'USA', weightClass: 'Light Heavyweight', yearsActive: '2020-2025', yearsActiveStart: 2020, yearsActiveEnd: 2025, record: '12-4-0', wins: 12, losses: 4, draws: 0, birthDate: '1991-05-19', koTko: 7, submissions: 0 },
  { name: 'Glover Teixeira', nationality: 'Brazil', weightClass: 'Light Heavyweight', yearsActive: '2012-2023', yearsActiveStart: 2012, yearsActiveEnd: 2023, record: '33-9-0', wins: 33, losses: 9, draws: 0, birthDate: '1979-10-28', koTko: 18, submissions: 10 },
  { name: 'Jan Blachowicz', nationality: 'Poland', weightClass: 'Light Heavyweight', yearsActive: '2014-2026', yearsActiveStart: 2014, yearsActiveEnd: 2026, record: '29-12-2', wins: 29, losses: 12, draws: 2, birthDate: '1983-02-24', koTko: 9, submissions: 9 },
  { name: 'Yair Rodriguez', nationality: 'Mexico', weightClass: 'Featherweight', yearsActive: '2014-2025', yearsActiveStart: 2014, yearsActiveEnd: 2025, record: '21-5-0', wins: 21, losses: 5, draws: 0, birthDate: '1992-10-06', koTko: 8, submissions: 5 },
  { name: 'Brian Ortega', nationality: 'USA', weightClass: 'Featherweight', yearsActive: '2014-2025', yearsActiveStart: 2014, yearsActiveEnd: 2025, record: '16-5-0', wins: 16, losses: 5, draws: 0, birthDate: '1991-02-21', koTko: 3, submissions: 8 },
  { name: 'Alexa Grasso', nationality: 'Mexico', weightClass: 'Flyweight', yearsActive: '2016-2026', yearsActiveStart: 2016, yearsActiveEnd: 2026, record: '18-5-1', wins: 18, losses: 5, draws: 1, birthDate: '1993-08-09', koTko: 5, submissions: 2 },
  { name: 'Cody Garbrandt', nationality: 'USA', weightClass: 'Bantamweight', yearsActive: '2015-2026', yearsActiveStart: 2015, yearsActiveEnd: 2026, record: '15-8-0', wins: 15, losses: 8, draws: 0, birthDate: '1991-07-07', koTko: 11, submissions: 0 },
  { name: 'Paulo Costa', nationality: 'Brazil', weightClass: 'Light Heavyweight', yearsActive: '2017-2026', yearsActiveStart: 2017, yearsActiveEnd: 2026, record: '16-4-0', wins: 16, losses: 4, draws: 0, birthDate: '1991-04-21', koTko: 12, submissions: 1 },
  { name: 'Gilbert Burns', nationality: 'Brazil', weightClass: 'Welterweight', yearsActive: '2014-2026', yearsActiveStart: 2014, yearsActiveEnd: 2026, record: '22-10-0', wins: 22, losses: 10, draws: 0, birthDate: '1986-07-20', koTko: 6, submissions: 9 },
  { name: 'Vicente Luque', nationality: 'USA', weightClass: 'Middleweight', yearsActive: '2015-2026', yearsActiveStart: 2015, yearsActiveEnd: 2026, record: '24-13-1', wins: 24, losses: 13, draws: 1, birthDate: '1991-11-27', koTko: 11, submissions: 10 },
  { name: 'Jailton Almeida', nationality: 'Brazil', weightClass: 'Heavyweight', yearsActive: '2022-2026', yearsActiveStart: 2022, yearsActiveEnd: 2026, record: '22-6-0', wins: 22, losses: 6, draws: 0, birthDate: '1991-06-28', koTko: 8, submissions: 13 },
  { name: 'Dan Hooker', nationality: 'New Zealand', weightClass: 'Lightweight', yearsActive: '2014-2026', yearsActiveStart: 2014, yearsActiveEnd: 2026, record: '24-15-0', wins: 24, losses: 15, draws: 0, birthDate: '1990-02-13', koTko: 11, submissions: 7 },
  { name: 'Kelvin Gastelum', nationality: 'USA', weightClass: 'Middleweight', yearsActive: '2013-2026', yearsActiveStart: 2013, yearsActiveEnd: 2026, record: '21-11-0', wins: 21, losses: 11, draws: 0, birthDate: '1991-10-24', koTko: 6, submissions: 6 },
  { name: 'Curtis Blaydes', nationality: 'USA', weightClass: 'Heavyweight', yearsActive: '2016-2026', yearsActiveStart: 2016, yearsActiveEnd: 2026, record: '20-6-0', wins: 20, losses: 6, draws: 0, birthDate: '1991-02-18', koTko: 13, submissions: 0 },
  { name: 'Demian Maia', nationality: 'Brazil', weightClass: 'Welterweight', yearsActive: '2007-2021', yearsActiveStart: 2007, yearsActiveEnd: 2021, record: '28-11-0', wins: 28, losses: 11, draws: 0, birthDate: '1977-11-06', koTko: 3, submissions: 14 },
  { name: 'Donald Cerrone', nationality: 'USA', weightClass: 'Welterweight', yearsActive: '2011-2022', yearsActiveStart: 2011, yearsActiveEnd: 2022, record: '36-17-0', wins: 36, losses: 17, draws: 0, birthDate: '1983-03-29', koTko: 10, submissions: 17 },
  { name: 'Cris Cyborg', nationality: 'Brazil', weightClass: 'Featherweight', yearsActive: '2016-2019', yearsActiveStart: 2016, yearsActiveEnd: 2019, record: '30-2-0', wins: 30, losses: 2, draws: 0, birthDate: '1985-07-09', koTko: 21, submissions: 2 },
  { name: 'Eddie Alvarez', nationality: 'USA', weightClass: 'Lightweight', yearsActive: '2014-2018', yearsActiveStart: 2014, yearsActiveEnd: 2018, record: '30-8-0', wins: 30, losses: 8, draws: 0, birthDate: '1984-01-11', koTko: 18, submissions: 6 },
  { name: 'Mark Hunt', nationality: 'New Zealand', weightClass: 'Heavyweight', yearsActive: '2010-2018', yearsActiveStart: 2010, yearsActiveEnd: 2018, record: '13-14-1', wins: 13, losses: 14, draws: 1, birthDate: '1974-03-23', koTko: 10, submissions: 0 },
  { name: 'Stephen Thompson', nationality: 'USA', weightClass: 'Welterweight', yearsActive: '2012-2025', yearsActiveStart: 2012, yearsActiveEnd: 2025, record: '17-9-1', wins: 17, losses: 9, draws: 1, birthDate: '1983-02-11', koTko: 8, submissions: 1 },
  { name: 'Jorge Masvidal', nationality: 'USA', weightClass: 'Welterweight', yearsActive: '2013-2023', yearsActiveStart: 2013, yearsActiveEnd: 2023, record: '35-17-0', wins: 35, losses: 17, draws: 0, birthDate: '1984-11-12', koTko: 16, submissions: 2 },
  { name: 'Alistair Overeem', nationality: 'Netherlands', weightClass: 'Heavyweight', yearsActive: '2011-2021', yearsActiveStart: 2011, yearsActiveEnd: 2021, record: '47-19-0', wins: 47, losses: 19, draws: 0, birthDate: '1980-05-17', koTko: 25, submissions: 17 },
  { name: 'Mauricio Rua', nationality: 'Brazil', weightClass: 'Light Heavyweight', yearsActive: '2007-2023', yearsActiveStart: 2007, yearsActiveEnd: 2023, record: '27-14-1', wins: 27, losses: 14, draws: 1, birthDate: '1981-11-25', koTko: 21, submissions: 1 },
  { name: 'Vitor Belfort', nationality: 'Brazil', weightClass: 'Middleweight', yearsActive: '1997-2018', yearsActiveStart: 1997, yearsActiveEnd: 2018, record: '26-14-0', wins: 26, losses: 14, draws: 0, birthDate: '1977-04-01', koTko: 18, submissions: 3 },
  { name: 'Jens Pulver', nationality: 'USA', weightClass: 'Lightweight', yearsActive: '1999-2007', yearsActiveStart: 1999, yearsActiveEnd: 2007, record: '27-19-1', wins: 27, losses: 19, draws: 1, birthDate: '1974-12-06', koTko: 14, submissions: 4 },
  { name: 'Shavkat Rakhmonov', nationality: 'Kazakhstan', weightClass: 'Welterweight', yearsActive: '2020-2024', yearsActiveStart: 2020, yearsActiveEnd: 2024, record: '19-0-0', wins: 19, losses: 0, draws: 0, birthDate: '1994-10-23', koTko: 8, submissions: 10 },
  { name: 'Arman Tsarukyan', nationality: 'Armenia', weightClass: 'Lightweight', yearsActive: '2019-2026', yearsActiveStart: 2019, yearsActiveEnd: 2026, record: '24-3-0', wins: 24, losses: 3, draws: 0, birthDate: '1996-10-11', koTko: 10, submissions: 6 },
  { name: 'Bo Nickal', nationality: 'USA', weightClass: 'Middleweight', yearsActive: '2023-2026', yearsActiveStart: 2023, yearsActiveEnd: 2026, record: '9-1-0', wins: 9, losses: 1, draws: 0, birthDate: '1996-01-14', koTko: 4, submissions: 4 },
  { name: 'Paddy Pimblett', nationality: 'England', weightClass: 'Lightweight', yearsActive: '2021-2026', yearsActiveStart: 2021, yearsActiveEnd: 2026, record: '24-4-0', wins: 24, losses: 4, draws: 0, birthDate: '1995-01-03', koTko: 7, submissions: 11 },
  { name: 'Movsar Evloev', nationality: 'Russia', weightClass: 'Featherweight', yearsActive: '2019-2026', yearsActiveStart: 2019, yearsActiveEnd: 2026, record: '20-0-0', wins: 20, losses: 0, draws: 0, birthDate: '1994-02-11', koTko: 3, submissions: 4 },
  { name: 'Diego Lopes', nationality: 'Brazil', weightClass: 'Featherweight', yearsActive: '2023-2026', yearsActiveStart: 2023, yearsActiveEnd: 2026, record: '28-8-0', wins: 28, losses: 8, draws: 0, birthDate: '1994-12-30', koTko: 12, submissions: 12 },
  { name: 'Alexandre Pantoja', nationality: 'Brazil', weightClass: 'Flyweight', yearsActive: '2017-2026', yearsActiveStart: 2017, yearsActiveEnd: 2026, record: '30-7-0', wins: 30, losses: 7, draws: 0, birthDate: '1990-04-16', koTko: 8, submissions: 12 },
  { name: 'Jack Della Maddalena', nationality: 'Australia', weightClass: 'Welterweight', yearsActive: '2022-2026', yearsActiveStart: 2022, yearsActiveEnd: 2026, record: '18-4-0', wins: 18, losses: 4, draws: 0, birthDate: '1996-09-10', koTko: 12, submissions: 2 },
  { name: 'Steve Erceg', nationality: 'Australia', weightClass: 'Flyweight', yearsActive: '2023-2026', yearsActiveStart: 2023, yearsActiveEnd: 2026, record: '14-5-0', wins: 14, losses: 5, draws: 0, birthDate: '1995-07-27', koTko: 2, submissions: 6 },
  { name: 'Quillan Salkilld', nationality: 'Australia', weightClass: 'Lightweight', yearsActive: '2025-2026', yearsActiveStart: 2025, yearsActiveEnd: 2026, record: '13-1-0', wins: 13, losses: 1, draws: 0, birthDate: '1999-12-28', koTko: 5, submissions: 5 },
  { name: 'Cory Sandhagen', nationality: 'USA', weightClass: 'Bantamweight', yearsActive: '2018-2026', yearsActiveStart: 2018, yearsActiveEnd: 2026, record: '18-7-0', wins: 18, losses: 7, draws: 0, birthDate: '1992-04-20', koTko: 8, submissions: 3 },
  { name: 'Kai Kara-France', nationality: 'New Zealand', weightClass: 'Flyweight', yearsActive: '2018-2025', yearsActiveStart: 2018, yearsActiveEnd: 2025, record: '25-12-0', wins: 25, losses: 12, draws: 0, birthDate: '1993-03-26', koTko: 12, submissions: 3 },
  { name: 'Daniel Cormier', nationality: 'USA', weightClass: 'Heavyweight', yearsActive: '2013-2020', yearsActiveStart: 2013, yearsActiveEnd: 2020, record: '22-3-0', wins: 22, losses: 3, draws: 0, birthDate: '1979-03-20', koTko: 10, submissions: 5 },
];

// Remove any duplicate entries
const seen = new Set<string>();
export const uniqueUfcFighters = ufcFighters.filter(f => {
  if (seen.has(f.name)) return false;
  seen.add(f.name);
  return true;
});

// Keep the published Daily sequence and saved puzzle indices stable as the search and Unlimited pool grows.
export const dailyUfcFighters = uniqueUfcFighters.slice(0, 90);
