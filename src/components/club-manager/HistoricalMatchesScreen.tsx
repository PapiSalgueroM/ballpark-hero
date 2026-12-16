import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Spain1950SeasonScreen } from '@/components/club-manager/Spain1950SeasonScreen';
import { SPAIN_1950_OPENING_LINEUPS } from '@/data/clubManagerSpain1950Lineups';
import { SPAIN_1950_OPENING } from '@/data/clubManagerSpain1950Opening';
import { SPAIN_1950_SECOND_ROUND_LINEUPS } from '@/data/clubManagerSpain1950SecondRoundLineups';
import { SPAIN_1950_THIRD_ROUND_LINEUPS } from '@/data/clubManagerSpain1950ThirdRoundLineups';
import { SPAIN_1950_FOURTH_ROUND_LINEUPS } from '@/data/clubManagerSpain1950FourthRoundLineups';
import { SPAIN_1950_FIFTH_ROUND_LINEUPS, type Spain1950KeeperChange } from '@/data/clubManagerSpain1950FifthRoundLineups';
import { SPAIN_1950_LEAGUE_RESULTS } from '@/data/clubManagerSpain1950SeasonResults';
import { EUROPEAN_CUP_1960_FINAL } from '@/data/clubManagerEuropeanCup1960Final';
import { EUROPEAN_CUP_1974_FINAL } from '@/data/clubManagerEuropeanCup1974Final';
import { EUROPEAN_CUP_1984_FINAL } from '@/data/clubManagerEuropeanCup1984Final';
import { EUROPEAN_CUP_1992_FINAL } from '@/data/clubManagerEuropeanCup1992Final';
import { localCareerSaveLockName, withCareerSaveLock } from '@/lib/careerSaveLock';
import { safeSetItem } from '@/lib/safeStorage';
import { newSimulationWorldId } from '@/lib/simulationWorldId';
import { spain1950Points } from '@/lib/clubManagerSpain1950Rules';
import {
  beginHistoricalMatch, HISTORICAL_CUP_FINALS, historicalMatchProgress, historicalMatchSaveKey, playHistoricalPeriod, playHistoricalShootout,
  readHistoricalMatch, SPAIN_1950_MATCH, SPAIN_1950_MATCHES, SPAIN_1950_SECOND_ROUND_MATCHES, SPAIN_1950_THIRD_ROUND_MATCHES,
  SPAIN_1950_FOURTH_ROUND_MATCHES, SPAIN_1950_FIFTH_ROUND_MATCHES,
  type HistoricalFixture, type HistoricalMatch, type HistoricalTactic,
} from '@/lib/clubManagerHistoricalMatch';

const tactics: [HistoricalTactic, string][] = [['balanced', 'Balanced'], ['attack', 'Attack'], ['defend', 'Defend']];
const cupArchives = [EUROPEAN_CUP_1960_FINAL, EUROPEAN_CUP_1974_FINAL, EUROPEAN_CUP_1984_FINAL, EUROPEAN_CUP_1992_FINAL];
const matchDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
const laterRounds = [
  { number: 2, matches: SPAIN_1950_SECOND_ROUND_MATCHES, lineups: SPAIN_1950_SECOND_ROUND_LINEUPS },
  { number: 3, matches: SPAIN_1950_THIRD_ROUND_MATCHES, lineups: SPAIN_1950_THIRD_ROUND_LINEUPS },
  { number: 4, matches: SPAIN_1950_FOURTH_ROUND_MATCHES, lineups: SPAIN_1950_FOURTH_ROUND_LINEUPS },
  { number: 5, matches: SPAIN_1950_FIFTH_ROUND_MATCHES, lineups: SPAIN_1950_FIFTH_ROUND_LINEUPS },
];

