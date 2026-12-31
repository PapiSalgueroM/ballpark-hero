import { act as update, cleanup, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import LZString from 'lz-string';
import { ContinueRow } from '@/components/home/ContinueRow';
import { formats } from '@/lib/careerWorld/catalog';
import { careerKeys, modes, saveKey, worldPath } from '@/lib/careerWorld/directory';
import { act, createWorld, endOfSeason } from '@/lib/careerWorld/engine';
import { activeCareers } from '@/lib/careerWorld/resume';

afterEach(() => { cleanup(); localStorage.clear(); });
const plan = { prep: 2, choice: 1, tactic: 0 };
const golf = formats.find(f => f.id === 'golf')!;
const fresh = () => createWorld(golf, 'athlete', 'Sam', golf.roles[0], 0, 'local');
const key = saveKey('golf', 'athlete');

it('lists one direct link per valid role, including compressed live rounds, and follows other tabs without writing', async () => {
  for (const f of formats) for (const job of modes) {
    const w = createWorld(f, job, 'Sam', f.roles[0], 0, 'new');
    localStorage.setItem(saveKey(f.id, job), JSON.stringify(w));
  }
  const live = act(golf, fresh(), { type: 'beginTour', plan, round: 0, season: 1 });
  localStorage.setItem(key, 'lz1:' + LZString.compressToUTF16(JSON.stringify(live)));
  const before = { ...localStorage };
  const view = render(<MemoryRouter><ContinueRow /></MemoryRouter>);
  const links = () => Array.from(view.container.querySelectorAll<HTMLAnchorElement>('a[href^="/career-hub?"]'));
  await waitFor(() => expect(links()).toHaveLength(20));
  expect(careerKeys.size).toBe(20);
  expect(links().map(link => link.getAttribute('href')).sort()).toEqual(formats.flatMap(f => modes.map(job => worldPath(f.id, job))).sort());
  expect(links().find(link => link.getAttribute('href') === worldPath('golf', 'athlete'))).toHaveTextContent('in progress');
  expect({ ...localStorage }).toEqual(before);
  localStorage.setItem(key, 'broken');
  update(() => window.dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage })));
  await waitFor(() => expect(links()).toHaveLength(19));
  expect(localStorage.getItem(key)).toBe('broken');
  localStorage.clear();
  update(() => window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage })));
  await waitFor(() => expect(links()).toHaveLength(0));
});

it('shows a pending season review, skips retirement and handles blocked storage', () => {
  let w = fresh();
  while (!endOfSeason(golf, w)) w = act(golf, w, { type: 'compete', plan });
  localStorage.setItem(key, JSON.stringify(w));
  expect(activeCareers(localStorage)[0].next).toBe('Season review');
  localStorage.setItem(key, JSON.stringify(act(golf, w, { type: 'retire' })));
  expect(activeCareers(localStorage)).toEqual([]);
  expect(activeCareers({ getItem() { throw new Error('blocked'); } })).toEqual([]);
});
