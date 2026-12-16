import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BriefcaseBusiness, ChevronRight, CirclePlay, Search, Trophy, UserRound } from 'lucide-react';
import { GameHelp } from '@/components/game/GameHelp';
import { GameNav } from '@/components/game/GameNav';
import { GameNavbar } from '@/components/game/GameNavbar';
import { SportGlyph, sportStyle } from '@/components/home/SportGlyph';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';
import { CareerSlot } from '@/components/career-world/CareerSlot';
import { careers, formats, worldPath } from '@/lib/careerWorld/catalog';
import { endOfSeason, seasonLimit } from '@/lib/careerWorld/engine';
import { readWorld, saveKey } from '@/lib/careerWorld/storage';
import type { Job } from '@/lib/careerWorld/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const description = 'Play My Career or Manager across 16 sports and competitions. Compare rivals, develop skills and make the decisions that shape your next season.';
const modes: Job[] = ['athlete', 'manager'];
const jobs = { athlete: 'My Career', manager: 'Manager' };

function findSaves() {
  return formats.flatMap(f => modes.flatMap(job => {
    try {
      const data = window.localStorage.getItem(saveKey(f.id, job));
      const w = data && readWorld(data, f, job);
      if (!w || w.retired || (endOfSeason(f, w) && w.season === seasonLimit(w))) return [];
      return [{ id: f.id, sport: f.name, job, name: w.name, season: w.season, progress: w.events.length + '/' + f.calendar.length }];
    } catch { return []; }
  }));
}

function Directory() {
  const [query, setQuery] = useState('');
  const [saves] = useState(findSaves);
  const filtered = careers.filter(game => {
    const f = formats.find(item => item.id === game.id);
    const paths = [game.icon, game.title, game.athlete, game.manager, game.note, game.icon === 'football' ? 'NFL' : '', game.id, f?.name, f?.manager, f?.athlete];
    return paths.join(' ').replace(/-/g, ' ').toLowerCase().includes(query.trim().toLowerCase());
  });
  return (
    <>
      <header className="relative isolate overflow-hidden rounded-2xl border border-border bg-slate-950 text-white">
        <img src="/arenas/soccer-1280.webp" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/95 via-black/75 to-black/35" />
        <div className="p-6 sm:p-9">
          <p className="flex items-center gap-2 pr-8 text-xs font-bold uppercase tracking-widest text-emerald-300"><Trophy size={16} />{careers.length} competitions · Two roles</p>
          <h1 className="my-2 font-display text-4xl font-bold tracking-tight sm:text-6xl">Career Hub</h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-100 sm:text-base">Play your way into the starting lineup, lead a club or take charge of a two-car racing team.</p>
          <div className="absolute right-3 top-3"><GameHelp inline className="min-h-11 min-w-11" /></div>
        </div>
      </header>
      {saves.length > 0 && <section className="mt-6">
        <h2 className="font-display text-xl font-bold">Continue a circuit</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">{saves.map(save =>
          <Link key={save.id + save.job} to={worldPath(save.id, save.job)} className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 p-3 hover:bg-primary/10">
            <CirclePlay className="shrink-0 text-primary" />
            <div className="min-w-0 text-sm"><strong>{save.sport} · {jobs[save.job]}</strong>
              <p className="break-words text-muted-foreground">{save.name} · Season {save.season} · {save.progress}</p></div>
          </Link>)}</div>
      </section>}
      <div className="mb-4 mt-7 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold">Choose a sport</h2>
        <label className="relative w-full sm:w-72">
          <Search size={17} className="absolute left-3 top-3 text-muted-foreground" aria-hidden />
          <Input type="search" aria-label="Find a sport or league" placeholder="Find a sport or league" value={query}
            onChange={event => setQuery(event.target.value)} className="pl-10" />
        </label>
      </div>
      <section aria-label="Sports" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map(game => (
          <article key={game.title} style={sportStyle(game.icon)} className="flex min-w-0 flex-col rounded-2xl border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-tile/10 p-2 text-tile"><SportGlyph sport={game.icon} className="size-7" /></span>
              <h3 className="font-display text-xl font-bold leading-tight">{game.title}</h3>
            </div>
            <p className="my-3 text-sm text-muted-foreground">{game.note}</p>
            <div className="grid grid-cols-2 gap-2">
              {modes.map(job => {
                const Icon = job === 'athlete' ? UserRound : BriefcaseBusiness;
                const path = game.id ? worldPath(game.id, job) : game[job]!;
                return <Button asChild key={job} variant={job === 'athlete' ? 'default' : 'secondary'} className="min-h-11 gap-1.5 px-1">
                  <Link to={path} aria-label={game.title + ' ' + jobs[job]}><Icon />{jobs[job]}</Link>
                </Button>;
              })}
            </div>
            {game.id && game.manager && <Link to={game.manager} className="mt-2 inline-flex min-h-9 items-center justify-between gap-2 text-sm font-semibold text-primary hover:underline">
              {game.id === 'cfb' || game.id === 'cbb' ? 'Play Dynasty' : 'Play Team Manager'} <ChevronRight size={16} /></Link>}
          </article>
        ))}
      </section>
      {!filtered.length && <p role="status">No matches. <Button variant="link" onClick={() => setQuery('')}>Show all sports</Button></p>}
    </>
  );
}

export default function CareerHub() {
  const [params] = useSearchParams();
  const format = formats.find(f => f.id === params.get('sport'));
  const job = params.get('job');
  useEffect(() => { window.scrollTo(0, 0); }, [format, job]);
  return (
    <>
      <PageSeo title="Career Hub - My Career and Manager | DoUKnowBall" path="/career-hub" description={description} />
      <GameNavbar />
      <main id="dukb-main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-3 pb-24 pt-4 sm:px-6">
        {format && (job === 'athlete' || job === 'manager') ? (
          <>
            <div className="mb-3 flex items-center justify-between gap-2">
              <Link to="/career-hub" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft size={16} /> Career Hub</Link>
              <GameHelp inline extraRules={[format.rules]} className="min-h-11 min-w-11" />
            </div>
            <CareerSlot key={format.id + job} f={format} job={job} />
          </>
        ) : <Directory />}
        <GameSeoContent pageHasOwnH1 title="Play My Career and Manager" description={description} />
        <GameNav />
      </main>
    </>
  );
}
