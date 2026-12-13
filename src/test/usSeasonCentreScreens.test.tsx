/* Current NBA and NFL screen markup is held to the independently measured
   pre-champion source at 67346e971. The original Round 1212 screen fixture and
   its original test run on their own certified source in
   scripts/simUsSeasonCentreHistoricalScreens.mjs.
   Each live control changes one supplied value and must move its named screen. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { SeasonCentre, type CentreModel } from '@/components/season-centre/SeasonCentre';
import { resetCareerMomentsForTest } from '@/components/soccer-career/careerMoments';
import { buildUsModel } from '@/components/us-career/season/UsSeasonCentre';
import { deriveSeason } from '@/lib/season/core';
import { buildUsSeason, usPlayoffPath, type UsRow, type UsSeasonBind } from '@/lib/season/us';
import { NBA_SEASON } from '@/lib/season/nba';
import { NFL_SEASON } from '@/lib/season/nfl';
import { NBA_CAREER_SPORT } from '@/lib/nbaCareerSport';
import { NFL_CAREER_SPORT } from '@/lib/nflCareerSport';
import { keyedRng } from '@/lib/keyedRng';
import type { UsCareerCore, UsCareerSport } from '@/lib/usCareerSport';

const CURRENT_FIXTURE = path.resolve(process.cwd(), 'src/test/fixtures/usSeasonCentreScreens.current.json');
const CURRENT_BASE = '67346e9710434ddd92e5482f25cb0f37f1de2d67';

function setWidth(wide: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: query.includes('min-width') ? wide : false,
      media: query, onchange: null,
      addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => {},
    }),
  });
}

const press = (root: HTMLElement, text: string) => {
  const b = [...root.querySelectorAll('button')].find(x => (x.textContent ?? '').includes(text));
  if (!b) throw new Error(`usSeasonCentreScreens: no button reading "${text}"`);
  act(() => { fireEvent.click(b); });
};

/** One season through the screens a player sees; each screen's markup. */
function walk(model: CentreModel, wide: boolean): Record<string, string> {
  setWidth(wide);
  const out: Record<string, string> = {};
  const { container } = render(<MemoryRouter><SeasonCentre model={model} exitLabel="Back to your season" onClose={() => {}} /></MemoryRouter>);
  out.help = container.innerHTML;
  press(container, 'Got it');
  out.start = container.innerHTML;
  press(container, model.copy?.start ?? 'Kick off');
  press(container, 'Results');
  out.game = container.innerHTML;
  if (!wide) {
    press(container, 'Game log');
    out.log = container.innerHTML;
    press(container, 'Back');
  }
  press(container, 'To the next big game');
  out.poster = container.innerHTML;
  press(container, 'Sim the rest');
  out.review = container.innerHTML;
  cleanup();
  return out;
}

/** The first keyed career of a sport that holds a season with a named schedule and a playoff path. */
function modelOf(SB: UsCareerSport, bind: UsSeasonBind, pos: string, seed: string): CentreModel {
  for (let n = 0; n < 40; n += 1) {
    const rng = keyedRng(`${seed}|${n}`);
    const c = SB.startCareer('Sam Screens', pos, SB.create.archetypes[pos][0], rng, null as never, 'now');
    let tq = SB.rollTeamQuality(null, rng);
    SB.assignRole(c, tq, rng);
    for (let i = 0; i < 6; i += 1) {
      SB.campBattle(c, tq, rng);
      SB.simSeason(c, tq, rng);
      SB.progress(c, rng);
      tq = SB.rollTeamQuality(tq, rng);
    }
    const career: UsCareerCore = JSON.parse(JSON.stringify(c));
    for (const season of career.seasons) {
      const row = season as UsRow;
      const b = buildUsSeason(bind, career, row, SB.teamLabelOf);
      if (b.ok === false || !b.ctx.shape) continue;
      if (!usPlayoffPath(bind, row, b.ctx, b.key)) continue;
      const s = deriveSeason(b.sport, row, b.ctx);
      if (!s) continue;
      return buildUsModel(SB, bind, career, row, b.ctx, s, b.key);
    }
  }
  throw new Error(`usSeasonCentreScreens: no ${bind.slug} career of seed ${seed} holds a named season with a playoff path`);
}

const MODELS: Record<string, () => CentreModel> = {
  nba: () => modelOf(NBA_CAREER_SPORT, NBA_SEASON, 'SG', 'screens-nba'),
  nfl: () => modelOf(NFL_CAREER_SPORT, NFL_SEASON, 'QB', 'screens-nfl'),
};

