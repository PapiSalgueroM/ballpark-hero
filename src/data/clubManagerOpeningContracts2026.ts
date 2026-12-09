export interface OpeningContract2026 {
  readonly ownerClub: string;
  readonly endSummerYear: number;
  readonly exactEndDate?: string;
  readonly reportedExtensionYears?: number;
  readonly reportedExtensionHolder?: 'club';
}

// Verified terms in the September 2026 opening squads, keyed by CMPlayer.id.
// Receipts and date precision are in docs/audits/SOCCER-OPENING-CONTRACTS-2026-12-09.md.
export const OPENING_CONTRACTS_2026: Readonly<Partial<Record<string, OpeningContract2026>>> = {
  'p-martin-odegaard': { ownerClub: 'Arsenal', endSummerYear: 2028 },
  'p-eberechi-eze': { ownerClub: 'Arsenal', endSummerYear: 2029, reportedExtensionYears: 1 },
  'p-myles-lewis-skelly': { ownerClub: 'Arsenal', endSummerYear: 2030 },
  'p-declan-rice': { ownerClub: 'Arsenal', endSummerYear: 2028, reportedExtensionYears: 1, reportedExtensionHolder: 'club' },
  'p-noni-madueke': { ownerClub: 'Arsenal', endSummerYear: 2030 },
  'p-viktor-gyokeres': { ownerClub: 'Arsenal', endSummerYear: 2030 },
  'p-martin-zubimendi': { ownerClub: 'Arsenal', endSummerYear: 2030 },
  'p-kai-havertz': { ownerClub: 'Arsenal', endSummerYear: 2028 },
  'p-william-saliba': { ownerClub: 'Arsenal', endSummerYear: 2030 },
  'p-gabriel': { ownerClub: 'Arsenal', endSummerYear: 2029 },
  'p-piero-hincapie': { ownerClub: 'Arsenal', endSummerYear: 2031 },
  'p-jurrien-timber': { ownerClub: 'Arsenal', endSummerYear: 2028 },
  'p-david-raya': { ownerClub: 'Arsenal', endSummerYear: 2028 },

  'p-erling-haaland': { ownerClub: 'Manchester City', endSummerYear: 2034 },
  'p-phil-foden': { ownerClub: 'Manchester City', endSummerYear: 2030, reportedExtensionYears: 1 },
  'p-allan': { ownerClub: 'Manchester City', endSummerYear: 2031 },
  'p-josko-gvardiol': { ownerClub: 'Manchester City', endSummerYear: 2031 },
  'p-ruben-dias': { ownerClub: 'Manchester City', endSummerYear: 2029 },
  'p-marc-guehi': { ownerClub: 'Manchester City', endSummerYear: 2031 },
  'p-rayan-cherki': { ownerClub: 'Manchester City', endSummerYear: 2030 },
  'p-antoine-semenyo': { ownerClub: 'Manchester City', endSummerYear: 2031 },
  'p-enzo-fernandez': { ownerClub: 'Manchester City', endSummerYear: 2031 },
  'p-ayyoub-bouaddi': { ownerClub: 'Manchester City', endSummerYear: 2031 },
  'p-jeremy-doku': { ownerClub: 'Manchester City', endSummerYear: 2031 },
  'p-abdukodir-khusanov': { ownerClub: 'Manchester City', endSummerYear: 2031 },
  'p-iliman-ndiaye': { ownerClub: 'Manchester City', endSummerYear: 2031 },

  'p-florian-wirtz': { ownerClub: 'Liverpool', endSummerYear: 2030 },
  'p-alexander-isak': { ownerClub: 'Liverpool', endSummerYear: 2031 },
  'p-hugo-ekitike': { ownerClub: 'Liverpool', endSummerYear: 2031 },
  'p-bradley-barcola': { ownerClub: 'Liverpool', endSummerYear: 2031 },
  'p-virgil-van-dijk': { ownerClub: 'Liverpool', endSummerYear: 2027 },
  'p-conor-bradley': { ownerClub: 'Liverpool', endSummerYear: 2029 },
  'p-cody-gakpo': { ownerClub: 'Liverpool', endSummerYear: 2030 },
  'p-giovanni-leoni': { ownerClub: 'Liverpool', endSummerYear: 2031 },
  'p-jeremie-frimpong': { ownerClub: 'Liverpool', endSummerYear: 2030 },
  'p-jeremy-jacquet': { ownerClub: 'Liverpool', endSummerYear: 2031, reportedExtensionYears: 1 },
};

// The roster bake has his Liverpool playing registration. Barcelona owns the contract.
// Purchase terms are reported in real euros and must stay separate from game finances.
export const OPENING_2026_ARAUJO_LOAN = {
  playerId: 'p-ronald-araujo',
  ownerClub: 'Barcelona',
  borrowerClub: 'Liverpool',
  endSummerYear: 2031,
  exactEndDate: '2031-06-30',
  loanEndDate: '2027-06-30',
  reportedPurchaseOption: { currency: 'EUR', amount: 55_000_000 },
} as const satisfies OpeningContract2026 & {
  readonly playerId: string;
  readonly borrowerClub: string;
  readonly loanEndDate: string;
  readonly reportedPurchaseOption: { readonly currency: 'EUR'; readonly amount: number };
};
