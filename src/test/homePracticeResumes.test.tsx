import { useEffect, type MutableRefObject } from 'react';
import { usePracticePageRules } from '@/components/game/HomePracticeResume';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ContinueRow } from '@/components/home/ContinueRow';
import { ConfidenceChallenge } from '@/components/higher-lower/ConfidenceChallenge';
import { CareerShortlist } from '@/components/game/CareerShortlist';
import { dealConfidence, pickConfidence } from '@/lib/higherLowerConfidence';
import { advanceShortlist, canBuyClue, dealShortlist, playShortlist, type ScoutPlayer } from '@/lib/careerShortlist';

const confidenceRoutes = [
  ['soccer', '/higher-lower'], ['nfl', '/nfl-higher-lower'], ['nba', '/nba-higher-lower'], ['nhl', '/hockey-higher-lower'],
  ['mlb', '/mlb-higher-lower'], ['cfb', '/cfb-higher-lower'], ['f1', '/f1-higher-lower'], ['tennis', '/tennis-higher-lower'],
  ['golf', '/golf-higher-lower'], ['afl', '/afl-higher-lower'],
];
const shortlistRoutes = [['nfl', '/nfl-career'], ['nba', '/nba-career'], ['mlb', '/baseball-career'], ['nhl', '/hockey-career']];
const sports = [
  ...confidenceRoutes.map(([sport, path]) => ({ sport, path, kind: 'confidence' as const, key: 'dukb-higher-lower-confidence-v1:' + sport })),
  ...shortlistRoutes.map(([sport, path]) => ({ sport, path, kind: 'shortlist' as const, key: 'dukb-career-shortlist-v1:' + sport })),
];
const confidence = dealConfidence(Array.from({ length: 20 }, (_, value) => ({
  name: 'Private fixture ' + value, value, through: '2025', clue: 'Private position',
})), [], () => 0)!;
const revealed = pickConfidence(confidence, 0);
const players: ScoutPlayer[] = Array.from({ length: 48 }, (_, n) => ({
  name: 'Private fixture ' + n, facts: ['Group ' + n % 2, 'Club ' + n % 4, 'Draft ' + n % 6, 'Debut ' + n],
}));
const shortlist = dealShortlist(players, 19);
const clue = [1, 2, 3].find(key => canBuyClue(shortlist.cases[0], key))!;
const bought = playShortlist(shortlist, 0, { buy: clue });
const loadPool = () => { throw new Error('Resume must use the original saved deal'); };
const visits: { path: string; state: unknown }[] = [];
function Navigation() {
  const location = useLocation();
  useEffect(() => { visits.push({ path: location.pathname + location.search + location.hash, state: location.state }); }, [location]);
  return null;
}
function board(target: typeof sports[number], resumedFromHome?: MutableRefObject<boolean>) {
  return target.kind === 'confidence'
    ? <ConfidenceChallenge resumedFromHome={resumedFromHome} sport={target.sport} metric="Fixture totals" cards={loadPool} />
    : <CareerShortlist resumedFromHome={resumedFromHome} sport={target.sport} labels={['Role', 'Club', 'Draft', 'Debut']} players={loadPool} />;
}
function mountHome() {
  return render(<MemoryRouter><Navigation /><Routes><Route path="/" element={<ContinueRow />} />
    {sports.map(target => <Route key={target.path} path={target.path} element={board(target)} />)}
  </Routes></MemoryRouter>);
}
beforeEach(() => { localStorage.clear(); visits.length = 0; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it.each(sports)('resumes $path directly from one link, keeping the dealt facts private', target => {
  const bytes = JSON.stringify(target.kind === 'confidence' ? revealed : bought);
  localStorage.setItem(target.key, bytes);
  const fetch = vi.spyOn(globalThis, 'fetch');
  mountHome();
  const link = screen.getByRole('link');
  expect(link).toHaveAttribute('href', target.path);
  expect(link).toHaveAttribute('data-google-vignette', 'false');
  expect(link).not.toHaveTextContent('Private');
  expect(link).toHaveTextContent(target.kind === 'confidence' ? 'Matchup 1 of 8' : 'Case 1 of 3');
  fireEvent.click(link);
  const modal = screen.getByRole('dialog', { name: target.kind === 'confidence' ? 'Confidence challenge' : 'Scout’s Shortlist' });
  if (target.kind === 'confidence') {
    expect(within(modal).getByRole('button', { name: 'Next matchup' })).toBeVisible();
  } else {
    const active = bought.cases[0];
    expect(within(modal).getByText(active.names[active.answer].facts[active.opener], { exact: true })).toBeVisible();
    expect(modal).toHaveTextContent(`${6 - clue} scout credits left`);
  }
  expect(visits).toEqual([{ path: '/', state: null }, { path: target.path, state: { resumePractice: target.kind } }]);
  expect(localStorage.getItem(target.key)).toBe(bytes);
  expect(fetch).not.toHaveBeenCalled();
});

it('omits untouched, invalid and finished saves and updates older careers in their existing order', () => {
  const [first, second] = sports;
  const scout = sports.find(target => target.kind === 'shortlist')!;
  const finished = { ...confidence, answers: Array.from({ length: 8 }, () => ({ side: 0, boosted: false })) };
  let report = shortlist;
  for (let n = 0; n < 3; n++) report = advanceShortlist(playShortlist(report, n, { pick: 0 }));
  localStorage.setItem(first.key, JSON.stringify(confidence));
  localStorage.setItem(second.key, JSON.stringify(finished));
  localStorage.setItem(sports[2].key, '{');
  localStorage.setItem(scout.key, JSON.stringify(shortlist));
  localStorage.setItem(sports.at(-1)!.key, JSON.stringify(report));
  mountHome();
  expect(screen.queryByRole('heading', { name: 'Continue playing' })).toBeNull();
  function put(key: string, value: unknown) {
    localStorage.setItem(key, JSON.stringify(value));
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage })); });
  }
  put(first.key, { ...confidence, armed: true });
  put(scout.key, bought);
  put('soccerCareerSave', { currentClub: 'Established club', age: 23 });
  expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['/soccer-career', first.path, scout.path]);
  put(first.key, { ...finished, reveal: true });
  expect(screen.getByText(/Matchup 8 of 8/)).toBeVisible();
  put(first.key, finished);
  expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['/soccer-career', scout.path]);
  put(scout.key, report);
  expect(screen.getAllByRole('link')).toHaveLength(1);
});

