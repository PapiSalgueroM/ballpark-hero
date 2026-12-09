export interface NhlOpeningContract {
  /** First calendar year of the last signed season. */
  endSeason: number;
  /** Real average annual cap hit in millions of US dollars. */
  capHit: number;
}

// Announced Edmonton opening deals for the 2026-27 season.
// https://www.nhl.com/news/connor-mcdavid-signs-2-year-deal-with-edmonton
// https://www.nhl.com/oilers/news/release-oilers-sign-draisaitl-to-eight-year-extension
// https://puckpedia.com/team/edmonton-oilers/draftpicks
// https://www.sportsnet.ca/nhl/article/oilers-sign-draisaitl-to-eight-year-deal-with-14m-aav/
export const NHL_OPENING_CONTRACTS: Readonly<Partial<Record<string, NhlOpeningContract>>> = {
  'EDM|Connor McDavid|C': { endSeason: 2027, capHit: 12.5 },
  'EDM|Leon Draisaitl|C': { endSeason: 2032, capHit: 14 },
};
