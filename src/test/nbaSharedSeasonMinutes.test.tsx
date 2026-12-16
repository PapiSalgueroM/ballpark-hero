import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import NbaSharedSeasonEntry from '@/components/nba-shared-season/NbaSharedSeasonEntry';
import { advanceNbaSharedSeason, createNbaSharedSeason, NBA_SHARED_ROUNDS, setNbaSharedRotation, startNextNbaSharedSeason, type NbaSharedSeason } from '@/lib/nbaSharedSeason';

vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));

function savedWorld(world: NbaSharedSeason) {
  const raw = JSON.stringify(world);
  const put = vi.fn();
  vi.stubGlobal('indexedDB', { open: () => {
    const open = { onsuccess: () => {}, result: { close: () => {}, transaction: () => {
      let aborted = false;
      const tx = { oncomplete: () => {}, onabort: () => {}, abort: () => { aborted = true; }, objectStore: () => ({
        put, get: (key: string) => {
          expect(key).toBe('active');
          const read = { result: JSON.parse(raw), onsuccess: () => {} };
          queueMicrotask(() => {
            read.onsuccess();
            if (aborted) tx.onabort();
            else tx.oncomplete();
          });
          return read;
        },
      }) };
      return tx;
    } } };
    queueMicrotask(() => open.onsuccess());
    return open;
  } });
  return put;
}

const mount = (role: 'career' | 'front-office') => {
  const route = role === 'career' ? '/nba-my-career' : '/nba-front-office';
  return render(<HelmetProvider><MemoryRouter initialEntries={[`${route}?season=shared`]}>
    <NbaSharedSeasonEntry role={role}>{null}</NbaSharedSeasonEntry>
  </MemoryRouter></HelmetProvider>);
};

const metric = (line: HTMLElement, label: string) =>
  within(line).getByText(label, { selector: 'dt' }).nextElementSibling;

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('reads exact active and archived NBA minutes in both roles and keeps the missing case distinct from zero', async () => {
  const opening = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 });
  const active = advanceNbaSharedSeason(setNbaSharedRotation(opening, 0, opening.athleteId));
  expect(active.games.map(game => [game.id, game.minutes[opening.athleteId]])).toEqual([['r1-13', 36], ['r1-24', 36]]);
  const ended = advanceNbaSharedSeason(advanceNbaSharedSeason(active, NBA_SHARED_ROUNDS));
  const archived = advanceNbaSharedSeason(startNextNbaSharedSeason(ended));
  const edition = archived.seasonArchive![0];
  const played = edition.games.filter(game => [...game.box.home.men, ...game.box.away.men].some(row => row.id === edition.athleteId));
  expect(edition.games.filter(game => game.stage === 'regular')).toHaveLength(82);
  expect(played.filter(game => game.stage === 'regular')).toHaveLength(76);
  expect(played.filter(game => game.stage === 'postseason').reduce((minutes, game) => minutes + game.minutes[edition.athleteId], 0)).toBe(144);

  const missingActive = structuredClone(active);
  delete missingActive.games[0].minutes[active.athleteId];
  const missingArchive = structuredClone(archived);
  delete missingArchive.seasonArchive![0].games[0].minutes[edition.athleteId];

  for (const role of ['career', 'front-office'] as const) {
    for (const [world, history, games, total, average] of [
      [opening, false, '0', '0', '0.0'],
      [active, false, '2', '72', '36.0'],
      [missingActive, false, '2', 'Not recorded', 'Not recorded'],
      [archived, true, '76', '2736', '36.0'],
      [missingArchive, true, '76', 'Not recorded', 'Not recorded'],
    ] as const) {
      const bytes = JSON.stringify(world);
      const put = savedWorld(world);
      const view = mount(role);
      let line = await view.findByRole('region', { name: 'Player season line' });
      if (history) {
        fireEvent.click(view.getByRole('button', { name: 'Season archive' }));
        expect(view.getByRole('combobox', { name: 'Archived season' })).toHaveValue('2026');
        line = view.getByRole('region', { name: 'Player season line' });
      }
      expect(metric(line, 'Games')?.textContent).toBe(games);
      expect(metric(line, 'Minutes played')?.textContent).toBe(total);
      expect(metric(line, 'Minutes per game')?.textContent).toBe(average);
      if (world === missingActive) {
        fireEvent.click(view.getByRole('button', { name: 'Schedule and results' }));
        fireEvent.change(view.getByRole('combobox', { name: 'Completed games' }), { target: { value: 'r1-13' } });
        fireEvent.click(view.getByText('Full box score', { exact: true }));
        const athlete = view.getByRole('row', { name: /^Riley Mercer / });
        expect(within(athlete).getAllByRole('cell')[0]).toHaveTextContent(/^0$/);
      }
      expect(put).not.toHaveBeenCalled();
      expect(JSON.stringify(world)).toBe(bytes);
      view.unmount();
    }
  }
}, 15000);