export function HistoricalMatchesScreen({ onBack }: { onBack: () => void }) {
  const [fixture, setFixture] = useState<HistoricalFixture | 'spain-season' | null>(null);
  if (fixture === 'spain-season') return <Spain1950SeasonScreen onBack={() => setFixture(null)} />;
  if (fixture) return <HistoricalMatchScreen key={fixture.id} fixture={fixture} onBack={() => setFixture(null)} backLabel="Back to historical matches" />;
  return <section className="mx-auto max-w-2xl space-y-3">
    <Button variant="ghost" type="button" onClick={onBack}>Back to Club Manager</Button>
    <h1 className="text-xl font-bold">Historical matches</h1>
    <Button variant="outline" type="button" onClick={() => setFixture('spain-season')}>1950-51 Spanish season archive</Button>
    <p className="text-sm text-muted-foreground">Spanish First Division opening round · 10 September 1950</p>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {SPAIN_1950_MATCHES.map(match => <button key={match.id} type="button" onClick={() => setFixture(match)}
        className="min-h-11 rounded-xl border border-border bg-card px-3 py-2 text-left text-sm font-semibold hover:border-primary">
        {match.home} vs {match.away}
      </button>)}
    </div>
    {laterRounds.map(({ number, matches }) => <details key={number} className="rounded-lg border border-border p-2">
      <summary className="min-h-9 cursor-pointer pt-1 text-sm font-semibold">
        Spanish First Division round {number} · {matchDate.format(new Date(matches[0].date))}
      </summary>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {matches.map(match => <button key={match.id} type="button" onClick={() => setFixture(match)}
          className="min-h-11 rounded-xl border border-border bg-card px-3 py-2 text-left text-sm font-semibold hover:border-primary">
          {match.home} vs {match.away}
        </button>)}
      </div>
    </details>)}
    <h2 className="text-sm font-semibold">European Cup finals</h2>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {HISTORICAL_CUP_FINALS.map(match => <button key={match.id} type="button" onClick={() => setFixture(match)} aria-labelledby={`${match.id}-title`}
        className="min-h-11 rounded-xl border border-border bg-card px-3 py-2 text-left text-sm font-semibold hover:border-primary">
        <span id={`${match.id}-title`} className="block">{match.home} vs {match.away}</span>
        <time dateTime={match.date} className="text-xs font-normal text-muted-foreground">{matchDate.format(new Date(match.date))}</time>
      </button>)}
    </div>
  </section>;
}

