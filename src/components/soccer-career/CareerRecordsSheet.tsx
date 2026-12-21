import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import { careerCompetitionRecords, careerRecordAppearances, careerRecordBook } from '@/lib/soccerCareerRecords';
import { formatNumber } from '@/lib/formatNumber';
import { validMentor, type CareerMentor } from '@/lib/soccerCareerMentor';
import { SeasonAmbitionResult } from './SeasonAmbitionTile';

const yearLabel = (year: number) => `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
const countStat = (count: number, stat: string) => `${formatNumber(count)} ${stat}${count === 1 ? '' : 's'}`;
const button = 'min-h-11 rounded-xl border border-border px-3 py-2 text-sm font-semibold';

function SeasonLine({ season, goals, split, mentor }: { season: SeasonRecord; goals: number; split: ReturnType<typeof careerRecordAppearances>; mentor: CareerMentor | null }) {
  const prior = split?.prior;
  const clinic = mentor?.club === season.club
    ? mentor.history.find(row => row.year === season.year && row.club === season.club && row.clinicReads !== undefined) : undefined;
  const change = prior && (prior.delta === 0 ? 'Same league apps as' : `${prior.delta > 0 ? '+' : ''}${prior.delta} league apps vs.`);
  return <li className="rounded-xl border border-border p-3 text-sm" data-record-season={season.year}>
    <p className="font-bold">{yearLabel(season.year)} · {season.club}</p>
    {season.onLoanFrom && <p className="text-xs text-muted-foreground">On loan from {season.onLoanFrom}</p>}
    <p className="text-xs mt-1">{season.apps} apps · {goals} goals · {season.assists} assists · {season.cleanSheets} clean sheets</p>
    <p className="text-xs mt-1">{split ? `${split.league} league apps · ${split.otherClub} other club apps` : 'League split not recorded'}</p>
    {prior && <p className="text-xs text-muted-foreground">{change} {yearLabel(prior.year)} · {prior.club}</p>}
    <p className="text-xs text-muted-foreground">Rating {season.apps > 0 ? season.rating.toFixed(1) : 'not recorded'}{season.ovr !== undefined ? ` · OVR ${season.ovr}` : ''}</p>
    <SeasonAmbitionResult season={season} archived />
    {clinic && <p className="mt-1 text-xs font-semibold">Academy clinic · {mentor?.name} · {clinic.clinicReads}/5 passing reads{clinic.reason === 'clinic' && ' · Mentoring year earned'}</p>}
  </li>;
}

export default function CareerRecordsSheet({ career, onClose }: { career: CareerState; onClose: () => void }) {
  const [screen, setScreen] = useState<'records' | 'clubs' | 'competitions' | 'help'>('records');
  const [selected, setSelected] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const book = careerRecordBook(career);
  const mentor = validMentor(career.mentor);
  const competitionBook = screen === 'competitions' ? careerCompetitionRecords(career) : null;
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, []);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, [screen, selected]);
  const back = () => setSelected(null);
  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); if (selected !== null) back(); else onClose(); }
    if (event.key !== 'Tab') return;
    const stops = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), summary') ?? []);
    const first = stops[0], last = stops[stops.length - 1];
    if (!first) return;
    const at = document.activeElement;
    if (at === panel.current || (event.shiftKey ? at === first : at === last)) {
      event.preventDefault(); (event.shiftKey ? last : first).focus({ preventScroll: true });
    }
  };
  const detail = selected === null ? null : screen === 'clubs' ? book.stints[selected]?.rows : [book.rows.find(r => r.index === selected)].filter((r): r is NonNullable<typeof r> => !!r);
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3" data-career-records onKeyDown={keyDown}>
    <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Your career record book" className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-2xl border border-border bg-card outline-none">
      <div className="flex items-center justify-between gap-2 border-b border-border p-4">
        <h2 className="text-lg font-bold">📖 Your record book</h2>
        <button type="button" aria-label="Record book help" className={`${button} min-w-11`} onClick={() => { setSelected(null); setScreen('help'); }}>?</button>
      </div>
      <div className="min-h-0 overflow-y-auto p-4 space-y-3">
        {detail ? <ul className="space-y-2">{detail.map(r => <SeasonLine key={r.index} season={r.season} goals={r.goals} split={careerRecordAppearances(r.season, book.rows)} mentor={mentor} />)}</ul> : screen === 'help' ? <>
          <p className="text-sm">This is your simulated career, read from saved senior club seasons. Academy years and jobs after retirement stay out.</p>
          <p className="text-sm">Best rating needs at least 10 appearances. Ties keep the earliest season. Returning to a club starts another spell, and loans name the parent club.</p>
          <p className="text-sm">Example: 12 goals in one season and 15 the next gives a best of 15, with 27 goals across that club spell.</p>
          <p className="text-sm">The appearance split uses saved league and total club games. The comparison uses the latest earlier season with both figures saved.</p>
          <p className="text-sm">Competitions adds up the campaign totals kept in this save. Older records can leave details blank. A campaign with 5 saved goals and no recorded assists shows 5 goals and leaves assists blank.</p>
          <p className="text-sm">Goals and appearances can keep growing. Season rating stops at 10.0 and player overall stops at 99.</p>
        </> : screen === 'records' ? <>
          <div className="grid grid-cols-3 gap-2 text-center text-sm" data-record-totals>
            {(['apps', career.position === 'GK' ? 'cleanSheets' : 'goals', 'assists'] as const).map(stat => <div key={stat} className="rounded-xl bg-muted/25 p-3"><p className="font-bold">{formatNumber(book.totals[stat])}</p><p className="text-xs text-muted-foreground">{stat === 'apps' ? 'Appearances' : stat === 'cleanSheets' ? 'Clean sheets' : stat === 'goals' ? 'Goals' : 'Assists'}</p></div>)}
          </div>
          <p className="text-xs text-muted-foreground">Senior club seasons only, so these totals leave out academy years that Career Stats counts. Personal bests across all club competitions. Tap one for its season.</p>
          {book.bests.length ? book.bests.map(best => <button key={best.label} type="button" data-career-best={best.label} className={`${button} w-full text-left`} onClick={() => setSelected(best.index)}>
            <span className="flex justify-between gap-3"><span>{best.label}</span><span>{best.label === 'Best season rating' ? best.value.toFixed(1) : formatNumber(best.value)}</span></span>
            <span className="block text-xs font-normal text-muted-foreground">{yearLabel(best.season.year)} · {best.season.club}{best.ties > 1 ? ` · tied in ${best.ties} seasons` : ''}</span>
          </button>) : <p className="text-sm">Your first senior appearances will start your records.</p>}
        </> : competitionBook ? <>
          <p className="text-xs text-muted-foreground">Totals from the recorded campaigns. Older saves can be missing campaigns or stats.</p>
          {([['Club competitions', competitionBook.club], ['International tournaments', competitionBook.international]] as const).map(([heading, entries]) => (
            <section key={heading} className="space-y-2">
              <h3 className="text-sm font-bold">{heading}</h3>
              {entries.length ? <ul className="space-y-2">{entries.map(row => <li key={row.name} className="rounded-xl border border-border p-3 text-sm">
                <p className="font-semibold">{row.name}</p>
                <p className="text-xs mt-1">{row.campaigns} {row.campaigns === 1 ? 'campaign' : 'campaigns'}{row.apps !== null && ` · ${countStat(row.apps, 'app')}`}{row.goals !== null && ` · ${countStat(row.goals, 'goal')}`}</p>
                <p className="text-xs text-muted-foreground mt-1">{row.assists === null ? (row.goals === null ? 'Individual stats not recorded' : 'Assists not recorded') : `${countStat(row.assists, 'assist')}${row.campaignsWithAssists < row.campaigns ? ` in ${row.campaignsWithAssists} of ${row.campaigns} campaigns` : ''}`}</p>
                <details className="mt-1">
                  <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold" aria-label={`View campaigns for ${row.name}`}>View campaigns</summary>
                  <ol className="divide-y divide-border">
                    {row.editions.slice().sort((a, b) => b.year - a.year).map((entry, index) => <li key={index} className="py-2 text-xs">
                      <p className="font-semibold">{entry.season ? yearLabel(entry.year) : entry.year} · {entry.team}{entry.result && ` · ${entry.result}`}</p>
                      {entry.goals !== null && <p>{entry.apps !== null && `${countStat(entry.apps, 'app')} · `}{countStat(entry.goals, 'goal')} · {entry.assists === null ? 'Assists not recorded' : countStat(entry.assists, 'assist')}</p>}
                      {entry.topScorer && <p className="font-semibold text-primary">Competition top scorer</p>}
                    </li>)}
                  </ol>
                </details>
              </li>)}</ul> : <p className="text-xs text-muted-foreground">No campaign stats saved yet.</p>}
            </section>
          ))}
        </> : <>
          <p className="text-xs text-muted-foreground">Oldest to newest. Each spell keeps the seasons played there.</p>
          {book.stints.map((stint, index) => <button key={index} type="button" data-record-stint={index} className={`${button} w-full text-left`} onClick={() => setSelected(index)}>
            <span className="block">{stint.club}</span>
            <span className="block text-xs font-normal text-muted-foreground">{yearLabel(stint.firstYear)}{stint.lastYear !== stint.firstYear ? ` to ${yearLabel(stint.lastYear)}` : ''}{stint.parent ? ` · loan from ${stint.parent}` : ''}</span>
            <span className="block text-xs mt-1">{stint.apps} apps · {career.position === 'GK' ? `${stint.cleanSheets} clean sheets` : `${stint.goals} goals`} · {stint.assists} assists</span>
          </button>)}
        </>}
      </div>
      <div className="shrink-0 flex flex-wrap gap-2 border-t border-border p-3">
        {selected !== null ? <button type="button" className={button} onClick={back}>← Back</button> : <>
          <button type="button" className={`${button} ${screen === 'records' ? 'border-primary bg-primary/15 text-primary' : ''}`} aria-pressed={screen === 'records'} onClick={() => setScreen('records')}>Personal bests</button>
          <button type="button" className={`${button} ${screen === 'clubs' ? 'border-primary bg-primary/15 text-primary' : ''}`} aria-pressed={screen === 'clubs'} onClick={() => setScreen('clubs')}>Club history</button>
          <button type="button" className={`${button} ${screen === 'competitions' ? 'border-primary bg-primary/15 text-primary' : ''}`} aria-pressed={screen === 'competitions'} onClick={() => setScreen('competitions')}>Competitions</button>
        </>}
        <button type="button" className={`${button} ml-auto`} onClick={onClose}>Close</button>
      </div>
    </div>
  </div>;
}
