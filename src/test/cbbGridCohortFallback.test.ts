// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { CBB_MIN_POOL_SIZE, loadCbbBoard } from '@/lib/cbbGrid';

afterEach(() => vi.unstubAllGlobals());

function serveRoster(missingLastPage: boolean) {
  const schools = ['Fixture North', 'Fixture South', 'Fixture West'];
  const size = CBB_MIN_POOL_SIZE + 7;
  const requests: string[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    expect(req.method).toBe('GET');
    expect(url.pathname).toBe('/rest/v1/ncaa_player_stats');
    const scoped = url.searchParams.has('or');
    const offset = Number(url.searchParams.get('offset') ?? 0);
    requests.push(scoped ? 'school' : 'full');
    // An HTTP 200 with an incomplete cohort must discard the entire scoped result.
    const count = scoped ? 1 : missingLastPage && offset >= CBB_MIN_POOL_SIZE ? 0 : Math.min(1000, size - offset);
    const rows = Array.from({ length: count }, (_, index) => {
      const id = offset + index;
      return {
        player_name: 'Fixture Player ' + id, schools: schools[id % 3], position: 'GF',
        points: 1600, trb: 800, ast: 400, games: 130,
        year_from: id % 2 ? '1995-96' : '2012-13', year_to: id % 2 ? '1998-99' : '2015-16',
      };
    });
    const headers = { 'Content-Type': 'application/json', 'Content-Range': offset + '-' + (offset + rows.length - 1) + '/' + size };
    return new Response(JSON.stringify(rows), { headers });
  });
  return { schools, size, requests };
}

it('regenerates the same seed from the full live school order after a partial cohort response', async () => {
  const { schools, size, requests } = serveRoster(false);
  const board = await loadCbbBoard(20261202, null, new AbortController().signal);
  expect(requests[0]).toBe('school');
  expect(requests.filter(r => r === 'full')).toHaveLength(Math.ceil(size / 1000));
  expect(board?.full).toBe(true);
  expect(board?.data.players).toHaveLength(size);
  expect(board?.puzzle.id).toBe('cbb-grid-20261202');
  expect(board?.puzzle.rows.map(r => r.id).sort()).toEqual(schools);
});

it('withholds the board when the full fallback loses a page even above the historical minimum', async () => {
  const { requests } = serveRoster(true);
  expect(await loadCbbBoard(20261202, null, new AbortController().signal)).toBeNull();
  expect(requests[0]).toBe('school');
  expect(requests.filter(r => r === 'full')).toHaveLength(CBB_MIN_POOL_SIZE / 1000 + 1);
});

it('requests the original seeded schools in a browser whose collation differs from the archive', async () => {
  // Czech sorts Ch after H. This date was Iowa, Gonzaga and Creighton for a Czech visitor.
  const collator = new Intl.Collator('cs-CZ');
  const compare = vi.spyOn(String.prototype, 'localeCompare').mockImplementation(function (this: string, other: string) {
    return collator.compare(this, other);
  });
  vi.resetModules();
  try {
    const engine = await import('@/lib/cbbGrid');
    const controller = new AbortController();
    const filters: string[] = [];
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      filters.push(new URL(String(input)).searchParams.get('or') ?? '');
      controller.abort();
      return new Response('[]', { headers: { 'Content-Type': 'application/json' } });
    });
    expect(await engine.loadCbbBoard(20261201, null, controller.signal)).toBeNull();
    expect(filters).toEqual(['(schools.like."%Iowa%",schools.like."%Gonzaga%",schools.like."%Creighton%")']);
  } finally {
    compare.mockRestore();
  }
});
