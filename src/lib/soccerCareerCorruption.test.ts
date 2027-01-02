import { describe, expect, it } from "vitest";
import type { CareerState } from "./soccerCareerEngine";
import {
  corruptionSeizure, declinesShadyOffers, discloseOffFieldIncome, disclosureQuote,
  getCorruptionEvents, setShadyOfferFilter,
} from "./soccerCareerCorruption";

const player = (patch: Partial<CareerState> = {}) => ({
  phase: "playing", age: 25, position: "CM", events: [], netWorth: 10,
  seasons: [{ type: "playing" }, { type: "playing" }, { type: "playing" }],
  integrityBonus: 0, popularity: 55, overall: 78, ...patch,
} as CareerState);
const cards = (s: CareerState) => getCorruptionEvents(s).map(e => e.id);

describe("off-field choices", () => {
  it("leaves old saves alone and declines new offers without wiping past decisions", () => {
    const original = player({ lifeFlags: { syndicate: 1 } });
    expect(declinesShadyOffers(original)).toBe(false);
    expect(cards(original)).toContain(330);
    const saved = JSON.parse(JSON.stringify(setShadyOfferFilter(original, true)));
    expect(cards(saved)).not.toContain(330);
    expect(cards(saved)).toContain(301);
    expect(cards(setShadyOfferFilter(saved, false))).toContain(330);
    expect(original.lifeFlags).toEqual({ syndicate: 1 });
  });

  it("allows even the smallest envelope to be declared once before advancing", () => {
    const s = player({ dirtyMoney: 0.4, corruptionHeat: 100 });
    const next = discloseOffFieldIncome(s);
    expect(next).toMatchObject({ dirtyMoney: 0, corruptionHeat: 65, netWorth: 10.18 });
    expect(discloseOffFieldIncome(next)).toBe(next);
    expect(s.dirtyMoney).toBe(0.4);
    expect(disclosureQuote({ ...s, phase: "random_events" })).toBeNull();
  });

  it("offers a quoted settlement for high heat without hidden cash", () => {
    const next = discloseOffFieldIncome(player({ corruptionHeat: 90 }));
    expect(next).toMatchObject({ netWorth: 9.5, corruptionHeat: 55 });
    expect(discloseOffFieldIncome(next)).toBe(next);
  });

  it("pays the stated business proceeds or amnesty without extra charges", () => {
    const choose = (id: number) => {
      const s = player({ dirtyMoney: 4, corruptionHeat: 56 });
      return getCorruptionEvents(s).find(e => e.id === id)!.choices[0].apply(s);
    };
    expect(choose(315)).toMatchObject({ netWorth: 12.8, dirtyMoney: 0, corruptionHeat: 68 });
    expect(choose(325)).toMatchObject({ netWorth: 12.4, dirtyMoney: 0, corruptionHeat: 5 });
  });

  it("seizes each balance only once and leaves debts alone", () => {
    const s = player({ dirtyMoney: 40 });
    expect(corruptionSeizure(s, "raid")).toEqual({ netWorth: 8, dirtyMoney: 20, confiscated: 22 });
    expect(corruptionSeizure(s, "conviction")).toEqual({ netWorth: 7, dirtyMoney: 0, confiscated: 43 });
    for (const outcome of ["raid", "conviction"] as const) {
      expect(corruptionSeizure(player({ netWorth: -3 }), outcome).netWorth).toBe(-3);
    }
  });
});