export function HistoricalMatchScreen({ onBack, fixture = SPAIN_1950_MATCH, backLabel = 'Back to Club Manager' }: {
  onBack: () => void;
  fixture?: HistoricalFixture;
  backLabel?: string;
}) {
  const saveKey = historicalMatchSaveKey(fixture);
  const lock = localCareerSaveLockName(saveKey);
  const [raw, setRaw] = useState(() => {
    try { return localStorage.getItem(saveKey); } catch { return null; }
  });
  const [replay, setReplay] = useState(false);
  const [rules, setRules] = useState(false);
  const [tactic, setTactic] = useState<HistoricalTactic>('balanced');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const active = useRef(true);
  const writing = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  const cup = cupArchives.find(entry => entry.id === fixture.id);
  const spanishLineups = fixture.date === SPAIN_1950_OPENING.date ? SPAIN_1950_OPENING_LINEUPS
    : laterRounds.find(round => round.matches.some(match => match.date === fixture.date))?.lineups;
  const lineup: { homeXI: readonly { name: string; line?: string }[]; awayXI: readonly { name: string; line?: string }[];
    sources: readonly string[]; keeperChange?: Spain1950KeeperChange } | undefined = cup
      ?? spanishLineups?.find(entry => entry.home === fixture.home && entry.away === fixture.away);
  const keeperChange = lineup?.keeperChange;
  const archive = cup?.fullTime
    ?? SPAIN_1950_LEAGUE_RESULTS.find(entry => entry.date === fixture.date && entry.home === fixture.home && entry.away === fixture.away);
  const archiveLink = lineup?.sources[fixture.format === 'cup-replay' ? 1 : 0];
  const match = raw === null ? null : readHistoricalMatch(raw, fixture);
  const progress = match ? historicalMatchProgress(match, fixture) : null;
  const invalid = raw !== null && !match;
  const choosing = !invalid && (!match || replay);

  function save(next: HistoricalMatch) {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    setNotice('');
    void withCareerSaveLock(lock, () => {
      if (!active.current) return;
      const current = localStorage.getItem(saveKey);
      if (current !== raw) {
        setRaw(current);
        setReplay(false);
        setNotice('Another tab changed this match. This is the latest save.');
        return;
      }
      const nextBytes = JSON.stringify(next);
      if (!safeSetItem(saveKey, nextBytes) || localStorage.getItem(saveKey) !== nextBytes) {
        setNotice('This action could not be saved. Try again.');
        return;
      }
      setRaw(nextBytes);
      setReplay(false);
    }).catch(() => {
      if (active.current) setNotice('This action could not be saved. Try again.');
    }).finally(() => {
      writing.current = false;
      if (active.current) setBusy(false);
    });
  }

  return <section aria-labelledby="historical-match-title" className="mx-auto max-w-2xl space-y-3 rounded-xl border border-border bg-card p-4">
    <div className="flex items-center justify-between gap-2">
      <Button variant="ghost" type="button" disabled={busy} onClick={onBack}>{backLabel}</Button>
      {!choosing && <Button variant="outline" type="button" aria-label="Historical match rules" aria-expanded={rules} onClick={() => setRules(open => !open)}>?</Button>}
    </div>
    <div>
      <h1 id="historical-match-title" className="text-lg font-bold">{fixture.home} vs {fixture.away}</h1>
      <p className="text-sm text-muted-foreground"><time dateTime={fixture.date}>{matchDate.format(new Date(fixture.date))}</time>
        {fixture.venue && ` · ${fixture.venue}`} · {fixture.competition}</p>
    </div>
    {(choosing || rules) && <div className="space-y-1 text-sm" aria-label="Match rules">
      <p>{cup ? `Take over at the real ${fixture.start.homeGoals}-${fixture.start.awayGoals} halftime score. ${'venueClub' in cup
        ? `Choose either club at ${cup.venueClub}'s home ground.` : `Choose either club at neutral ${cup.venue.split(',')[0]}.`}`
        : 'Manage either side from kickoff using the starting lineups from the actual match. Your tactical decisions drive a simulated score.'}</p>
      <p>Pick an approach before each half. Attacking increases chances at both ends. Defending slows the game. For example, switch to Defend at halftime to protect a 1-0 lead.</p>
      <p>{cup ? `A tie after 90 minutes goes to 30 minutes of extra time. ${fixture.format === 'cup-replay'
        ? 'A tie after extra time requires a replay.' : 'A tie after extra time goes to penalties.'}`
        : `The period allowed one substitution for an injured goalkeeper.${keeperChange ? '' : ' The match record has no verified reserve keeper.'}`}</p>
    </div>}
    {lineup && <details className="rounded-lg border border-border p-2">
      <summary className="min-h-11 cursor-pointer font-semibold">Original starting lineups</summary>
      <div className="grid grid-cols-2 gap-3 text-sm">
        {([['home', lineup.homeXI], ['away', lineup.awayXI]] as const).map(([side, starters]) => <div key={side}>
          <h3 className="font-semibold">{fixture[side]}</h3>
          <ul aria-label={`${fixture[side]} starting XI`} className="space-y-0.5">
            {starters.map(player => <li key={player.name}>{player.name}{player.line === 'GK' && ' · Goalkeeper'}</li>)}
          </ul>
        </div>)}
      </div>
    </details>}
    {keeperChange && <p className="text-sm text-muted-foreground">
      Recorded keeper change · {keeperChange.replacement} replaced {keeperChange.starter} in goal for {fixture[keeperChange.side]} at {keeperChange.minute} minutes.
    </p>}
    {invalid && <p role="status">The saved historical match could not be read.</p>}
    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {lineup && archive && choosing && <div className="flex flex-wrap gap-2">
      {(['home', 'away'] as const).map(side => <Button key={side} type="button" disabled={busy}
        onClick={() => save(beginHistoricalMatch(newSimulationWorldId(), side, fixture))}>Manage {fixture[side]}</Button>)}
    </div>}
    {match && progress && !replay && <div className="space-y-2">
      <p className="text-sm font-semibold">Managing {fixture[match.managed]}</p>
      <p className="text-lg font-bold" aria-label="Simulated score">{progress.home}-{progress.away} · {progress.label}</p>
      {progress.next === 'Play shootout' ? <Button type="button" disabled={busy} onClick={() => {
        const next = playHistoricalShootout(match);
        if (next) save(next);
      }}>Play shootout</Button> : progress.next ? <>
        <div role="group" aria-label="Match approach" className="flex flex-wrap gap-2">
          {tactics.map(([value, text]) => <Button key={value} type="button" variant="outline" aria-pressed={tactic === value} disabled={busy}
            onClick={() => setTactic(value)}>{text}</Button>)}
        </div>
        <Button type="button" disabled={busy} onClick={() => {
          const next = playHistoricalPeriod(match, match.halves.length, tactic);
          if (next) save(next);
        }}>{progress.next}</Button>
      </> : <>
        {!cup && <p className="text-sm">League points for this result {spain1950Points(
          Number(match.managed === 'home' ? progress.home > progress.away : progress.away > progress.home), Number(progress.home === progress.away),
        )}.</p>}
        {match.shootout && <p className="text-sm font-semibold">Simulated shootout {fixture.home} {match.shootout.home}-{match.shootout.away} {fixture.away}.</p>}
        {archive && <p className="text-sm text-muted-foreground">Recorded result {fixture.home} {archive.homeGoals}-{archive.awayGoals} {fixture.away}.{' '}
          {archiveLink && <a href={archiveLink} className="underline underline-offset-2">Match archive</a>}
        </p>}
        {cup && 'replay' in cup && <p className="text-sm text-muted-foreground">Recorded replay on <time dateTime={cup.replay.date}>{matchDate.format(new Date(cup.replay.date))}</time>. {fixture.home} {cup.replay.fullTime.homeGoals}-{cup.replay.fullTime.awayGoals} {fixture.away}.</p>}
        {cup && 'shootout' in cup && <p className="text-sm text-muted-foreground">Recorded shootout {fixture.home} {cup.shootout.homeGoals}-{cup.shootout.awayGoals} {fixture.away}.</p>}
        <Button type="button" variant="outline" onClick={() => { setNotice(''); setTactic('balanced'); setReplay(true); }}>Play another replay</Button>
      </>}
    </div>}
  </section>;
}
