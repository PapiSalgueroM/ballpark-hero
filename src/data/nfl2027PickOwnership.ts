/* NFL opening draft rights checked through December 4, 2026. The evidence and outstanding
   conditions are in docs/NFL-2027-PICK-OWNERSHIP.md. Team abbreviations match FO_TEAMS. */
export const NFL_2027_PICK_CUTOFF = "2026-12-04";

// [round, original club, current club]. Unlisted regular selections stay with the original club.
export const NFL_2027_FIXED_TRANSFERS = [
  [1, "CHI", "TEN"],
  [1, "IND", "NYJ"],
  [1, "JAX", "PHI"],
  [1, "LA", "CLE"],
  [2, "BUF", "TEN"],
  [2, "HOU", "ARI"],
  [2, "JAX", "ATL"],
  [3, "DAL", "PIT"],
  [3, "LA", "KC"],
  [3, "MIN", "LV"],
  [3, "PHI", "MIN"],
  [3, "SEA", "IND"],
  [4, "BAL", "ARI"],
  [4, "CHI", "TEN"],
  [4, "DAL", "GB"],
  [4, "KC", "IND"],
  [4, "MIN", "CAR"],
  [4, "NYG", "CLE"],
  [4, "PIT", "DAL"],
  [4, "SEA", "CLE"],
  [4, "SF", "IND"],
  [5, "ARI", "BAL"],
  [5, "ATL", "CHI"],
  [5, "BAL", "PHI"],
  [5, "CAR", "MIN"],
  [5, "DAL", "PIT"],
  [5, "HOU", "CLE"],
  [5, "KC", "IND"],
  [5, "NYG", "MIN"],
  [5, "PIT", "MIA"],
  [5, "TEN", "BUF"],
  [6, "ARI", "HOU"],
  [6, "ATL", "KC"],
  [6, "BAL", "IND"],
  [6, "CLE", "HOU"],
  [6, "DAL", "PIT"],
  [6, "HOU", "NE"],
  [6, "IND", "BUF"],
  [6, "JAX", "NYG"],
  [6, "LAC", "NO"],
  [6, "NO", "NE"],
  [6, "NYJ", "MIN"],
  [6, "SEA", "LAC"],
  [6, "SF", "NYJ"],
  [7, "BAL", "CAR"],
  [7, "BUF", "KC"],
  [7, "HOU", "CLE"],
  [7, "LAC", "DET"],
  [7, "LA", "LAC"],
  [7, "LV", "BUF"],
  [7, "MIA", "PIT"],
  [7, "NE", "DAL"],
  [7, "NO", "DEN"],
  [7, "NYG", "MIA"],
  [7, "PHI", "NE"],
  [7, "SF", "ARI"],
] as const;

// The smaller slot number goes to the Jets. Dallas keeps the other pick.
export const NFL_2027_LINKED_FIRST_ROUND = {
  originalTeams: ["DAL", "GB"],
  earlierOwner: "NYJ",
  laterOwner: "DAL",
} as const;

export const NFL_2027_LINKED_PICKS = [
  { round: 1, ...NFL_2027_LINKED_FIRST_ROUND },
  { round: 5, originalTeams: ["CHI", "NE"], earlierOwner: "PHI", laterOwner: "NE" },
  { round: 6, originalTeams: ["GB", "PHI"], earlierOwner: "NYJ", laterOwner: "GB" },
] as const;

// [round, original club, reason, last documented holder when it differs from the origin].
// The last documented holder is a simulation fallback, and these rights stay provisional.
export const NFL_2027_PENDING_PICKS = [
  [6, "KC", "Raiders rights depend on the earlier Nnadi trade condition.", undefined],
  [7, "ATL", "Seattle's claim depends on the Jerrell trade condition.", undefined],
  [7, "DAL", "Philadelphia sent Baltimore an unidentified seventh.", "PHI"],
  [7, "KC", "The original seventh in the Morris trade is unconfirmed.", "SF"],
  [7, "MIN", "May move again through the Nnadi or Morris trade.", "NYJ"],
  [7, "NYJ", "The Jets held two sevenths in the Carter trade.", undefined],
] as const;
