import { afterClubManagerSave, type ClubManagerSaveResult } from '@/lib/clubManagerSaveResult';
import { useState } from 'react';
import { canOfferPlayingTimeAgreement, canRevisePlayingTimeAgreement, type CareerState } from '@/lib/clubManager';
import { listPlayingTimeAgreements, playingTimeAgreementTarget, type PlayingTimeAgreement } from '@/lib/clubManagerPlayingTimeAgreement';

interface PlayingTimeAgreementsProps {
  career: CareerState;
  onOffer: (playerId: string) => ClubManagerSaveResult;
  onRevise: (agreementId: string) => ClubManagerSaveResult;
}

const fixtureOutcomes = {
  started: 'Started',
  'not-started': 'Available, did not start',
  injured: 'Missed through injury',
  suspended: 'Missed through suspension',
  'injured-and-suspended': 'Missed through injury and suspension',
};

const statuses = { active: 'Open', fulfilled: 'Kept', broken: 'Broken', excused: 'Excused' };
const closureReasons = {
  review: 'Reviewed after the last agreed league fixture.',
  'player-left': 'The player left the squad.',
  'club-changed': 'Your spell at this club ended.',
  'season-ended': 'The season ended before the review.',
  dismissed: 'Your spell at this club ended.',
};

function FixtureEvidence({ terms }: { terms: PlayingTimeAgreement['terms'] }) {
  if (!terms.fixtures.length) return <p>No league fixtures have counted yet.</p>;
  return (
    <ol className="divide-y divide-border/60">
      {terms.fixtures.map(fixture => (
        <li key={fixture.week} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-1.5">
          <span>{fixture.opponent}</span>
          <span className="max-w-32 text-right">{fixtureOutcomes[fixture.outcome]}</span>
        </li>
      ))}
    </ol>
  );
}

function AgreementReview({ agreement }: { agreement: PlayingTimeAgreement }) {
  const { terms, previousTerms, closed } = agreement;
  const starts = terms.fixtures.filter(fixture => fixture.outcome === 'started').length;
  const target = playingTimeAgreementTarget(terms);
  return (
    <article data-cm-playing-time-review={agreement.status} className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-1.5">
        <h4 className="font-semibold text-foreground">{statuses[agreement.status]}</h4>
        <span>{starts} of {target} adjusted starts</span>
      </div>
      <p>{agreement.club} · Season {agreement.season}</p>
      <p>{terms.fixtures.length} of {terms.matchCount} league fixtures reviewed</p>
      <FixtureEvidence terms={terms} />
      {previousTerms && <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-foreground">Original terms and fixtures</summary>
        <p>Two starts over four league fixtures.</p>
        <FixtureEvidence terms={previousTerms} />
      </details>}
      {closed && <p>
        {closed.reason === 'review' && target === 0 ? 'The player was unavailable for every fixture in these terms.' : closureReasons[closed.reason]}
        {closed.moraleChange !== 0 && ` Morale ${closed.moraleChange > 0 ? '+' : ''}${closed.moraleChange}.`}
      </p>}
    </article>
  );
}

export function PlayingTimeAgreements({ career, onOffer, onRevise }: PlayingTimeAgreementsProps) {
  const [selected, setSelected] = useState('');
  const [notice, setNotice] = useState('');
  const agreements = listPlayingTimeAgreements(career)
    .sort((a, b) => b.season - a.season || b.terms.startWeek - a.terms.startWeek);
  const players = new Map(career.squad
    .filter(player => canOfferPlayingTimeAgreement(career, player.id))
    .map(player => [player.id, player.name]));
  for (const agreement of agreements) {
    if (!players.has(agreement.playerId)) players.set(agreement.playerId, agreement.playerName);
  }
  const selectedAgreements = agreements.filter(agreement => agreement.playerId === selected);
  const active = selectedAgreements.find(agreement => agreement.status === 'active');
  const history = selectedAgreements.filter(agreement => agreement !== active);
  const canOffer = selected !== '' && canOfferPlayingTimeAgreement(career, selected);
  const canRevise = active && canRevisePlayingTimeAgreement(career, active.id);
  const buttonClass = 'min-h-11 w-full rounded-lg border border-primary px-3 py-2 text-left font-semibold text-primary hover:bg-primary/10';
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground" aria-labelledby="cm-agreements-title">
      <div className="space-y-1">
        <h3 id="cm-agreements-title" className="text-sm font-bold text-foreground">Playing-time agreements</h3>
        <p>Offer two starts over four league matches. Injuries and suspensions can lower the target. Only league matches count.</p>
      </div>
      <label className="block space-y-1">
        <span className="font-medium text-foreground">Player</span>
        <select
          className="block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
          value={selected}
          onChange={event => { setSelected(event.target.value); setNotice(''); }}
        >
          <option value="">Choose a player</option>
          {[...players].map(([id, name]) => <option key={id} value={id}>{name}{agreements.some(a => a.playerId === id && a.status === 'active') ? ' · Open agreement' : ''}</option>)}
        </select>
      </label>
      {players.size === 0 && <p>Agreements need an available player and four league matches left.</p>}
      {active && <>
        <AgreementReview agreement={active} />
        <p>Choose this player in your starting team to add a start to the agreement.</p>
      </>}
      {canRevise && <div className="space-y-1.5">
        <p>An absence interrupted this agreement. Offer one start over the next two league matches. Your earlier fixtures stay in the record.</p>
        <button type="button" className={buttonClass} onClick={() => afterClubManagerSave(onRevise(active.id), saved => setNotice(saved ? 'Revised terms saved.' : 'Could not save revised terms. Reopen the desk and check the current agreement.'))}>Offer revised terms</button>
      </div>}
      {canOffer && <button type="button" className={buttonClass} onClick={() => afterClubManagerSave(onOffer(selected), saved => setNotice(saved ? 'Agreement saved.' : 'Could not save the agreement. Reopen the desk and check the player’s availability.'))}>Agree two starts</button>}
      {notice && <p role="status">{notice}</p>}
      {history.length > 0 && <details open={active ? undefined : true}>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-foreground">Past decisions ({history.length})</summary>
        <div className="space-y-2">{history.map(agreement => <AgreementReview key={agreement.id} agreement={agreement} />)}</div>
      </details>}
    </section>
  );
}