it.each([sports[0], sports.at(-1)!])('keeps ordinary visits and a stale Home link out of a new deal on $path', target => {
  localStorage.setItem(target.key, JSON.stringify(target.kind === 'confidence' ? revealed : bought));
  const direct = render(<MemoryRouter initialEntries={[target.path]}>{board(target)}</MemoryRouter>);
  expect(screen.queryByRole('dialog')).toBeNull();
  direct.unmount();
  mountHome();
  const link = screen.getByRole('link');
  localStorage.removeItem(target.key);
  fireEvent.click(link);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(localStorage.getItem(target.key)).toBeNull();
  const fresh = JSON.stringify(target.kind === 'confidence' ? revealed : bought);
  localStorage.setItem(target.key, fresh);
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: target.key, newValue: fresh, storageArea: localStorage })); });
  expect(screen.queryByRole('dialog')).toBeNull();
});

function ClassicRules({ target }: { target: typeof sports[number] }) {
  const { showRules, resumedFromHome } = usePracticePageRules('classic-rules-seen');
  return <>{board(target, resumedFromHome)}{showRules && <p>Classic first-visit rules</p>}</>;
}

it.each([sports[3], sports.at(-1)!])('preserves unread classic rules for later on a valid $kind resume', target => {
  const fromHome = { pathname: target.path, state: { resumePractice: target.kind } };
  localStorage.setItem(target.key, JSON.stringify(target.kind === 'confidence' ? revealed : bought));
  const resumed = render(<MemoryRouter initialEntries={[fromHome]}><ClassicRules target={target} /></MemoryRouter>);
  expect(screen.queryByText('Classic first-visit rules')).toBeNull();
  expect(localStorage.getItem('classic-rules-seen')).toBeNull();
  resumed.unmount();
  localStorage.removeItem(target.key);
  render(<MemoryRouter initialEntries={[fromHome]}><ClassicRules target={target} /></MemoryRouter>);
  expect(screen.getByText('Classic first-visit rules')).toBeVisible();
  expect(localStorage.getItem('classic-rules-seen')).toBe('1');
});

