import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { SPAIN_1950_OPENING_LINEUPS } from '@/data/clubManagerSpain1950Lineups';
import { SPAIN_1950_OPENING_RESULTS } from '@/data/clubManagerSpain1950OpeningResults';
import { localCareerSaveLockName, withCareerSaveLock } from '@/lib/careerSaveLock';
import { safeSetItem } from '@/lib/safeStorage';
import { newSimulationWorldId } from '@/lib/simulationWorldId';
import { spain1950Points } from '@/lib/clubManagerSpain1950Rules';
import {
  beginSpain1950Match, playSpain1950Half, readSpain1950Match, spain1950MatchSaveKey, SPAIN_1950_MATCH, SPAIN_1950_MATCHES,
  type HistoricalTactic, type Spain1950Fixture, type Spain1950Match,
} from '@/lib/clubManagerSpain1950Match';

const tactics: [HistoricalTactic, string][] = [['balanced', 'Balanced'], ['attack', 'Attack'], ['defend', 'Defend']];

export function Spain1950MatchesScreen({ onBack }: { onBack: () => void }) {
  const [fixture, setFixture] = useState<Spain1950Fixture | null>(null);
  if (fixture) return <Spain1950MatchScreen key={fixture.id} fixture={fixture} onBack={() => setFixture(null)} backLabel="Back to historical matches" />;
  return <section className="mx-auto max-w-2xl space-y-3">
    <Button variant="ghost" type="button" onClick={onBack}>Back to Club Manager</Button>
    <h1 className="text-xl font-bold">Historical matches</h1>
    <p className="text-sm text-muted-foreground">Spanish First Division opening round · 10 September 1950</p>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {SPAIN_1950_MATCHES.map(match => <button key={match.id} type="button" onClick={() => setFixture(match)}
        className="min-h-11 rounded-xl border border-border bg-card px-3 py-2 text-left text-sm font-semibold hover:border-primary">
        {match.home} vs {match.away}
      </button>)}
    </div>
  </section>;
}

export function Spain1950MatchScreen({ onBack, fixture = SPAIN_1950_MATCH, backLabel = 'Back to Club Manager' }: {
  onBack: () => void;
  fixture?: Spain1950Fixture;
  backLabel?: string;
}) {
  const saveKey = spain1950MatchSaveKey(fixture);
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

  const lineup = SPAIN_1950_OPENING_LINEUPS.find(entry => entry.home === fixture.home && entry.away === fixture.away);
  const archive = SPAIN_1950_OPENING_RESULTS.find(entry => entry.home === fixture.home && entry.away === fixture.away);
  const match = raw === null ? null : readSpain1950Match(raw, fixture);
  const half = match?.halves.length ?? 0;
  const home = match?.halves.reduce((total, part) => total + part.home, 0) ?? 0;
  const away = match?.halves.reduce((total, part) => total + part.away, 0) ?? 0;
  const invalid = raw !== null && !match;
  const choosing = !invalid && (!match || replay);

  function save(next: Spain1950Match) {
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

  return <section aria-labelledby="spain-1950-match" className="mx-auto max-w-2xl space-y-3 rounded-xl border border-border bg-card p-4">
    <div className="flex items-center justify-between gap-2">
      <Button variant="ghost" type="button" disabled={busy} onClick={onBack}>{backLabel}</Button>
      {!choosing && <Button variant="outline" type="button" aria-label="Historical match rules" aria-expanded={rules} onClick={() => setRules(open => !open)}>?</Button>}
    </div>
    <div>
      <h1 id="spain-1950-match" className="text-lg font-bold">{fixture.home} vs {fixture.away}</h1>
      <p className="text-sm text-muted-foreground"><time dateTime={fixture.date}>10 September 1950</time>
        {fixture.id === SPAIN_1950_MATCH.id && ' · San Mamés'} · Spanish First Division</p>
    </div>
    {(choosing || rules) && <div className="space-y-1 text-sm" aria-label="Match rules">
      <p>Manage either side from kickoff using the starting lineups from the actual match. Your tactical decisions drive a simulated score.</p>
      <p>Pick an approach before each half. Attacking increases chances at both ends. Defending slows the game. For example, switch to Defend at halftime to protect a 1-0 lead.</p>
      <p>The period allowed one substitution for an injured goalkeeper. The match record has no verified reserve keeper.</p>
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
    {invalid && <p role="status">The saved historical match could not be read.</p>}
    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {lineup && archive && choosing && <div className="flex flex-wrap gap-2">
      {(['home', 'away'] as const).map(side => <Button key={side} type="button" disabled={busy}
        onClick={() => save(beginSpain1950Match(newSimulationWorldId(), side, fixture))}>Manage {fixture[side]}</Button>)}
    </div>}
    {match && !replay && <div className="space-y-2">
      <p className="text-sm font-semibold">Managing {fixture[match.managed]}</p>
      <p className="text-lg font-bold" aria-label="Simulated score">{home}-{away} · {half === 0 ? 'Kickoff' : half === 1 ? 'Half-time' : 'Full-time'}</p>
      {half < 2 ? <>
        <div role="group" aria-label="Match approach" className="flex flex-wrap gap-2">
          {tactics.map(([value, text]) => <Button key={value} type="button" variant="outline" aria-pressed={tactic === value} disabled={busy}
            onClick={() => setTactic(value)}>{text}</Button>)}
        </div>
        <Button type="button" disabled={busy} onClick={() => {
          const next = playSpain1950Half(match, half, tactic);
          if (next) save(next);
        }}>{half === 0 ? 'Play first half' : 'Play second half'}</Button>
      </> : <>
        <p className="text-sm">League points for this result {spain1950Points(Number(match.managed === 'home' ? home > away : away > home), Number(home === away))}.</p>
        {archive && <p className="text-sm text-muted-foreground">Recorded result {fixture.home} {archive.homeGoals}-{archive.awayGoals} {fixture.away}.{' '}
          {lineup && <a href={lineup.sources[0]} className="underline underline-offset-2">Match archive</a>}
        </p>}
        <Button type="button" variant="outline" onClick={() => { setNotice(''); setTactic('balanced'); setReplay(true); }}>Play another replay</Button>
      </>}
    </div>}
  </section>;
}
