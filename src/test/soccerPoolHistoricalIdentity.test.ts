import { describe, expect, it } from "vitest";
import { CAREER_POOL_SINCE } from "../data/soccerCareerClubPool";
import { CAREER_LEAGUE_SEASONS } from "../data/careerLeagueSeasons";
import { clubLedgerSeason, leagueInYear, leagueKeyInYear, LIST_SEASON } from "../lib/soccerCareerLeague";

describe("Historical membership of newly added clubs", () => {
  it("requires a verified club name for every season before a profile enters the pool", () => {
    const failures: string[] = [];
    let named = 0;
    for (const [club, since] of Object.entries(CAREER_POOL_SINCE)) {
      for (let year = 1990; year < Math.min(since, LIST_SEASON); year++) {
        const expected = Object.entries(CAREER_LEAGUE_SEASONS)
          .filter(([, seasons]) => seasons[year]?.clubs.includes(club));
        const member = clubLedgerSeason(club, year);
        if (expected.length) named++;
        if (expected.length > 1 || (expected.length === 0
          ? member !== null
          : member?.key !== expected[0][0] || member.canon !== club)) {
          failures.push(`${club} ${year}`);
        }
      }
    }
    expect(failures).toEqual([]);
    expect(named).toBeGreaterThanOrEqual(731);
  });

  it("keeps unassigned Italian and French ledger entries separate from current profiles", () => {
    for (const [name, league, year] of [
      ["Cremonese", "Serie B", 1991], ["Verona", "Serie B", 1996],
      ["Metz", "Ligue 2", 2025], ["Nancy", "Ligue 2", 1990],
    ] as const) {
      const club = { name, league };
      expect(clubLedgerSeason(name, year)).toBeNull();
      expect(leagueInYear(club, year)).toBeNull();
      expect(leagueKeyInYear(club, year)).toBeNull();
      expect(leagueInYear(club, 2026)).toBe(league);
    }
  });

  it("retains explicitly named members and distinct historical identities", () => {
    expect(clubLedgerSeason("Lazio", 1990)?.canon).toBe("Lazio");
    expect(clubLedgerSeason("Girona", 2017)?.canon).toBe("Girona");
    expect(clubLedgerSeason("Real Burgos", 1990)).toMatchObject({ key: "La Liga", canon: null });
    expect(clubLedgerSeason("Luton Town", 2023)).toMatchObject({ key: "Premier League", canon: null });
  });
});
