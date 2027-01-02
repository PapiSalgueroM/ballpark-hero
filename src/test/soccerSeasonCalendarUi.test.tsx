import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { SeasonCentre, type CentreModel } from '@/components/season-centre/SeasonCentre';
import SeasonCompetitionPanel from '@/components/soccer-career/SeasonCompetitionPanel';
import { cupCalendar, CUP_CALENDAR_NOTE } from '@/lib/soccerSeasonCalendar';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import type { CareerState } from '@/lib/soccerCareerEngine';
import { TABLE_ROW, soccerShapedModel, toySeason } from './fixtures/seasonCentreToy';
import { competitionCareer, cupSeason, firstStageCampaign } from './fixtures/soccerSeasonCompetitions1173';

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }) });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
// Limit accessible name calculations to the controls on the current
// panel. Scanning the full fixture list on cold renders timed out in the full suite.
function dismissHelp(model: CentreModel) {
  const help = screen.queryByRole('dialog', { name: model.help.title });
  if (help) fireEvent.click(within(help).getByRole('button', { name: /Got it/ }));
}
function matchdaySix() {
  // Before kickoff it sits in the stage. After a cup result it moves
  // to the action bar, outside the list of previous league games.
  const panel = document.querySelector<HTMLElement>('[data-centre-bar]')
    ?? document.querySelector<HTMLElement>('[data-centre-stage]')!;
  return within(panel).getByRole('button', { name: /▶ Matchday 6/ });
}
function open(model: CentreModel, md = 5) {
  const view = render(<MemoryRouter><SeasonCentre model={model} exitLabel="Back to your career" onClose={() => {}} resume={{ md, speed: 'results' }} /></MemoryRouter>);
  dismissHelp(model);
  fireEvent.click(matchdaySix());
  return view;
}
function modelWithCups(onCompetition = vi.fn()) {
  const season = toySeason(TABLE_ROW), model = soccerShapedModel(TABLE_ROW, season);
  const competitions = savedSeasonCompetitions(competitionCareer, cupSeason).filter(cup => cup.id === 'domestic');
  return { ...model, calendar: { games: cupCalendar(competitions, season.games.length), note: CUP_CALENDAR_NOTE, onCompetition } };
}
function renderCompletedFixture() {
  const model = soccerShapedModel(TABLE_ROW, toySeason(TABLE_ROW));
  const before = JSON.stringify(model.season);
  const onProgress = vi.fn();
  const onClose = vi.fn();
  const { container } = render(<MemoryRouter><SeasonCentre model={model} exitLabel="Back to your career"
    onClose={onClose} onProgress={onProgress} resume={{ md: 5, speed: 'results' }} fixtureReports /></MemoryRouter>);
  dismissHelp(model);
  return { model, before, onProgress, onClose, container };
}
describe('Completed fixture replay', () => {
  let replay: ReturnType<typeof renderCompletedFixture>;
  beforeEach(() => { replay = renderCompletedFixture(); });
  it('reads a completed fixture without moving the replay or exposing the next one', async () => {
    const { model, before, onProgress, onClose, container } = replay;
    expect(container.querySelector('[data-fixture-row="6"] button')).toBeNull();
    const opener = within(container.querySelector<HTMLElement>('[data-fixture-row="5"]')!).getByRole('button');
    const game = model.season.games[4];
    onProgress.mockClear();
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole('dialog', { name: 'Match report' });
    expect(dialog.querySelector('[data-fixture-report-score]')?.textContent).toBe(game.home ? `${game.us}-${game.them}` : `${game.them}-${game.us}`);
    expect(dialog.querySelector('[data-his-line]')?.textContent).toBeTruthy();
    expect(Array.from(dialog.querySelectorAll('[data-fixture-report-events] li'), item => item.textContent)).toEqual(
      game.events.map(event => model.sport.clock.label(event.min) + model.sport.clock.words(event, model.header.club, model.names[game.opp])),
    );
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(document.activeElement).toBe(opener));
    expect(screen.queryByRole('dialog', { name: 'Match report' })).toBeNull();
    expect(matchdaySix()).toBeInTheDocument();
    expect(onProgress).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(JSON.stringify(model.season)).toBe(before);
  });
});

