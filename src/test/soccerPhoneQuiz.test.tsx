import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import PhonePanel from '@/components/soccer-career/PhonePanel';
import { arcadeQuestions } from '@/lib/soccerArcade';
import { applyMoneyAction, formatNetWorth, initCareer, type CareerState, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { setCurrency } from '@/lib/soccerCurrency';
import { ARCADE_PRIZE, bankSummary, ensureMoney } from '@/lib/soccerMoney';

function fixture(goals = [10, 7, 9, 5, 8]) {
  const s = initCareer('Taylor', 'England', 'CM', 'modern',
    { pace: 60, shooting: 60, passing: 60, dribbling: 60, defending: 60, physical: 60, reflexes: 60 }, 60, 2026,
    [{ id: 'fixture-club', name: 'Fixture Academy', country: 'England', tier: 2, color: '#168256', league: 'Fixture League' }]);
  s.phone!.threads = [];
  s.phone!.world = null;
  s.phoneInbox = [];
  s.phase = 'playing';
  s.netWorth = 2;
  s.morale = 60;
  s.seasons = goals.map((n, i): SeasonRecord => ({
    type: 'playing', year: 2030 + i, age: 19 + i, club: 'River ' + i, clubCountry: 'England', clubTier: 2,
    apps: 33, goals: n, assists: 7, cleanSheets: 8, yellowCards: 0, redCards: 0, rating: 7.8,
    leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false, ballonDor: false,
    ballonDorRank: null, intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
  }));
  return { ...s, money: { ...ensureMoney(s), seed: 5 } };
}

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

it('does not mark another season tied for the scoring record as wrong', () => {
  const s = fixture([18, 7, 18, 11, 8]);
  const found = [];
  for (let seed = 1; seed <= 64; seed++) {
    s.money.seed = seed;
    const q = arcadeQuestions(s).find(item => item.q.includes('in front of goal'));
    if (q) found.push(q);
  }
  expect(found.length).toBeGreaterThan(0);
  for (const q of found) {
    expect(q.options.filter(year => ['2030', '2032'].includes(year))).toEqual([q.options[q.answer]]);
    expect(q.options).toHaveLength(4);
  }
});

function play(initial: CareerState) {
  let current = initial;
  const paid = vi.fn();
  function Game() {
    const [career, setCareer] = useState(initial);
    return <PhonePanel career={career} onClose={vi.fn()} onBuyItem={vi.fn()} onAnswer={vi.fn()}
      onMoney={action => {
        paid(action);
        current = applyMoneyAction(current, action).state;
        setCareer(current);
      }} />;
  }
  return { ...render(<Game />), paid, read: () => current };
}

it('keeps the completed round visible after the parent writes the season and prevents a second payment', () => {
  const s = fixture();
  const quiz = arcadeQuestions(s);
  const view = play(s);
  press(/Ball Quiz/);
  quiz.forEach((q, i) => {
    press(q.options[q.answer]);
    press(i === 2 ? 'See how you did' : 'Next one');
  });
  expect(view.paid).toHaveBeenCalledExactlyOnceWith({ t: 'arcade', right: 3 });
  expect(screen.getByText('3/3')).toBeInTheDocument();
  expect(screen.getByText(/Three from three/)).toHaveTextContent(formatNetWorth(ARCADE_PRIZE));
  expect(view.read().morale).toBe(62);
  expect(view.read().netWorth).toBeCloseTo(2 + ARCADE_PRIZE);
  expect(bankSummary(view.read()).entries[0].a).toBe(ARCADE_PRIZE);
  press('Put it away');
  press(/Ball Quiz/);
  expect(screen.getByText(/next season/)).toBeInTheDocument();
  expect(view.paid).toHaveBeenCalledTimes(1);
});

it('localizes the same personal and simulated world questions without consuming randomness or changing saves', () => {
  const s = fixture();
  const year = 2034;
  s.awards = [{ year, name: 'Player of the Month', emoji: '🏆' }];
  s.phone!.world = {
    year, ucl: 'Seagulls', leagues: { East: 'City', West: 'Town', North: 'Rovers', South: 'Athletic' },
    moves: [{ who: 'River', from: 'City', to: 'Albion', fee: 5 }, { who: 'Lee', from: 'Athletic', to: 'Town', fee: 10 }],
    topScorer: { who: 'Clark', goals: 19, club: 'Rovers', league: 'North' }, intl: null,
  };
  const random = vi.spyOn(Math, 'random');
  setCurrency('BRL');
  const prompts = new Set<string>();
  for (let seed = 1; seed <= 80; seed++) {
    s.money.seed = seed;
    const before = JSON.stringify(s);
    const en = arcadeQuestions(s);
    const pt = arcadeQuestions(s, true);
    expect(pt).toHaveLength(3);
    en.forEach((q, i) => {
      const translated = pt[i];
      expect(translated.q).not.toBe(q.q);
      expect(translated.source).not.toBe(q.source);
      expect(translated.answer).toBe(q.answer);
      expect(translated.options).toEqual(q.options.map(label => label.replace('.', ',')));
      expect(new Set(translated.options).size).toBe(4);
      if (q.q.startsWith('Where did')) expect(translated.source).toContain('R$');
      prompts.add(q.q);
    });
    expect(JSON.stringify(s)).toBe(before);
  }
  expect(prompts.size).toBeGreaterThanOrEqual(12);
  expect(random).not.toHaveBeenCalled();
});

it('never quizzes the player about invented historical champions, movements or scorers', () => {
  const s = fixture();
  s.phone!.world = {
    year: 2014, ucl: 'Prohibited', leagues: { East: 'A', West: 'B', North: 'C', South: 'D' },
    moves: [{ who: 'Prohibited', from: 'North', to: 'South', fee: 15 }, { who: 'Also', from: 'West', to: 'East', fee: 25 }],
    topScorer: { who: 'Prohibited', club: 'A', goals: 33, league: 'East' }, intl: null,
  };
  const personal = structuredClone(s);
  personal.phone!.world = null;
  for (let seed = 1; seed <= 32; seed++) {
    s.money.seed = personal.money.seed = seed;
    for (const pt of [true, false]) expect(arcadeQuestions(s, pt)).toEqual(arcadeQuestions(personal, pt));
  }
});

it.each([0, 1, 2, 3])('preserves answers through language changes and reports actual rewards for %i correct', async score => {
  setCurrency('BRL');
  const s = fixture();
  s.morale = 99;
  const quiz = arcadeQuestions(s, true);
  const view = play(s);
  press(/Ball Quiz/);
  press('Português');
  await screen.findByText('Pergunta 1 de 3', {}, { timeout: 20000 });
  quiz.forEach((q, i) => {
    expect(screen.getByText(q.q)).toBeInTheDocument();
    const option = q.options[i < score ? q.answer : (q.answer + 1) % 4];
    press(option);
    const next = i === 2 ? 'Ver resultado' : 'Próxima';
    const button = screen.getByRole('button', { name: next });
    expect(button).toHaveFocus();
    expect(button.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByText(q.source)).toBeInTheDocument();
    if (i === 0) {
      press('English');
      expect(screen.getByText('Question 1 of 3')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Next one' })).toBeEnabled();
      press('Português');
      expect(screen.getByRole('button', { name: option })).toBeDisabled();
    }
    press(next);
    if (i !== 2) expect(screen.getByText(quiz[i + 1].q)).toHaveFocus();
  });
  expect(screen.getByText(score + '/3')).toHaveFocus();
  expect(view.paid).toHaveBeenCalledExactlyOnceWith({ t: 'arcade', right: score });
  expect(screen.getAllByText(/Resposta certa ·/)).toHaveLength(3);
  expect(screen.queryAllByText(/Sua resposta ·/)).toHaveLength(3 - score);
  expect(view.read().netWorth).toBeCloseTo(2 + (score === 3 ? ARCADE_PRIZE : 0));
  expect(view.read().morale).toBe(score >= 2 ? 100 : 99);
  expect(!!screen.queryByText('Moral +1')).toBe(score >= 2);
  expect(!!screen.queryByText(/Você ganhou R\$/)).toBe(score === 3);
  const saved = JSON.parse(JSON.stringify(view.read())) as CareerState;
  view.unmount();
  const replay = play(saved);
  await screen.findByRole('dialog', { name: 'Seu celular' }, { timeout: 20000 });
  press(/Quiz/);
  expect(screen.getByText(/Volte na próxima temporada/)).toBeInTheDocument();
  expect(replay.paid).not.toHaveBeenCalled();
  expect(applyMoneyAction(saved, { t: 'arcade', right: 3 }).state).toBe(saved);
  replay.unmount();
  const season = saved.seasons.at(-1)!;
  saved.seasons.push({ ...season, year: season.year + 1 });
  play(saved);
  await screen.findByRole('dialog', { name: 'Seu celular' }, { timeout: 20000 });
  press(/Quiz/);
  expect(screen.getByText('Pergunta 1 de 3')).toBeInTheDocument();
});
