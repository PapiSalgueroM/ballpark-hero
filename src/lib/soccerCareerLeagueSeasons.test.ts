import { describe, expect, it } from "vitest";
import { clubLedgerSeason, ledgerLeague, leagueInYear, leagueSizeFor, LIST_SEASON, seasonSpan } from "./soccerCareerLeague";
import { CAREER_LEAGUE_SEASONS } from "../data/careerLeagueSeasons";
import { CAREER_CLUB_POOL } from "../data/soccerCareerClubPool";
import { adjustClubsForYear } from "./careerEras";

/* Round 1037: the league a club was in, season by season. Every fact below
   is one the Round 1036 ledgers hold (scripts/data/leagueSeasons/). */
const club = (name: string, league: string) => ({ name, league });

describe("leagueInYear", () => {
  it("answers the ledgers before LIST_SEASON, under the name the league carried that season", () => {
    expect(leagueInYear(club("West Ham", "Championship"), 2010)).toBe("Premier League");
    expect(leagueInYear(club("West Ham", "Championship"), 2011)).toBe("Championship");
    expect(leagueInYear(club("West Ham", "Championship"), 2012)).toBe("Premier League");
    expect(leagueInYear(club("Man City", "Premier League"), 1990)).toBe("First Division");
    expect(leagueInYear(club("Man City", "Premier League"), 1997)).toBe("First Division");
    expect(leagueInYear(club("Wolves", "Championship"), 2004)).toBe("Championship");
    expect(leagueInYear(club("Hertha Berlin", "2. Bundesliga"), 2011)).toBe("Bundesliga");
    expect(leagueInYear(club("Nantes", "Ligue 2"), 2024)).toBe("Ligue 1");
  });
  it("names no league in a season the club was in none of the six", () => {
    expect(leagueInYear(club("Man City", "Premier League"), 1998)).toBeNull();
    expect(leagueInYear(club("Juventus", "Serie A"), 2006)).toBeNull();
    expect(leagueInYear(club("Hertha Berlin", "2. Bundesliga"), 2012)).toBeNull();
    expect(leagueInYear(club("Ajax", "Eredivisie"), 2010)).toBeNull();
    expect(leagueInYear(club("Boca Juniors", "Liga Profesional"), 2025)).toBeNull();
  });
  it("names nothing for a season the ledgers do not reach", () => {
    expect(leagueInYear(club("Arsenal", "Premier League"), 1988)).toBeNull();
    expect(leagueInYear(club("Arsenal", "Premier League"), 1989)).toBe("First Division");
  });
  it("keeps the 1989 Spanish field and distinguishes the two Málaga clubs", () => {
    const entry = ledgerLeague("La Liga", 1989)!;
    expect(entry.clubs.length + entry.others.length).toBe(20);
    expect(entry.clubs).toEqual(expect.arrayContaining(["Barcelona", "Real Madrid"]));
    expect(clubLedgerSeason("Club Deportivo Málaga", 1989)).toMatchObject({ key: "La Liga", size: 20 });
    expect(clubLedgerSeason("Málaga CF", 1989)).toBeNull();
    for (const year of [1990, 1991, 1993, 1994]) {
      expect(leagueInYear(club("Barcelona", "La Liga"), year)).toBe("La Liga");
      expect(leagueInYear(club("Real Madrid", "La Liga"), year)).toBe("La Liga");
    }
  });
  it("keeps today's label from LIST_SEASON on, exactly as before", () => {
    expect(LIST_SEASON).toBe(2026);
    expect(leagueInYear(club("West Ham", "Championship"), 2026)).toBe("Championship");
    expect(leagueInYear(club("Ajax", "Eredivisie"), 2031)).toBe("Eredivisie");
    expect(leagueInYear(club("Arsenal", "Premier League"), 2026)).toBe("Premier League");
  });
  it("finds a club under the market's spelling", () => {
    expect(leagueInYear(club("Manchester City", "Premier League"), 1999)).toBe("First Division");
    expect(clubLedgerSeason("Hertha BSC", 2011)?.key).toBe("Bundesliga");
  });
  it.each([[1991, 18], [1993, 18], [1994, 18], [1995, 18], [2022, 20], [2025, 20]])(
    "links both Cremonese spellings to the same verified Serie A member in %i", (year, size) => {
      const league = ledgerLeague("Serie A", year)!;
      expect(league.clubs.filter(name => name === "Cremonese")).toEqual(["Cremonese"]);
      expect(league.others).not.toContain("cremonese");
      expect(league.clubs.length + league.others.length).toBe(size);
      for (const spelling of ["Cremonese", "US Cremonese"]) {
        expect(clubLedgerSeason(spelling, year)).toMatchObject({ key: "Serie A", canon: "Cremonese", size });
      }
    },
  );
  it("keeps the Cremonese admission and the current Serie B list separate from historical membership", () => {
    const cremonese = CAREER_CLUB_POOL.find(row => row.id === "cm-cremonese")!;
    expect(cremonese).toMatchObject({ name: "Cremonese", league: "Serie B" });
    for (const year of [1990, 1992, 1996, 2021, 2023, 2024]) expect(leagueInYear(cremonese, year)).toBeNull();
    expect(adjustClubsForYear([cremonese], 2025)).toEqual([]);
    expect(clubLedgerSeason(cremonese.name, 2026)).toBeNull();
    expect(leagueInYear(cremonese, 2026)).toBe("Serie B");
    expect(adjustClubsForYear([cremonese], 2026)).toEqual([cremonese]);
  });
  it.each([2017, 2020])("links Benevento Calcio to its single Serie A place in %i", year => {
    const member = ledgerLeague("Serie A", year)!;
    expect(member.clubs.filter(name => name === "Benevento")).toEqual(["Benevento"]);
    expect(member.others).not.toContain("benevento");
    expect(member.clubs.length + member.others.length).toBe(20);
    expect(clubLedgerSeason("Benevento", year)).toMatchObject({ key: "Serie A", canon: "Benevento", size: 20 });
    expect(clubLedgerSeason("Benevento Calcio", year)).toMatchObject({ key: "Serie A", canon: "Benevento", size: 20 });
  });
  it("keeps Benevento in the current pool and outside the other historical Serie A editions", () => {
    const benevento = CAREER_CLUB_POOL.find(row => row.id === "cm-benevento")!;
    expect(benevento).toMatchObject({ name: "Benevento", league: "Serie B" });
    for (const year of [2016, 2018, 2019, 2021, 2025]) expect(leagueInYear(benevento, year)).toBeNull();
    expect(adjustClubsForYear([benevento], 2020)).toEqual([]);
    expect(clubLedgerSeason(benevento.name, 2026)).toBeNull();
    expect(leagueInYear(benevento, 2026)).toBe("Serie B");
    expect(adjustClubsForYear([benevento], 2026)).toEqual([benevento]);
  });
  it.each([1997, 1998, 2002, 2003, 2005, 2006, 2007, 2014, 2015, 2016, 2018, 2021, 2022, 2023, 2024])(
    "links Empoli from each verified Serie A edition in %i", year => {
      const league = ledgerLeague("Serie A", year)!;
      expect(league.clubs.filter(name => name === "Empoli")).toEqual(["Empoli"]);
      expect(league.others).not.toContain("empoli");
      expect(league.clubs.length + league.others.length).toBe(year < 2004 ? 18 : 20);
      for (const spelling of ["Empoli", "Empoli FC", "FC Empoli"]) {
        expect(clubLedgerSeason(spelling, year)).toMatchObject({ key: "Serie A", canon: "Empoli" });
      }
    },
  );
  it("keeps Empoli's 2026 pool admission separate from historical Serie A membership", () => {
    const empoli = CAREER_CLUB_POOL.find(row => row.id === "cm-empoli")!;
    expect(empoli).toMatchObject({ name: "Empoli", league: "Serie B" });
    for (const year of [1996, 1999, 2004, 2008, 2013, 2017, 2019, 2020, 2025]) expect(leagueInYear(empoli, year)).toBeNull();
    expect(adjustClubsForYear([empoli], 2024)).toEqual([]);
    expect(clubLedgerSeason(empoli.name, 2026)).toBeNull();
    expect(leagueInYear(empoli, 2026)).toBe("Serie B");
    expect(adjustClubsForYear([empoli], 2026)).toEqual([empoli]);
  });
  it.each([
    1990, 1991, 1992, 1993, 1994, 1995, 1996, 1997, 1998, 1999, 2001, 2002, 2003,
    2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024,
  ])("links Montpellier's historical names to one verified place in %i", year => {
    const league = ledgerLeague("Ligue 1", year)!;
    expect(league.clubs.filter(name => name === "Montpellier")).toEqual(["Montpellier"]);
    expect(league.others.flatMap(names => names.split("|"))).not.toContain("montpellier");
    expect(league.clubs.length + league.others.length).toBe(league.size);
    for (const spelling of ["Montpellier", "Montpellier HSC", "Montpellier Hérault SC", "Montpellier-Hérault SC"]) {
      expect(clubLedgerSeason(spelling, year)).toMatchObject({ key: "Ligue 1", canon: "Montpellier" });
    }
  });
  it("holds Montpellier's 2026 admission, historical gaps and separate clubs", () => {
    const montpellier = CAREER_CLUB_POOL.find(row => row.id === "cm-montpellier")!;
    expect(montpellier).toMatchObject({ name: "Montpellier", league: "Ligue 2" });
    for (const year of [1989, 2000, 2004, 2005, 2006, 2007, 2008, 2025, 2026]) {
      for (const spelling of ["Montpellier", "Montpellier HSC", "Montpellier Hérault SC"]) {
        expect(clubLedgerSeason(spelling, year)).toBeNull();
      }
    }
    for (const name of ["Montpellier Hérault B", "Montpellier Arceaux", "Montpellier PSC"]) {
      expect(clubLedgerSeason(name, 1999)).toBeNull();
    }
    expect(adjustClubsForYear([montpellier], 2024)).toEqual([]);
    expect(leagueInYear(montpellier, 2026)).toBe("Ligue 2");
    expect(adjustClubsForYear([montpellier], 2026)).toEqual([montpellier]);
  });
  it.each([
    { club: "Sampdoria", poolId: "cm-sampdoria", league: "Serie A", current: "Serie B", aliases: ["Sampdoria", "UC Sampdoria", "US Sampdoria"],
      years: [1990, 1991, 1992, 1993, 1994, 1995, 1996, 1997, 1998, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022],
      gaps: [1999, 2000, 2001, 2002, 2011, 2023, 2024, 2025], excluded: ["Andrea Doria", "Sampierdarenese", "AC Liguria", "Sampdoria B"] },
    { club: "Metz", poolId: "cm-metz", league: "Ligue 1", current: "Ligue 2", aliases: ["Metz", "FC Metz"],
      years: [1990, 1991, 1992, 1993, 1994, 1995, 1996, 1997, 1998, 1999, 2000, 2001, 2003, 2004, 2005, 2007, 2014, 2016, 2017, 2019, 2020, 2021, 2023, 2025],
      gaps: [2002, 2006, 2008, 2009, 2010, 2011, 2012, 2013, 2015, 2018, 2022, 2024], excluded: ["CA Messin", "AS Messine", "FC Metz B", "FC Metz II", "FC Metz Féminines"] },
    { club: "Saint-Etienne", poolId: "cm-saint-etienne", league: "Ligue 1", current: "Ligue 2", aliases: ["Saint-Etienne", "AS Saint-Étienne", "St Etienne", "ST.ETIENNE"],
      years: [1990, 1991, 1992, 1993, 1994, 1995, 1999, 2000, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2024],
      gaps: [1996, 1997, 1998, 2001, 2002, 2003, 2022, 2023, 2025], excluded: ["AS Stéphanoise", "Stade Forézien", "AS Saint-Étienne B"] },
    { club: "Guingamp", poolId: "cm-guingamp", league: "Ligue 1", current: "Ligue 2", aliases: ["Guingamp", "En Avant Guingamp"],
      years: [1995, 1996, 1997, 2000, 2001, 2002, 2003, 2013, 2014, 2015, 2016, 2017, 2018],
      gaps: [1990, 1991, 1992, 1993, 1994, 1998, 1999, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
      excluded: ["En Avant Guingamp B", "En Avant Guingamp Féminines"] },
    { club: "Palermo", poolId: "cm-palermo", league: "Serie A", current: "Serie B", aliases: ["Palermo", "US Palermo", "US Città di Palermo"],
      years: [2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2014, 2015, 2016],
      gaps: [1990, 1991, 1992, 1993, 1994, 1995, 1996, 1997, 1998, 1999, 2000, 2001, 2002, 2003, 2013, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
      excluded: ["Palermo B", "Palermo Primavera", "Vigor Palermo", "Juventina Palermo"] },
    { club: "Sochaux", poolId: "cm-sochaux", league: "Ligue 1", current: "Ligue 2", aliases: ["Sochaux", "FC Sochaux", "FC Sochaux-Montbéliard"],
      years: [1990, 1991, 1992, 1993, 1994, 1998, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013],
      gaps: [1995, 1996, 1997, 1999, 2000, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
      excluded: ["AS Montbéliard", "Sochaux II", "FC Sochaux-Montbéliard B", "FC Sochaux Féminines"] },
    { club: "Nancy", poolId: "cm-nancy", league: "Ligue 1", current: "Ligue 2", aliases: ["Nancy", "AS Nancy-Lorraine", "AS Nancy Lorraine"],
      years: [1990, 1991, 1996, 1998, 1999, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2016],
      gaps: [1995, 1997, 2004, 2013, 2017, 2025], excluded: ["AS Nancy-Lorraine B", "Nancy-Lorraine Féminines"] },
    { club: "Grenoble", poolId: "cm-grenoble", league: "Ligue 1", current: "Ligue 2", aliases: ["Grenoble", "Grenoble Foot 38"],
      years: [2008, 2009], gaps: [1997, 2007, 2010, 2025], excluded: ["Grenoble Foot 38 B", "Norcap Grenoble"] },
    { club: "Boulogne", poolId: "cm-boulogne", league: "Ligue 1", current: "Ligue 2",
      aliases: ["Boulogne", "US Boulogne-sur-mer CO", "U.S. Boulogne Cote d'Opale"],
      years: [2009], gaps: [1997, 2008, 2010, 2025], excluded: ["US Boulogne-sur-mer CO B", "Boulogne-Billancourt"] },
    { club: "Dijon", poolId: "cm-dijon", league: "Ligue 1", current: "Ligue 2", aliases: ["Dijon", "Dijon FCO"],
      years: [2011, 2016, 2017, 2018, 2019, 2020], gaps: [1997, 2010, 2012, 2015, 2021, 2025],
      excluded: ["Cercle Dijon", "Dijon FCO B", "Dijon FCO Féminines"] },
    { club: "Reims", poolId: "cm-reims", league: "Ligue 1", current: "Ligue 2", aliases: ["Reims", "Stade de Reims"],
      years: [2012, 2013, 2014, 2015, 2018, 2019, 2020, 2021, 2022, 2023, 2024], gaps: [1991, 2011, 2016, 2017, 2025],
      excluded: ["Reims Sainte-Anne", "Stade de Reims B", "Stade de Reims Féminines"] },
    { club: "Ascoli", poolId: "cm-ascoli", league: "Serie A", current: "Serie B", aliases: ["Ascoli", "Ascoli Calcio"],
      years: [1991, 2005, 2006], gaps: [1990, 1992, 2004, 2007, 2025], excluded: ["Ascoli B", "Monticelli"] },
    { club: "Cesena", poolId: "cm-cesena", league: "Serie A", current: "Serie B", aliases: ["Cesena", "AC Cesena"],
      years: [1990, 2010, 2011, 2014], gaps: [1991, 2009, 2012, 2013, 2015, 2025], excluded: ["Romagna Centro", "Cesena Primavera"] },
    { club: "Modena", poolId: "cm-modena", league: "Serie A", current: "Serie B", aliases: ["Modena", "Modena FC"],
      years: [2002, 2003], gaps: [1990, 2001, 2004, 2025], excluded: ["Modena B", "Modena Primavera"] },
    { club: "Padova", poolId: "cm-padova", league: "Serie A", current: "Serie B", aliases: ["Padova", "Calcio Padova"],
      years: [1994, 1995], gaps: [1990, 1993, 1996, 2025], excluded: ["Padova B", "Padova Primavera"] },
    { club: "Pisa", poolId: "cm-pisa", league: "Serie A", current: "Serie B", aliases: ["Pisa", "Pisa SC", "AC Pisa 1909"],
      years: [1990, 2025], gaps: [1991, 2024], excluded: ["Pisa B", "Pisa Primavera"] },
    { club: "Verona", poolId: "cm-verona", league: "Serie A", current: "Serie B", aliases: ["Verona", "Hellas Verona", "Hellas Verona FC"],
      years: [1991, 1996, 1999, 2000, 2001, 2013, 2014, 2015, 2017, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
      gaps: [1990, 1992, 1993, 1994, 1995, 1997, 1998, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2016, 2018],
      excluded: ["Hellas Verona B", "Virtus Verona"] },
  ])("links $club only in its verified historical top-flight editions", ({ club, poolId, league, current, aliases, years, gaps, excluded }) => {
    for (const year of years) {
      const edition = ledgerLeague(league, year)!;
      expect(edition.clubs.filter(name => name === club)).toEqual([club]);
      expect(edition.clubs.length + edition.others.length).toBe(edition.size);
      for (const alias of aliases) expect(clubLedgerSeason(alias, year)).toMatchObject({ key: league, canon: club });
    }
    for (const alias of aliases) for (const year of [1989, ...gaps, 2026]) expect(clubLedgerSeason(alias, year)).toBeNull();
    for (const other of excluded) expect(clubLedgerSeason(other, years.at(-1)!)).toBeNull();
    const listed = CAREER_CLUB_POOL.find(row => row.id === poolId)!;
    expect(listed).toMatchObject({ name: club, league: current });
    expect(adjustClubsForYear([listed], 2025)).toEqual([]);
    expect(adjustClubsForYear([listed], 2026)).toEqual([listed]);
    expect(leagueInYear(listed, 2026)).toBe(current);
  });
  it("keeps all seventeen Chievo editions as their own unnamed Serie A membership", () => {
    for (const year of [2001, 2002, 2003, 2004, 2005, 2006, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018]) {
      expect(clubLedgerSeason("AC Chievo Verona", year)).toMatchObject({ key: "Serie A", canon: null });
      expect(ledgerLeague("Serie A", year)?.others).toContain("chievo verona");
    }
    for (const year of [2001, 2013, 2014, 2015, 2017]) {
      expect(clubLedgerSeason("Hellas Verona", year)).toMatchObject({ key: "Serie A", canon: "Verona" });
      expect(ledgerLeague("Serie A", year)?.clubs.filter(name => name === "Verona")).toEqual(["Verona"]);
    }
    expect(clubLedgerSeason("Hellas Verona", 2002)).toBeNull();
    expect(clubLedgerSeason("AC Chievo Verona", 2019)).toBeNull();
  });
  it.each([1995, 1996, 1997, 1998, 2000])("does not assign the current Vicenza profile to the unnamed %i entry", year => {
    const listed = CAREER_CLUB_POOL.find(row => row.id === "cm-vicenza")!;
    const edition = ledgerLeague("Serie A", year)!;
    expect(edition.others).toContain("vicenza");
    expect(edition.clubs.length + edition.others.length).toBe(18);
    expect(adjustClubsForYear([listed], year)).toEqual([]);
    expect(leagueInYear(listed, year)).toBeNull();
    expect(clubLedgerSeason(listed.name, year)).toBeNull();
    expect(leagueInYear(listed, 2026)).toBe("Serie B");
  });
});

describe("clubLedgerSeason and ledgerLeague", () => {
  it("carry the season's key, name, verified size and known clubs", () => {
    const s = clubLedgerSeason("Man City", 1997);
    expect(s && [s.key, s.name, s.size]).toEqual(["Championship", "First Division", 24]);
    expect(s?.clubs).toContain("Man City");
    expect(ledgerLeague("Premier League", 1991)?.size).toBe(22);
    expect(ledgerLeague("Premier League", 2026)).toBeNull();
    expect(ledgerLeague("Eredivisie", 2010)).toBeNull();
  });
  it("hold every club the ledgers name, in exactly one league a season", () => {
    const wrong: string[] = [];
    let checked = 0;
    for (const [key, years] of Object.entries(CAREER_LEAGUE_SEASONS)) {
      for (const [y, season] of Object.entries(years)) {
        if (season.clubs.length > season.size) wrong.push(`${key} ${y}: more names than places`);
        for (const name of season.clubs) {
          checked += 1;
          const got = clubLedgerSeason(name, Number(y))?.key;
          if (got !== key) wrong.push(`${name} ${y}: ${got} for ${key}`);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(checked).toBeGreaterThan(1000);
  });
  it("size every ledger season from the ledger", () => {
    expect(leagueSizeFor("Championship", 1995)).toBe(24);
    /* Round 1100: from 2026-27 the Championship's 24 is a playing size too */
    expect(leagueSizeFor("Championship", 2026)).toBe(24);
    expect(leagueSizeFor("Championship", 2026, true)).toBe(24);
  });
});

describe("seasonSpan", () => {
  it("prints a season the way the ledgers do", () => {
    expect(seasonSpan(2009)).toBe("2009-10");
    expect(seasonSpan(1999)).toBe("1999-00");
  });
});