describe('cup nights in the actual Season Centre', () => {
  it('opens the saved domestic cup after league game five and keeps the next opponent hidden until its result', () => {
    const model = modelWithCups(), before = structuredClone(model.season);
    const { container } = open(model);
    expect(container.querySelector('[data-centre-calendar-cup]')?.getAttribute('data-centre-calendar-cup')).toBe('domestic:0');
    expect(container.querySelector('[data-calendar-cup-score]')).toBeNull();
    expect(container.querySelector('[data-fixture-cup="domestic:1"]')).toBeNull();
    fireEvent.click(container.querySelector('[data-calendar-cup-reveal]')!);
    expect(container.querySelector('[data-calendar-cup-verdict]')?.textContent).toBe('Through');
    expect(container.querySelector('[data-fixture-cup="domestic:1"] [data-fixture-cup-opponent]')?.textContent).toBe('Chelsea');
    expect(model.season).toEqual(before);
  });
  it('a deciding early loss reveals no future domestic fixture and resumes league game six', () => {
    const model = modelWithCups();
    model.calendar.games = cupCalendar([{ id: 'domestic', name: 'Saved cup', result: 'Knocked out', matches: [{ round: 'Early rounds', opponent: null, goalsFor: null, goalsAgainst: null, result: 'Out' }] }], 10);
    const { container } = open(model);
    fireEvent.click(container.querySelector('[data-calendar-cup-reveal]')!);
    expect(container.querySelector('[data-calendar-cup-verdict]')?.textContent).toBe('Out');
    expect(container.querySelectorAll('[data-fixture-cup]')).toHaveLength(1);
    fireEvent.click(container.querySelector('[data-calendar-cup-continue]')!);
    expect(container.querySelector('[data-centre-calendar-cup]')).toBeNull();
    expect(matchdaySix()).toBeInTheDocument();
  });
  it('opens the cup competition from a scheduled cup without rerolling or adding scores', () => {
    const select = vi.fn(), model = modelWithCups(select), before = JSON.stringify(model.season);
    const { container } = open(model);
    fireEvent.click(container.querySelector('[data-calendar-cup-competition]')!);
    expect(select).toHaveBeenCalledExactlyOnceWith('domestic');
    expect(JSON.stringify(model.season)).toBe(before);
  });
  it('replaying a resume at the cup boundary uses the existing saved result', () => {
    const model = modelWithCups();
    const { container, unmount } = open(model);
    fireEvent.click(container.querySelector('[data-calendar-cup-reveal]')!);
    const first = container.querySelector('[data-calendar-cup-verdict]')?.textContent;
    unmount();
    const reopened = open(model);
    fireEvent.click(reopened.container.querySelector('[data-calendar-cup-reveal]')!);
    expect(reopened.container.querySelector('[data-calendar-cup-verdict]')?.textContent).toBe(first);
  });
  it('models without cup data keep the original league route', () => {
    const model = soccerShapedModel(TABLE_ROW, toySeason(TABLE_ROW));
    const { container } = open(model);
    expect(container.querySelector('[data-centre-calendar-cup]')).toBeNull();
    expect(container.querySelector('[data-fixture-cup]')).toBeNull();
  });
  it('shows the return-leg decision for a dated French qualifier without a played league', () => {
    const competition = {
      id: 'qualifying' as const, name: 'Champions League qualifying', result: 'Through', matches: [
        { round: 'Third qualifying round, leg 1', qualifyingDateLabel: '26 Jul 2017', home: true,
          opponent: 'Ajax', goalsFor: 1, goalsAgainst: 1 },
        { round: 'Third qualifying round, leg 2', qualifyingDateLabel: '2 Aug 2017', home: false,
          opponent: 'Ajax', goalsFor: 2, goalsAgainst: 2, result: 'Through',
          note: '2 Aug 2017 · 3-3 on aggregate · Decided on away goals' },
      ],
    };
    render(<SeasonCompetitionPanel career={competitionCareer as CareerState}
      row={{ ...cupSeason, year: 2017, club: 'Nice', playedLeague: undefined }} competition={competition}
      navigation={null} exitLabel="Back" onClose={() => {}} />);
    const first = document.querySelector('[data-centre-cup-open="0"]')!;
    const second = document.querySelector('[data-centre-cup-open="1"]')!;
    expect(first).toHaveTextContent('26 Jul 2017 · Home');
    expect(first).not.toHaveTextContent('Through');
    expect(second).toHaveTextContent('2 Aug 2017 · Away');
    expect(second).toHaveTextContent('Through · 3-3 on aggregate · Decided on away goals');
    expect(second.textContent?.match(/2 Aug 2017/g)).toHaveLength(1);
  });
  it('shows an actual saved bracket with separate legs and keeps all input bytes', () => {
    const competitions = savedSeasonCompetitions(competitionCareer, cupSeason), before = JSON.stringify([competitionCareer, cupSeason]);
    render(<SeasonCompetitionPanel career={competitionCareer as CareerState} row={cupSeason} competition={competitions[1]} navigation={null} exitLabel="Back" onClose={() => {}} />);
    expect(document.querySelector('[data-centre-cup-bracket]')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-centre-cup-round]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-centre-cup-open]')).toHaveLength(2);
    fireEvent.click(document.querySelector('[data-centre-cup-open="1"]')!);
    expect(document.querySelector('[data-centre-cup-score]')?.textContent).toBe('0-2');
    expect(screen.getByText('2-3 on aggregate')).toBeInTheDocument();
    expect(JSON.stringify([competitionCareer, cupSeason])).toBe(before);
  });
  it('shows only the recorded league-phase club row rather than inventing a full table', () => {
    const career = { ...competitionCareer, lastUCLResult: firstStageCampaign } as CareerState;
    const competition = savedSeasonCompetitions(career, cupSeason)[1];
    render(<SeasonCompetitionPanel career={career} row={cupSeason} competition={competition} navigation={null} exitLabel="Back" onClose={() => {}} />);
    expect(screen.getByText("Only your club's row was kept.")).toBeInTheDocument();
    expect(document.querySelectorAll('[data-centre-cup-table] tbody tr')).toHaveLength(1);
    expect(document.querySelector('[data-centre-cup-table] tbody tr')?.textContent).toContain('Arsenal');
  });
  it('a kept quarter-final retains its actual away ground while missing grounds stay missing', () => {
    const domestic = savedSeasonCompetitions(competitionCareer, cupSeason)[0];
    expect(domestic.matches.map(match => match.home)).toEqual([undefined, false, undefined, undefined]);
  });
});