type Shot = { sha1: string; length: number };
const shot = (html: string): Shot => ({ sha1: createHash('sha1').update(html).digest('hex'), length: html.length });

/* Use the same projection for the current recording and each control.
   nbaCourtRecap1517.test.tsx exercises the actual court and help. */
function projectedModel(model: CentreModel, sport: string): CentreModel {
  if (sport !== 'nba') return model;
  expect(typeof model.sport.pitch, 'the actual NBA model still binds the new court').toBe('function');
  const added = model.help.examples.filter(example => example.head === 'The court');
  expect(added, 'only the exact new court example may leave the historical screen').toEqual([{
    head: 'The court',
    body: 'Scores update at the end of each quarter. A 24-22 first quarter followed by 31-28 makes it 55-50. The figures are an illustration, not a shot chart or play-by-play. Your points, rebounds and assists appear at the final buzzer.',
  }]);
  const oldSport = { ...model.sport };
  delete oldSport.pitch;
  return {
    ...model,
    sport: oldSport,
    help: { ...model.help, examples: model.help.examples.filter(example => example !== added[0]) },
  };
}
function screenMarkup(model: CentreModel, sport: string): Record<string, string> {
  const projected = projectedModel(model, sport);
  const out: Record<string, string> = {};
  for (const wide of [true, false]) {
    localStorage.clear();
    resetCareerMomentsForTest();
    for (const [screen, html] of Object.entries(walk(projected, wide))) out[`${sport}|${wide ? 'desktop' : 'phone'}|${screen}`] = html;
  }
  return out;
}

function allNow(): Record<string, Shot> {
  const out: Record<string, Shot> = {};
  for (const [sport, make] of Object.entries(MODELS)) {
    for (const [key, html] of Object.entries(screenMarkup(make(), sport))) out[key] = shot(html);
  }
  return out;
}

function currentRecording(): Record<string, Shot> {
  const recording: { recordedFrom: string; screens: Record<string, Shot> } = JSON.parse(fs.readFileSync(CURRENT_FIXTURE, 'utf8'));
  expect(recording.recordedFrom).toBe(CURRENT_BASE);
  return recording.screens;
}

beforeEach(() => { localStorage.clear(); resetCareerMomentsForTest(); });
afterEach(() => { cleanup(); });

describe('the current NBA and NFL Season Center screens', () => {
  it('draws every screen exactly as the current baseline did', () => {
    const now = allNow();
    /* two sports, five screens at the desktop and six on a phone */
    expect(Object.keys(now)).toHaveLength(22);
    for (const [k, v] of Object.entries(now)) expect(v.length, k).toBeGreaterThan(400);
    const recorded = currentRecording();
    expect(Object.keys(now).sort()).toEqual(Object.keys(recorded).sort());
    const moved = Object.keys(recorded).filter(k => now[k].sha1 !== recorded[k].sha1 || now[k].length !== recorded[k].length);
    expect(moved, 'screens whose NBA or NFL markup moved').toEqual([]);
  }, 120000);

  /* the controls: each changes ONE output of buildUsModel and must move the screen it is printed on */
  const CONTROLS: [string, string, string, (m: CentreModel, marker: string) => void][] = [
    ['a group label', 'game', 'Alternate division label', (m, marker) => { m.groups![0].label = marker; }],
    ['the halfway line', 'poster', 'A changed halfway line.', (m, marker) => { m.sport.half = () => marker; }],
    ["the first tile's label", 'review', 'Season starts under review', (m, marker) => { m.review.tiles[0][0] = marker; }],
    ['a review note', 'review', 'A changed review note.', (m, marker) => { m.review.notes = [marker]; }],
    ["the help's footnote", 'help', 'A changed help footnote.', (m, marker) => { m.help = { ...m.help!, footnote: `${m.help!.footnote} ${marker}` }; }],
  ];
  for (const [what, screen, marker, change] of CONTROLS) {
    it(`control: ${what} changed moves a recorded screen`, () => {
      const recorded = currentRecording();
      for (const sport of Object.keys(MODELS)) {
        const model = MODELS[sport]();
        change(model, marker);
        const now = screenMarkup(model, sport);
        for (const layout of ['desktop', 'phone']) {
          const k = `${sport}|${layout}|${screen}`;
          expect(now[k], `${k} renders ${what} changed`).toContain(marker);
          expect(shot(now[k]).sha1, `${k} with ${what} changed`).not.toBe(recorded[k].sha1);
        }
      }
    }, 120000);
  }
});
