/* ─── Round 134: DoUKnowBall, inside DoUKnowBall ─────────────────────────────

   He asked for it by name: "And if u can play DoUKnowBall inside DoUKnowBall."

   So your player has the site on his phone, the same as everybody else, and
   between seasons he sits on the bus and plays three questions of it. The
   questions are not written by hand and they are not about real football
   trivia somebody typed in. They are generated from the save: what YOU did
   last season, and what the world model on this same phone says happened
   around you. Two consequences, both deliberate.

   One, it can never be wrong. Every answer is read straight off the same state
   the season summary and the sports feed read, so the quiz cannot claim a
   striker won a league he did not win, which is the rule the phone's feed has
   lived by since Round 130.

   Two, it costs nothing to store. There is no question bank in the save and no
   question bank in the bundle. Three questions are built the moment you open
   the app and thrown away when you close it. The only thing that persists is
   which season you last played and your best score, which is two numbers in
   MoneyState.

   A perfect round pays pocket money and two points of morale, in soccerMoney.ts, and
   it is once a season, because the point of this is that it is a nice thing
   your player does on his phone, not a way to make a living.
*/

import type { CareerState, SeasonRecord } from "./soccerCareerEngine";
import { ensureMoney } from "./soccerMoney";
import { localizeMoneyGrouped } from "./soccerCurrency";
import type { WorldSeason } from "./soccerPhone";
import { phoneWorld } from "./soccerPhone";
import { LAST_REAL_YEAR, seasonHappened, seasonLabel } from "./soccerWorldTruth";

export interface ArcadeQuestion {
  /** What is being asked. */
  q: string;
  /** Four options, already shuffled. */
  options: string[];
  /** Index into options. */
  answer: number;
  /** Where the answer came from, shown after the tap. */
  source: string;
}

/* Own rng again, for the same reason everything else in this round has one:
   opening a quiz must not shift the world sim's Math.random stream. */
function nextSeed(s: number): number { return (s * 1664525 + 1013904223) >>> 0; }
class Rng {
  constructor(private s: number) { this.s = s >>> 0 || 1; }
  next(): number { this.s = nextSeed(this.s); return this.s / 4294967296; }
  int(lo: number, hi: number): number { return lo + Math.floor(this.next() * (hi - lo + 1)); }
}

function shuffle<T>(arr: T[], rng: Rng): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Build a question from a correct answer and three wrong ones. */
function build(q: string, right: string, wrong: string[], source: string, rng: Rng): ArcadeQuestion | null {
  const pool = wrong.filter(w => w && w !== right);
  const uniq = Array.from(new Set(pool));
  if (uniq.length < 3) return null;
  const options = shuffle([right, ...uniq.slice(0, 3)], rng);
  return { q, options, answer: options.indexOf(right), source };
}

/** Numbers near a true number, for a "how many" question. */
function nearNumbers(n: number, rng: Rng): string[] {
  const out = new Set<string>();
  let guard = 0;
  while (out.size < 6 && guard < 40) {
    guard += 1;
    const spread = Math.max(2, Math.round(n * 0.35));
    const v = n + rng.int(-spread, spread);
    if (v < 0 || v === n) continue;
    out.add(String(v));
  }
  return [...out];
}

/**
 * The phone opens a round only when there are three questions. Translation
 * uses the same shuffled choices and never advances the saved random stream.
 */
