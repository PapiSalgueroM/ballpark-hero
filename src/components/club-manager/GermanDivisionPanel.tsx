import { useMemo, useRef, useState } from 'react';
import { GermanSquadGrowth } from './GermanSquadGrowth';
import { germanDivisionAt } from '@/lib/clubManagerGermanDivision';
import { germanTableOrder, type GermanScores } from '@/lib/clubManagerGermanPlaces';
import { historicGermanRules } from '@/lib/clubManagerGermanMovement';

const control = 'block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-base text-foreground';
const season = (year: number) => year + '-' + String(year + 1).slice(-2);

export default function GermanDivisionPanel({ year, seed, completed, elapsed = 0, linked = false }: {
  linked?: boolean;
  elapsed?: number;
  year: number;
  seed: number;
  completed: number;
}) {
  const division = useMemo(() => germanDivisionAt(year, seed, completed), [year, seed, completed]);
  const follow = useRef<HTMLSelectElement>(null);
  const [picked, setPicked] = useState('');
  const [pastRound, setRound] = useState<number | null>(null);
  if (!division) return <p>We couldn’t load this season.</p>;
  const { reports } = division;
  const results: GermanScores = {};
  if (linked) for (const games of reports) for (const g of games) results[g.home + '|' + g.away] = [g.hg, g.ag];
  const table = linked ? germanTableOrder(division.table, results, completed === 34 ? {
    key: 'second|' + year + '|' + seed, boundaries: historicGermanRules(year).playoff ? [2, 3] : [3],
  } : undefined).table : division.table;
  const club = table.find(t => t.club === picked) ?? table[0];
  const md = pastRound && pastRound <= completed ? pastRound : completed;
  const games = reports[md - 1];
  const game = games?.find(m => m.home === club.club || m.away === club.club);
  const xi = game?.home === club.club ? game.homeXI : game?.awayXI;
  const scorers = table.flatMap(t => t.players.filter(p => p.goals > 0).map(p => ({
    name: p.name, club: t.club, goals: p.goals,
  }))).sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));
  const choose = (name: string) => {
    setPicked(name);
    setRound(null);
  };
  return (
    <section aria-label="Simulated second division" className="space-y-3 pb-3">
      <p className="text-muted-foreground">
        Real clubs and partial opening squads. The fixtures, results and ratings are simulated.
        One round follows each Bundesliga round.
        {linked ? ' This is the opening season. After summer, find the new table in Browse leagues.'
          : ' This first season runs separately, so clubs stay in their divisions.'}
      </p>
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <strong>2. Bundesliga · {season(year)}</strong>
        <span>{completed === 34 ? 'Final table' : completed ? 'Through round ' + completed : 'Before kickoff'}</span>
      </div>
      <label className="block font-medium">Follow a club
        <select ref={follow} className={control} value={club.club} onChange={e => choose(e.currentTarget.value)}>
          {table.map(r => r.club).sort().map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <p className="font-semibold">{club.club} · {club.formation} · {club.pts} pts</p>
      {completed ? (
        <label className="block">Results by round
          <select className={control} value={md} onChange={e => setRound(Number(e.currentTarget.value))}>
            {reports.map((_, i) => <option key={i} value={i + 1}>Round {i + 1}</option>)}
          </select>
        </label>
      ) : <p>No results yet. Finish a Bundesliga round to see the scores.</p>}
      {game && (
        <div className="rounded-lg bg-background/70 p-2">
          {md !== completed && <p className="mb-1 font-medium text-muted-foreground">Past result · Round {md}</p>}
          <p className="break-words font-semibold" data-division-score>{game.home} {game.hg}-{game.ag} {game.away}</p>
          {game.goals.length ? <ol className="mt-1 space-y-1">
            {game.goals.map((goal, i) => <li key={i} className="break-words">
              {goal.minute}′ {goal.name} · {goal.club}
            </li>)}
          </ol> : <p>Goalless draw</p>}
        </div>
      )}
      {games && <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">All nine results · Round {md}</summary>
        {games.map(g => <p className="break-words py-1" key={g.home}>{g.home} {g.hg}-{g.ag} {g.away}</p>)}
      </details>}
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">{club.club} squad · {club.players.length}</summary>
        <p className="text-muted-foreground">
          {xi && 'A star marks the starting eleven for round ' + md + '. '}
          Starts and goals cover the season so far. Ratings are in-game estimates.
        </p>
        <table className="mt-2 w-full table-fixed text-right tabular-nums [&_td]:px-0.5" aria-label={club.club + ' squad'}>
          <thead><tr><th className="text-left">Player</th><th className="w-9">OVR</th><th className="w-10">Starts</th><th className="w-10">Goals</th></tr></thead>
          <tbody className="divide-y divide-border">
            {club.players.map(p => <tr key={p.name} data-xi={xi?.includes(p.name) || undefined}>
              <th scope="row" className="break-words py-2 text-left font-medium">
                {xi?.includes(p.name) && <span aria-label="Starter">★ </span>}{p.name}
                <span className="block font-normal text-muted-foreground">{p.role}</span>
              </th>
              <td>{p.rating}</td><td>{p.starts}</td><td>{p.goals}</td>
            </tr>)}
          </tbody>
        </table>
      </details>
      <GermanSquadGrowth key={club.club} year={year} seed={seed} team={club.club} elapsed={linked ? 0 : elapsed} />
      {!!scorers.length && <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Top scorers</summary>
        <ol>{scorers.slice(0, 10).map(p => <li key={p.name} className="flex items-start justify-between gap-2 py-1">
          <span className="min-w-0 break-words">{p.name} · {p.club}</span><b>{p.goals}</b>
        </li>)}</ol>
      </details>}
      <table className="w-full text-right tabular-nums" aria-label="Second division live standings">
        <caption className="mb-2 text-left font-semibold">{completed ? 'Standings after round ' + completed : 'Opening teams'}</caption>
        <thead className="text-muted-foreground"><tr>
          <th className="text-left">#</th><th className="text-left">Club · W-D-L</th><th>Goals</th><th>Pts</th>
        </tr></thead>
        <tbody className="divide-y divide-border">
          {table.map((r, i) => (
            <tr key={r.club} className={r.club === club.club ? 'bg-primary/10' : undefined}>
              <td className="w-5 text-left">{completed ? i + 1 : '·'}</td>
              <th className="text-left font-medium" scope="row">
                <button className="min-h-11 w-full break-words py-1 text-left underline underline-offset-2" type="button"
                  aria-pressed={r.club === club.club} onClick={() => {
                    choose(r.club);
                    follow.current?.focus({ preventScroll: true });
                    follow.current?.scrollIntoView({ block: 'center' });
                  }}>
                  {r.club}<span className="block font-normal text-muted-foreground">{r.w}-{r.d}-{r.l}</span>
                </button>
              </th>
              <td className="w-12">{r.gf}-{r.ga}</td><td className="w-8 font-semibold">{r.pts}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-muted-foreground">Level on points? Goal difference comes first, then goals scored.
        {linked ? ' Then we check both meetings, away goals against each other and all away goals. A dead heat for promotion needs a decider.'
          : ' Exact ties show alphabetically.'}
      </p>
    </section>
  );
}