const refusals = [
  { competing: true, silent: false },
  { competing: false, silent: false },
  { competing: true, silent: true },
  { competing: false, silent: true },
];

it.each(refusals)('reconciles a refused confidence boost (other tab: $competing, silent: $silent)', ({ competing, silent }) => {
  const target = sports[0];
  const raw = JSON.stringify(confidence);
  localStorage.setItem(target.key, raw);
  render(<MemoryRouter initialEntries={[target.path]}>{board(target)}</MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Resume confidence challenge' }));
  const modal = within(screen.getByRole('dialog', { name: 'Confidence challenge' }));
  const setItem = Storage.prototype.setItem;
  const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === target.key) {
      if (silent) return;
      throw new DOMException('Storage full', 'QuotaExceededError');
    }
    setItem.call(this, key, value);
  });
  fireEvent.click(modal.getByRole('button', { name: /Use a boost/ }));
  expect(modal.getByText(/You can keep playing in this tab/)).toBeVisible();
  expect(localStorage.getItem(target.key)).toBe(raw);
  refusal.mockRestore();

  const outcome = competing ? pickConfidence(confidence, 1) : pickConfidence({ ...confidence, armed: true }, 0);
  const accepted = JSON.stringify(outcome);
  if (competing) setItem.call(localStorage, target.key, accepted);
  fireEvent.click(modal.getByRole('button', { name: new RegExp(confidence.cards[0].name + ' Private position') }));
  expect(localStorage.getItem(target.key)).toBe(accepted);
  expect(modal.getByRole('button', { name: 'Next matchup' })).toBeVisible();
  if (competing) expect(modal.getByText('Another tab played on. Your latest round is here.')).toBeVisible();
});

it.each(refusals)('reconciles a refused scouting clue (other tab: $competing, silent: $silent)', ({ competing, silent }) => {
  const target = sports.find(sport => sport.kind === 'shortlist')!;
  const raw = JSON.stringify(shortlist);
  localStorage.setItem(target.key, raw);
  render(<MemoryRouter initialEntries={[target.path]}>{board(target)}</MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Resume Scout’s Shortlist' }));
  const modal = within(screen.getByRole('dialog', { name: 'Scout’s Shortlist' }));
  const setItem = Storage.prototype.setItem;
  const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === target.key) {
      if (silent) return;
      throw new DOMException('Storage full', 'QuotaExceededError');
    }
    setItem.call(this, key, value);
  });
  const clues = within(modal.getByRole('group', { name: 'Buy a clue' }));
  fireEvent.click(clues.getAllByRole('button')[clue - 1]);
  expect(modal.getByText(/Your browser could not save these choices/)).toBeVisible();
  expect(localStorage.getItem(target.key)).toBe(raw);
  refusal.mockRestore();

  const known = shortlist.cases[0].names;
  const localPick = playShortlist(bought, 0, { pick: 0 });
  const otherPick = playShortlist(shortlist, 0, { pick: 1 });
  const accepted = JSON.stringify(competing ? otherPick : localPick);
  if (competing) setItem.call(localStorage, target.key, accepted);
  fireEvent.click(modal.getByRole('button', { name: known[0].name }));
  fireEvent.click(modal.getByRole('button', { name: 'Lock in ' + known[0].name }));
  const after = localStorage.getItem(target.key);
  if (competing) expect(after).toBe(accepted);
  else expect(JSON.parse(after!)).toEqual(localPick);
  expect(modal.getByRole('button', { name: 'Open the next case' })).toBeVisible();
  if (competing) expect(modal.getByText('Your shortlist changed in another tab. The latest case is open.')).toBeVisible();
});