export function arcadeQuestions(s: CareerState, pt = false): ArcadeQuestion[] {
  const m = ensureMoney(s);
  const world = phoneWorld(s);
  /* Seeded off the money state and the season, so reopening the app in the
     same season shows the same three questions rather than rerolling until
     you get an easy one. */
  const year = s.seasons.length ? s.seasons[s.seasons.length - 1].year : 2020;
  const rng = new Rng((m.seed ^ (year * 2654435761)) >>> 0 || 3);
  const played = s.seasons.filter(x => x.type !== "youth" && x.type !== "manager" && x.type !== "retired");
  const rating = (n: number, digits = 1) => {
    const text = n.toFixed(digits);
    return pt ? text.replace(".", ",") : text;
  };
  const candidates: ArcadeQuestion[] = [];

  const last: SeasonRecord | undefined = played[played.length - 1];
  if (last) {
    if (last.apps > 0 && s.position !== "GK") {
      const q = build(
        pt ? `Quantos gols você marcou em ${last.year}?` : `How many goals did you score in ${last.year}?`,
        String(last.goals), nearNumbers(last.goals, rng),
        pt ? `${last.club} · ${last.goals} gols em ${last.apps} jogos.` : `You got ${last.goals} in ${last.apps} games for ${last.club}.`, rng,
      );
      if (q) candidates.push(q);
    }
    if (last.apps > 0) {
      const q = build(
        pt ? `Quantos jogos você disputou em ${last.year}?` : `How many games did you play in ${last.year}?`,
        String(last.apps), nearNumbers(last.apps, rng),
        pt ? `${last.club} · ${last.apps} jogos.` : `${last.apps} appearances for ${last.club}.`, rng,
      );
      if (q) candidates.push(q);
    }
    if (last.assists > 0) {
      const q = build(
        pt ? `Quantas assistências você deu em ${last.year}?` : `How many assists did you get in ${last.year}?`,
        String(last.assists), nearNumbers(last.assists, rng),
        pt ? `Assistências: ${last.assists}. Nota da temporada: ${rating(last.rating, 2)}.` : `${last.assists} of them, in a ${last.rating.toFixed(2)} rated season.`, rng,
      );
      if (q) candidates.push(q);
    }
  }

  if (played.length >= 4 && s.position !== "GK") {
    const best = played.slice().sort((a, b) => b.goals - a.goals)[0];
    // A shared record must never appear as a wrong answer. Skip this
    // question when the save cannot supply three other years with fewer goals.
    const lower = played.filter(x => x.goals < best.goals).map(x => String(x.year));
    const tied = played.some(x => x.year !== best.year && x.goals === best.goals);
    const prompt = tied
      ? (pt ? "Em qual destas temporadas você atingiu seu recorde de gols?" : "Which of these seasons tied your best in front of goal?")
      : (pt ? "Em qual temporada você marcou mais gols?" : "Which season was your best in front of goal?");
    const q = build(
      prompt, String(best.year), lower,
      pt ? `Seu recorde foi de ${best.goals} gols em ${best.year}.` : `${best.goals} goals in ${best.year}.`, rng,
    );
    if (q) candidates.push(q);
  }

  if (played.length >= 2) {
    const first = played[0];
    const q = build(
      pt ? "Por qual clube você jogou sua primeira temporada profissional?" : "Which club gave you your first professional season?",
      first.club, played.map(x => x.club).concat(s.currentClub),
      pt ? `${first.club}, em ${first.year}.` : `${first.club}, back in ${first.year}.`, rng,
    );
    if (q) candidates.push(q);
  }

  /* Round 1329: his own story, read off the saved rows only, so a career in a
     season that really happened (where the world asks nothing, below) still
     gets its three. The row is the latest season he played games in; when the
     last one was lost to injury, its goals and games are asked here instead. */
  const own = [...played].reverse().find(x => x.apps > 0);
  if (own) {
    if (own !== last) {
      if (s.position !== "GK") {
        const q = build(
          pt ? `Quantos gols você marcou em ${own.year}?` : `How many goals did you score in ${own.year}?`,
          String(own.goals), nearNumbers(own.goals, rng),
          pt ? `${own.club} · ${own.goals} gols em ${own.apps} jogos.` : `You got ${own.goals} in ${own.apps} games for ${own.club}.`, rng,
        );
        if (q) candidates.push(q);
      }
      const q = build(
        pt ? `Quantos jogos você disputou em ${own.year}?` : `How many games did you play in ${own.year}?`,
        String(own.apps), nearNumbers(own.apps, rng),
        pt ? `${own.club} · ${own.apps} jogos.` : `${own.apps} appearances for ${own.club}.`, rng,
      );
      if (q) candidates.push(q);
    }
    const sheets = own.cleanSheets ?? 0;
    if (sheets > 0) {
      const q = build(
        pt ? `Em quantos jogos você não sofreu gols em ${own.year}?` : `How many clean sheets did you keep in ${own.year}?`,
        String(sheets), nearNumbers(sheets, rng),
        pt ? `${own.club} · ${sheets} de ${own.apps} jogos sem sofrer gols.` : `${sheets} in ${own.apps} games for ${own.club}.`, rng,
      );
      if (q) candidates.push(q);
    }
    const months = (s.awards ?? []).filter(a => a.name === "Player of the Month" && a.year === own.year).length;
    if (months > 0) {
      const q = build(
        pt ? `Quantas vezes você foi eleito Jogador do Mês em ${own.year}?` : `How many Player of the Month awards did you win in ${own.year}?`,
        String(months), nearNumbers(months, rng),
        pt ? `Prêmios: ${months}. Nota da temporada: ${rating(own.rating)}.` : `${months}, in a ${own.rating.toFixed(1)} rated season.`, rng,
      );
      if (q) candidates.push(q);
    }
    const tenths = Math.round(own.rating * 10);
    if (tenths > 0) {
      const near: string[] = [];
      for (let guard = 0; guard < 40 && near.length < 6; guard += 1) {
        const v = tenths + rng.int(-8, 8);
        const label = rating(v / 10);
        if (v !== tenths && v >= 30 && v <= 100 && !near.includes(label)) near.push(label);
      }
      const q = build(
        pt ? `Qual foi sua nota na temporada de ${own.year}?` : `What was your season rating in ${own.year}?`,
        rating(tenths / 10), near,
        pt ? `${own.club} · Nota ${rating(tenths / 10)} em ${own.apps} jogos.` : `${(tenths / 10).toFixed(1)} over ${own.apps} games for ${own.club}.`, rng,
      );
      if (q) candidates.push(q);
    }
  }

  /* Round 1329: who won what in a season that really happened is a fact about
     the real world, which this phone cannot stand behind (soccerWorldTruth.ts),
     so the world is asked about only for a season still to come, the game's
     own; and a move or a goal tally only past the last real names year, so an
     old save whose 2028 world still holds a real man's move never asks about
     him. That is how the quiz stays never wrong. The two champion questions
     name the season in full (2026-27), so the first one asked never reads
     like a question about a final that really happened in 2026. */
  const w: WorldSeason | null = world;
  if (w && !seasonHappened(w.year)) {
    const leagueNames = Object.keys(w.leagues);
    if (w.ucl) {
      const others = Object.values(w.leagues);
      const q = build(
        pt ? `Qual clube foi campeão europeu em ${seasonLabel(w.year)}?` : `Who were champions of Europe in ${seasonLabel(w.year)}?`,
        w.ucl, others.filter(c => c !== w.ucl),
        pt ? `O título europeu ficou com ${w.ucl}.` : `${w.ucl} won it that season.`, rng,
      );
      if (q) candidates.push(q);
    }
    if (leagueNames.length >= 2) {
      const lg = leagueNames[rng.int(0, leagueNames.length - 1)];
      const champ = w.leagues[lg];
      const q = build(
        pt ? `Quem ganhou a liga ${lg} em ${seasonLabel(w.year)}?` : `Who won ${lg} in ${seasonLabel(w.year)}?`,
        champ, Object.values(w.leagues).filter(c => c !== champ).concat([w.ucl]),
        pt ? `O título ficou com ${champ}.` : `${champ} took it.`, rng,
      );
      if (q) candidates.push(q);
    }
    if (w.year > LAST_REAL_YEAR && w.moves.length >= 1) {
      const mv = w.moves[rng.int(0, w.moves.length - 1)];
      const q = build(
        pt ? `Para qual clube ${mv.who} se transferiu em ${w.year}?` : `Where did ${mv.who} move to in ${w.year}?`,
        mv.to, w.moves.map(x => x.from).concat(w.moves.map(x => x.to)).concat([w.ucl]),
        pt ? `Saiu de ${mv.from} por cerca de ${localizeMoneyGrouped(`€${mv.fee}M`)}.` : `He left ${mv.from} for about ${localizeMoneyGrouped(`€${mv.fee}M`)}.`, rng,
      );
      if (q) candidates.push(q);
    }
    if (w.year > LAST_REAL_YEAR && w.topScorer) {
      const ts = w.topScorer;
      const q = build(
        pt ? `Quantos gols ${ts.who} marcou em ${w.year}?` : `How many did ${ts.who} finish on in ${w.year}?`,
        String(ts.goals), nearNumbers(ts.goals, rng),
        pt ? `${ts.club} · ${ts.goals} gols.` : `${ts.goals} for ${ts.club}.`, rng,
      );
      if (q) candidates.push(q);
    }
  }

  return shuffle(candidates, rng).slice(0, 3);
}

/** Whether the app has anything to offer this season. */
export function arcadeReady(s: CareerState): boolean {
  const m = ensureMoney(s);
  const year = s.seasons.length ? s.seasons[s.seasons.length - 1].year : 2020;
  return m.aYear !== year && arcadeQuestions(s).length === 3;
}
