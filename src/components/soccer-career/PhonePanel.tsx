/* ─── Round 80: the phone. Rebuilt in Round 130. ───
   A phone frame with a home screen of app tiles (tile rule inside the tile
   rule). Round 80 shipped Messages as a stack of one shot cards: a text
   arrived, you picked a reply, and nothing ever came back. His note: "For
   messages u get sent u should be able to continue the convo. Not simply
   reply and then they don't respond back ever again. Also we should have
   contacts."

   So Messages is now a LIST of threads, each opening its own screen with a
   back button, and Contacts is a list of people you can message first. The
   conversation lives in soccerPhone.ts; this file only reads it and sends
   taps back up.

   The write path is still the single onAnswer(id, index) prop, because
   SoccerCareer.tsx belongs to another agent this round. Thread replies ride
   on the thread id and new conversations ride on an "open:<contact>" id, so
   nothing above this component had to change.

   No scroll rule, phone edition: the reply presets sit in a bar welded to the
   bottom of the handset and the message list scrolls itself to the newest line
   after every tap, so the answer you just got is already on screen. The page
   behind the overlay is never touched. */
import { readSoccerHistoricalArrivals, SOCCER_HISTORICAL_PLAYERS } from "@/lib/soccerHistoricalArrivals";
import { worldClubOf } from "@/lib/soccerPhone";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { focusDialogOnMount, escapeCloses } from '@/lib/dialogA11y';
import type { CareerState, PhoneMessage } from "@/lib/soccerCareerEngine";
import { formatNetWorth, karmaOf } from "@/lib/soccerCareerEngine";
import { karmaTier } from "@/lib/careerEras";
import {
  CONTACTS, contactAvailable, contactName, contactEmoji,
  phoneThreads, threadReplies, starterConvos, phoneFeed, convoTopic,
  phoneStanding, standingLabel, relLabel, unreadThreads,
} from "@/lib/soccerPhone";
import type { PhoneThread } from "@/lib/soccerPhone";
/* Round 134: the phone is where you live now. The bank got a savings account
   and a statement, the market arrived beside it, My Life moved off the season
   page and into a tile, and two small things your player does on his own phone
   sit next to them. All of those screens live in MoneyScreens so this file
   stays a home screen and a router. */
import {
  BankScreen, MarketScreen, AssetScreen, ShopScreen, ShopCategoryScreen,
  ArcadeScreen, CardsScreen,
} from "@/components/soccer-career/MoneyScreens";
import type { MoneyAction } from "@/lib/soccerMoney";
import { moneyWealth } from "@/lib/soccerMoney";
import { fanComments as fanCommentsFor } from "@/lib/careerSocial";
import { latestDerbyFacts } from "@/lib/soccerCareerDerby";
import { recordedClubGoals } from "@/lib/soccerCareerClubGoals";
/* Round 473: the badge case. The table and the evaluator are the shared ones
   the NFL career already reads (careerBadges.ts); only the drawing is local,
   because the handset is a dark screen and the shared BadgeGrid is drawn in
   the page's own light theme tokens. Same case, same rules, phone clothes. */
import { SOCCER_BADGES } from "@/lib/careerBadges";
import { soccerEarnedBadges } from "@/lib/soccerCareerBadges";
/* Round 473: the critic. Everything on his screen is recomputed from the
   seasons on the save, so there is nothing stored and an old save opens with
   his whole back catalogue already written. */
import { soccerCriticName, soccerCriticNow, soccerCriticColumns } from "@/lib/soccerCareerCritic";
import { STANCE_LABEL } from "@/lib/careerCritic";
import type { SpendingCategory } from "@/lib/soccerCareerEngine";
import CareerProjectsPanel from "@/components/soccer-career/CareerProjectsPanel";
import { chooseCareerProject } from "@/lib/soccerCareerProjects";

import { usePhoneLanguage, type PhoneLanguage } from '@/components/soccer-career/usePhoneLanguage';

const menu: Record<string, string> = {
  messages: 'Mensagens', contacts: 'Contatos', news: 'Notícias', column: 'Coluna',
  bank: 'Banco', market: 'Mercado', shop: 'Minha vida', arcade: 'Quiz', cards: 'Cartas',
  social: 'SocialGram', player: 'Meu jogador', peaks: 'Conquistas', life: 'Vida', projects: 'Projetos',
};

type AppId =
  | "home" | "messages" | "thread" | "contacts" | "contact" | "news"
  | "bank" | "social" | "player" | "life" | "peaks" | "column"
  | "market" | "asset" | "shop" | "shopcat" | "arcade" | "cards" | "projects";

const fmtFollowers = (m: number) => m >= 1 ? `${m.toFixed(1)}M` : `${Math.round(m * 1000)}K`;
function Meter({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
      <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  );
}

function AppHeader({ title, backLabel, onBack }: { title: string; backLabel: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-1 px-2 py-2 border-b border-white/10 bg-zinc-950/95 backdrop-blur shrink-0">
      <button data-phone-back onClick={onBack} className="min-h-11 min-w-11 text-sky-400 text-[11px] font-bold px-1.5 py-1 rounded hover:bg-white/5 shrink-0">‹ {backLabel}</button>
      <div className="flex-1 min-w-0 text-center text-[13px] font-black break-words pr-2">{title}</div>
    </div>
  );
}

const HISTORICAL_ENTRY_SOURCES = {
  'soccer:neymar': [
    ['https://www.santosfc.com.br/memoria-em-partida-oficial-neymar-fazia-a-estreia-com-a-camisa-do-santos-fc/', 'Santos FC'],
    ['https://ge.globo.com/Esportes/Noticias/Times/Santos/0,,MUL1033491-9874,00.html', 'Globo'],
  ],
  'soccer:mbappe': [
    ['https://www.asmonaco.com/fr/news/kylian-mbappe-fete-ses-cinq-ans-en-pro', 'AS Monaco'],
    ['https://kylianmbappe.com/saison-2015-2016/', 'Kylian Mbappe'],
  ],
  'soccer:haaland': [
    ['https://www.brynefk.no/nyheter/kan-vi-sla-ranheim', 'Bryne FK'],
    ['https://es.mancity.com/news/mens/carrera-erling-haaland-63815180', 'Manchester City'],
  ],
  'soccer:bellingham': [
    ['https://www.englandfootball.com/england/mens-senior-team/squad/jude-bellingham', 'England Football'],
    ['https://www.realmadrid.com/en-US/news/football/first-team/latest-news/bellingham-is-a-new-real-madrid-player', 'Real Madrid'],
  ],
} as const;

export default function PhonePanel({ career, onAnswer, onMoney, onBuyItem, onCareerPatch, onClose }: {
  career: CareerState;
  onAnswer: (msgId: string, choiceIdx: number) => void;
  /** Round 134: every money tap, on one prop, the same way every message tap
   *  rides on onAnswer. */
  onMoney: (action: MoneyAction, language?: 'pt-BR') => void;
  onBuyItem: (itemId: string) => void;
  onCareerPatch?: (update: (previous: CareerState) => CareerState) => void;
  onClose: () => void;
}) {
  const language = usePhoneLanguage();
  const { pt, translate, contact } = language;
  const [app, setApp] = useState<AppId>("home");
  const localizedMoney = pt ? (action: MoneyAction) => onMoney(action, 'pt-BR') : onMoney;
  const localized = ['home', 'messages', 'thread', 'contacts', 'contact', 'bank', 'market', 'asset', 'arcade'].includes(app);
  const [openThread, setOpenThread] = useState<string | null>(null);
  const [openContact, setOpenContact] = useState<string | null>(null);
  const [openAsset, setOpenAsset] = useState<string | null>(null);
  const [openCat, setOpenCat] = useState<SpendingCategory | null>(null);
  const opener = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousApp = useRef<AppId>("home");
  const homeApp = useRef<AppId>("messages");
  const mountDialog = useCallback((el: HTMLDivElement | null) => {
    dialogRef.current = el;
    focusDialogOnMount(el);
  }, []);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const openedFrom = opener.current;
    return () => queueMicrotask(() => {
      if (dialog && !dialog.isConnected && openedFrom?.isConnected) openedFrom.focus({ preventScroll: true });
    });
  }, []);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    // Chromium can leave focus on a newly disabled button until after
    // layout, then drop it on the document. Recover inside the dialog now.
    const active = document.activeElement;
    if (!dialog || (previousApp.current === app && dialog.contains(active) && !active?.matches(':disabled'))) return;
    if (previousApp.current === "home" && app !== "home") homeApp.current = app;
    previousApp.current = app;
    const target = app === "home"
      ? dialog.querySelector<HTMLElement>(`[data-phone-app="${homeApp.current}"]`)
      : dialog.querySelector<HTMLElement>('[data-phone-back]') ?? dialog.querySelector<HTMLElement>('button');
    target?.focus({ preventScroll: true });
  }, [app, career, openThread, openContact, openAsset, openCat]);
  const phoneKeys = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); escapeCloses(onClose)(event); return;
    }
    if (event.key !== 'Tab') return;
    const dialog = event.currentTarget;
    const stops = [...dialog.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
      .filter(el => {
        if (el.tabIndex < 0 || el.matches(':disabled') || el.closest('[hidden], [inert]')) return false;
        for (let parent: HTMLElement | null = el; parent && dialog.contains(parent); parent = parent.parentElement) {
          const style = getComputedStyle(parent);
          if (style.display === 'none' || style.visibility === 'hidden') return false;
        }
        return true;
      });
    const first = stops[0], last = stops.at(-1);
    if (!first || (event.shiftKey ? document.activeElement === first || document.activeElement === dialog : document.activeElement === last)) {
      event.preventDefault(); (event.shiftKey ? last : first)?.focus({ preventScroll: true });
    }
  };
  const karma = karmaOf(career);
  const kt = karmaTier(karma);
  const phase: "youth" | "pro" = career.phase === "youth" ? "youth" : "pro";
  const threads = useMemo(() => phoneThreads(career), [career]);
  const waiting = unreadThreads(career);
  const standing = phoneStanding(career);
  const st = standingLabel(standing);
  const ongoingStories = career.retired ? [] : [
    ["esports", "Esports team", "Results not checked"],
    ["cursedBoots", "Cursed boots", "Still wearing them"],
    ["teammateLoan", "Teammate loan", "Repayment unresolved"],
    ["coachingBadges", "Coaching course", "Coursework not reviewed"],
    ["rDocCrew", "Documentary", "Footage not reviewed"],
  ].filter(([flag]) => career.lifeFlags?.[flag] === 1);
  const feed = useMemo(() => phoneFeed(career), [career]);
  const year = career.seasons[career.seasons.length - 1]?.year ?? 2020;
  const season = career.seasons[career.seasons.length - 1];
  const clubColor = career.currentClubColor || "#10B981";
  const thread = threads.find(t => t.id === openThread) ?? null;

  const contacts = useMemo(
    () => CONTACTS.filter(c => contactAvailable(c.id, career, phase)),
    [career, phase],
  );

  /* Round 473: the badges are evaluated every time the case is opened, from
     the facts of the career, so there is no save field to go stale and an old
     save shows exactly what it earned. */
  const earnedPeaks = useMemo(() => soccerEarnedBadges(career), [career]);
  const criticName = soccerCriticName(career);
  const criticNow = useMemo(() => soccerCriticNow(career), [career]);
  const criticStanceLabel = STANCE_LABEL[criticNow.stance];
  const columns = useMemo(() => soccerCriticColumns(career, 4), [career]);

  /* Tile rule: small tiles, each one opening its own screen with a back
     button. Round 473 took this from eleven tiles to thirteen and the fifth
     row of three fell off the bottom of the handset, so the grid is four
     across now: thirteen tiles are four rows, they all fit on the screen at
     390 wide without it becoming a page you scroll, and there is room for
     three more before anybody has to think about this again. */
  const APPS: { id: AppId; label: string; emoji: string; badge?: number }[] = [
    { id: "messages", label: "Messages", emoji: "💬", badge: waiting },
    { id: "contacts", label: "Contacts", emoji: "👥" },
    { id: "news", label: "SportsFeed", emoji: "📰" },
    { id: "column", label: "The Column", emoji: "🗞️" },
    { id: "bank", label: "Bank", emoji: "🏦" },
    { id: "market", label: "Market", emoji: "📈" },
    { id: "shop", label: "My Life", emoji: "🛒" },
    { id: "arcade", label: "Ball Quiz", emoji: "🎮" },
    { id: "cards", label: "Cards", emoji: "🃏" },
    { id: "social", label: "SocialGram", emoji: "📸" },
    { id: "player", label: "My Player", emoji: "⭐" },
    { id: "peaks", label: "Peaks", emoji: "🎖️" },
    { id: "life", label: "Life", emoji: kt.emoji },
    ...(onCareerPatch ? [{ id: "projects" as const, label: "Projects", emoji: "🧭" }] : []),
  ];

  /* Round 319, review item 11: the gram told a goalkeeper to score more
     goals. The nagging fans nag about the thing the position is actually
     judged on. Round 469 moved that rule, strings unchanged, into
     careerSocial.ts, where the NFL career reads the same law. */
  const fanComments = fanCommentsFor("soccer", {
    pos: career.position,
    standing: karma,
    followers: fmtFollowers(career.socialMediaFollowers),
    /* Round 1012: the latest season's derby, anonymous fans only. */
    derby: latestDerbyFacts(career.seasons),
  });

  /* Legacy Round 80 texts that are still sitting unanswered but whose thread
     has already been trimmed away. Rare, and only on an old save, but they
     would otherwise be unreachable. */
  const orphanTexts: PhoneMessage[] = useMemo(() => {
    const held = new Set(threads.map(t => (t.pending?.kind === "legacy" ? t.pending.msgId : "")));
    return (career.phoneInbox ?? []).filter(m => m.answered === undefined && !held.has(m.id));
  }, [career, threads]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/70 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={pt ? 'Seu celular' : 'Your phone'}
        lang={pt && localized ? 'pt-BR' : 'en'}
        tabIndex={-1}
        ref={mountDialog}
        onKeyDown={phoneKeys}
        className="w-[330px] max-w-[92vw] h-[640px] max-h-[86vh] rounded-[2.4rem] border-[6px] border-zinc-800 bg-zinc-950 text-white shadow-2xl overflow-hidden flex flex-col relative"
        onClick={e => e.stopPropagation()}
      >
        {/* notch */}
        <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-24 h-5 bg-zinc-900 rounded-full z-20" />
        {/* status bar */}
        <div className="flex items-center justify-between px-5 pt-8 pb-1 text-[10px] text-white/70 font-bold shrink-0">
          <span>{career.retired && readSoccerHistoricalArrivals(career) ? <>{pt ? 'Aposentado · histórico' : 'Retired · player record'} {year}</> : pt ? <>{year} · {career.age} anos</> : <>{year} · age {career.age}</>}</span>
          <span className={st.color}>{st.emoji} {standing}</span>
          <span>📶 🔋</span>
        </div>

        {/* screen */}
        <div className="flex-1 min-h-0 flex flex-col">
          {app === "home" && (
            <div className="flex-1 overflow-y-auto p-2 space-y-2" style={{ background: `linear-gradient(160deg, ${clubColor}33, transparent 55%)` }}>
              <div className="rounded-2xl bg-white/5 border border-white/10 p-2.5 text-center">
                <div className="text-xl font-black leading-tight break-words">{career.playerName}</div>
                <div className="text-[11px] text-white/60">{career.currentClub} · OVR {career.overall}</div>
                <div className="text-[10px] text-emerald-300 font-bold pt-0.5">
                  {pt ? 'Patrimônio ' : ''}{formatNetWorth(career.netWorth + moneyWealth(career))}{!pt && ' to your name'}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-x-2 gap-y-1.5">
                {APPS.map(a => (
                  <button key={a.id} data-phone-app={a.id} onClick={() => setApp(a.id)}
                    aria-label={a.badge
                      ? pt ? `Mensagens, ${a.badge} ${a.badge === 1 ? 'não lida' : 'não lidas'}` : `Messages, ${a.badge} unread`
                      : pt ? menu[a.id] : a.label}
                    className="relative flex flex-col items-center gap-0.5 group">
                    <div className="w-[52px] h-[52px] rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center text-2xl group-hover:bg-white/20 transition-colors">
                      {a.emoji}
                    </div>
                    {a.badge ? (
                      <span className="absolute -top-1 right-1 min-w-5 h-5 px-1 rounded-full bg-red-500 text-[11px] font-black flex items-center justify-center">{a.badge}</span>
                    ) : null}
                    <span className="text-[9px] font-bold text-white/80 leading-tight text-center break-words max-w-full">{pt ? menu[a.id] : a.label}</span>
                  </button>
                ))}
              </div>
              <p className="text-center text-[10px] text-white/70">{pt
                ? 'Menu, contatos, mensagens, banco, mercado e quiz em português. Outros apps em inglês.'
                : 'Keep in touch and people look after you. Money you leave sitting still does nothing.'}</p>
            </div>
          )}

          {app === "messages" && (
            <>
              <AppHeader title={pt ? '💬 Mensagens' : '💬 Messages'} backLabel={pt ? 'Início' : 'Home'} onBack={() => setApp("home")} />
              <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                {threads.length === 0 && orphanTexts.length === 0 && (
                  <p className="text-center text-xs text-white/70 py-8">{pt ? 'Nada por aqui. Abra Contatos e mande a primeira mensagem.' : 'Nothing yet. Open Contacts and message somebody first.'}</p>
                )}
                {threads.map(t => {
                  const last = t.lines[t.lines.length - 1];
                  return (
                    <button
                      key={t.id}
                      onClick={() => { setOpenThread(t.id); setApp("thread"); }}
                      className="w-full text-left rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 px-3 py-2.5 flex items-start gap-2.5 transition-colors"
                    >
                      <span className="text-xl leading-none pt-0.5">{t.emoji}</span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black truncate">{contact(t.c, t.name)}</span>
                          <span className="text-[9px] text-white/40 shrink-0">{last?.y ?? ""}</span>
                        </span>
                        <span className="block text-[11px] text-white/55 truncate">
                          {last ? (last.w === 1 ? (pt ? 'Você: ' : 'You: ') : '') + translate(last.t) : ""}
                        </span>
                      </span>
                      {t.pending && <span className="w-2.5 h-2.5 rounded-full bg-sky-400 mt-2 shrink-0" />}
                    </button>
                  );
                })}
                {orphanTexts.map(m => (
                  <div key={m.id} className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-2">
                    <div className="text-xs font-black">{m.emoji} {translate(m.from)}</div>
                    <div className="rounded-lg rounded-tl-none bg-zinc-800 px-2.5 py-1.5 text-[11px] leading-snug">{translate(m.text)}</div>
                    <div className="space-y-1.5">
                      {m.choices.map((c, i) => (
                        <button key={i} onClick={() => onAnswer(m.id, i)}
                          className="min-h-11 w-full text-left rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/25 px-2.5 py-1.5 text-[11px] font-bold transition-colors">
                          {translate(c.label)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {app === "thread" && thread && (
            <ThreadScreen
              language={language}
              career={career}
              thread={thread}
              onBack={() => { setOpenThread(null); setApp("messages"); }}
              onPick={i => onAnswer(thread.id, i)}
            />
          )}
          {app === "thread" && !thread && (
            <>
              <AppHeader title={pt ? 'Mensagens' : 'Messages'} backLabel={pt ? 'Início' : 'Home'} onBack={() => setApp("messages")} />
              <div className="flex-1 flex items-center justify-center text-xs text-white/50 px-6 text-center">{pt ? 'Essa conversa já saiu do histórico. O celular só guarda as mais recentes.' : 'That chat is gone. The phone only keeps the recent ones.'}</div>
            </>
          )}

          {app === "contacts" && (
            <>
              <AppHeader title={pt ? '👥 Contatos' : '👥 Contacts'} backLabel={pt ? 'Início' : 'Home'} onBack={() => setApp("home")} />
              <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                {contacts.map(c => {
                  const t = threads.find(x => x.c === c.id);
                  return (
                    <button
                      key={c.id}
                      onClick={() => { setOpenContact(c.id); setApp("contact"); }}
                      className="w-full text-left rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 px-3 py-2.5 flex items-center gap-2.5 transition-colors"
                    >
                      <span className="text-xl leading-none">{c.emoji}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-xs font-black truncate">{contact(c.id, contactName(c.id, career))}</span>
                        <span className="block text-[10px] text-white/70 leading-snug">{translate(c.blurb)}</span>
                      </span>
                      <span className="text-[10px] font-bold text-white/70 shrink-0">{t ? translate(relLabel(t.rel)) : pt ? 'Novo' : 'New'}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {app === "contact" && openContact && (
            <ContactScreen
              career={career}
              language={language}
              contactId={openContact}
              phase={phase}
              thread={threads.find(t => t.c === openContact) ?? null}
              onBack={() => setApp("contacts")}
              onOpenThread={id => { setOpenThread(id); setApp("thread"); }}
              /* Starting a conversation drops you straight into it. The thread
                 id for a contact is fixed, so the panel can walk there without
                 waiting to see the new state come back down. */
              onStart={i => { onAnswer(`open:${openContact}`, i); setOpenThread(`th_${openContact}`); setApp("thread"); }}
            />
          )}

          {app === "news" && (
            <>
              <AppHeader title="📰 SportsFeed" backLabel="Home" onBack={() => setApp("home")} />
              <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                <p className="text-[10px] text-white/40 text-center pb-1">World football. Nothing about you in here.</p>
                {career.historicalArrivals?.version !== 2 && career.historicalArrivals?.version !== 3 && readSoccerHistoricalArrivals(career)?.players.length === 1 && (
                  <section aria-label="Real player arrivals" className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-[11px] leading-snug space-y-1">
                    <p className="font-bold">Neymar</p>
                    <p>Senior debut: Santos FC, 7 March 2009. Brazil. Attacker. Age 17 at his debut.</p>
                    <p>Career world: {worldClubOf(career, 'Neymar') ?? 'Not recorded'}. This club belongs to your save. Development and results are simulated.</p>
                    <p className="text-white/60">Calendar year entry. Sources: <a className="underline" href="https://www.santosfc.com.br/memoria-em-partida-oficial-neymar-fazia-a-estreia-com-a-camisa-do-santos-fc/" target="_blank" rel="noreferrer">Santos FC</a>, <a className="underline" href="https://ge.globo.com/Esportes/Noticias/Times/Santos/0,,MUL1033491-9874,00.html" target="_blank" rel="noreferrer">Globo</a>.</p>
                  </section>
                )}
                {(career.historicalArrivals?.version === 2 || career.historicalArrivals?.version === 3) && !!readSoccerHistoricalArrivals(career)?.players.length && (
                  <section aria-label="Real player arrivals" className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-[11px] leading-snug space-y-2">
                    {readSoccerHistoricalArrivals(career)!.players.map(player => {
                      const entry = SOCCER_HISTORICAL_PLAYERS.find(row => row.id === player.id)!;
                      return <div key={player.id} className="space-y-1">
                        <p className="font-bold">{entry.name}</p>
                        <p>First-team entry: {player.entryYear} at {player.entryClub}.</p>
                        <p>Career world: {worldClubOf(career, entry.name) ?? 'Not recorded'}. This club belongs to your save. Development and results are simulated.</p>
                        <p className="text-white/60">Calendar year entry. Sources: {HISTORICAL_ENTRY_SOURCES[player.id].map(([href, label], i) =>
                          <span key={href}>{i > 0 && ', '}<a className="underline" href={href} target="_blank" rel="noreferrer">{label}</a></span>)}.</p>
                      </div>;
                    })}
                  </section>
                )}
                {feed.length === 0 && <p className="text-center text-xs text-white/50 py-8">Quiet window. Check back after the season.</p>}
                {feed.map((e, i) => (
                  <div key={i} className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-[11px] leading-snug">{e}</div>
                ))}
              </div>
            </>
          )}

          {app === "bank" && (
            <BankScreen pt={pt} career={career} onBack={() => setApp("home")} onMoney={localizedMoney} />
          )}

          {app === "market" && (
            <MarketScreen pt={pt}
              career={career}
              onBack={() => setApp("home")}
              onOpen={id => { setOpenAsset(id); setApp("asset"); }}
            />
          )}
          {app === "asset" && openAsset && (
            <AssetScreen pt={pt} career={career} assetId={openAsset} onBack={() => setApp("market")} onMoney={localizedMoney} />
          )}

          {app === "shop" && (
            <ShopScreen
              career={career}
              onBack={() => setApp("home")}
              onOpen={cat => { setOpenCat(cat); setApp("shopcat"); }}
            />
          )}
          {app === "shopcat" && openCat && (
            <ShopCategoryScreen career={career} cat={openCat} onBack={() => setApp("shop")} onBuy={onBuyItem} />
          )}

          {app === "arcade" && (
            <ArcadeScreen key={year} pt={pt} career={career} onBack={() => setApp("home")} onMoney={localizedMoney} />
          )}

          {app === "cards" && (
            <CardsScreen career={career} onBack={() => setApp("home")} onMoney={onMoney} />
          )}

          {app === "projects" && onCareerPatch && (
            <CareerProjectsPanel
              career={career}
              onChoose={(projectId, choiceId) => onCareerPatch(previous => chooseCareerProject(previous, projectId, choiceId))}
              onBack={() => setApp("home")}
              renderHeader={(title, backLabel, onBack) => <AppHeader title={title} backLabel={backLabel} onBack={onBack} />}
            />
          )}

          {app === "social" && (
            <>
              <AppHeader title="📸 SocialGram" backLabel="Home" onBack={() => setApp("home")} />
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-center">
                  <div className="text-3xl font-black">{fmtFollowers(career.socialMediaFollowers)}</div>
                  <div className="text-[10px] text-white/50">followers</div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold"><span>Popularity</span><span>{career.popularity}</span></div>
                  <Meter value={career.popularity} color="bg-pink-500" />
                </div>
                <div className="space-y-2 pt-1">
                  <div className="text-[10px] uppercase tracking-widest text-white/50 font-bold">Latest comments</div>
                  {fanComments.map((c, i) => (
                    <div key={i} className="rounded-lg bg-white/5 px-3 py-2 text-[11px]">{c}</div>
                  ))}
                </div>
              </div>
            </>
          )}

          {app === "player" && (
            <>
              <AppHeader title="⭐ My Player" backLabel="Home" onBack={() => setApp("home")} />
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div className="rounded-2xl border border-white/10 p-4 text-center" style={{ background: `linear-gradient(135deg, ${clubColor}44, transparent)` }}>
                  <div className="text-4xl font-black">{career.overall}</div>
                  <div className="text-[10px] text-white/60">{career.position} · {career.currentClub}</div>
                  {typeof career.potential === "number" && career.age < 30 && (
                    <div className="text-[10px] font-bold text-emerald-400 pt-0.5">scouted ceiling {career.potential}</div>
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold"><span>Morale</span><span>{career.morale}</span></div>
                  <Meter value={career.morale} color="bg-emerald-500" />
                </div>
                {season && (
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white/5 p-2"><div className="text-sm font-black">{season.apps}</div><div className="text-[9px] text-white/50">apps</div></div>
                    {career.position === "GK" ? (
                      <div className="rounded-xl bg-white/5 p-2"><div className="text-sm font-black">{season.cleanSheets}</div><div className="text-[9px] text-white/50">clean sheets</div></div>
                    ) : (
                      <div className="rounded-xl bg-white/5 p-2"><div className="text-sm font-black">{recordedClubGoals(career, season)}</div><div className="text-[9px] text-white/50">goals</div></div>
                    )}
                    <div className="rounded-xl bg-white/5 p-2"><div className="text-sm font-black">{season.assists}</div><div className="text-[9px] text-white/50">assists</div></div>
                  </div>
                )}
              </div>
            </>
          )}

          {app === "column" && (
            <>
              <AppHeader title="🗞️ The Column" backLabel="Home" onBack={() => setApp("home")} />
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                <div className="rounded-2xl bg-white/5 border border-white/10 p-3 text-center space-y-1.5">
                  <div className="text-2xl">{criticStanceLabel.emoji}</div>
                  <div className="text-sm font-black">{criticName}</div>
                  <div className={`text-[11px] font-bold ${criticStanceLabel.color}`}>{criticStanceLabel.label}</div>
                  <Meter value={criticNow.score} color={criticNow.score >= 50 ? "bg-emerald-500" : "bg-red-500"} />
                  <div className="text-[10px] text-white/50">He has written about you since the day you turned pro.</div>
                </div>
                {columns.length === 0 ? (
                  <p className="text-center text-xs text-white/50 py-8">He has not filed anything about you yet. Play a season.</p>
                ) : (
                  columns.map(col => (
                    <div key={col.year} className="rounded-xl bg-white/5 border border-white/10 px-3 py-2">
                      <div className="text-[9px] uppercase tracking-widest text-white/40 font-bold">{col.year}</div>
                      <p className="text-[11px] leading-snug pt-0.5">{col.line}</p>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {app === "peaks" && (
            <>
              <AppHeader title="🎖️ Peaks" backLabel="Home" onBack={() => setApp("home")} />
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                <div className="rounded-2xl bg-white/5 border border-white/10 p-3 text-center">
                  <div className="text-3xl font-black">{earnedPeaks.length}<span className="text-white/40 text-lg"> / {SOCCER_BADGES.length}</span></div>
                  <div className="text-[10px] text-white/50">career peaks earned</div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {SOCCER_BADGES.map(b => {
                    const on = earnedPeaks.some(e => e.id === b.id);
                    return (
                      <div key={b.id} className={`rounded-xl border p-2 ${on ? "border-amber-400/50 bg-amber-400/10" : "border-white/10 bg-white/5 opacity-55"}`}>
                        <div className="flex items-start gap-1.5 text-[10.5px] font-black leading-tight">
                          <span className="text-sm leading-none">{on ? b.emoji : "🔒"}</span>
                          <span>{b.label}</span>
                        </div>
                        <p className="mt-0.5 text-[9px] leading-snug text-white/55">{b.blurb}</p>
                      </div>
                    );
                  })}
                </div>
                <p className="text-center text-[9px] text-white/40">Nothing here is stored. Every one is worked out from what you have actually done.</p>
              </div>
            </>
          )}

          {app === "life" && (
            <>
              <AppHeader title={`${kt.emoji} Life`} backLabel="Home" onBack={() => setApp("home")} />
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-center space-y-2">
                  <div className="text-4xl">{st.emoji}</div>
                  <div className={`text-lg font-black ${st.color}`}>{st.label}</div>
                  <Meter value={standing} color={standing >= 50 ? "bg-emerald-500" : "bg-red-500"} />
                  <div className="text-[10px] text-white/50">people you keep in touch with: {standing} / 100</div>
                </div>
                <div className="rounded-xl bg-white/5 p-3 text-[11px] leading-relaxed text-white/70">
                  Reply to people and this climbs. Leave them hanging a whole season and it drops, they get colder with you, and you feel it in the dressing room and in your head. Say sorry properly and it comes back.
                </div>
                <div className="rounded-2xl bg-white/5 border border-white/10 p-3 text-center space-y-1.5">
                  <div className={`text-sm font-black ${kt.color}`}>{kt.emoji} {kt.label}</div>
                  <Meter value={karma} color={karma >= 50 ? "bg-sky-500" : "bg-amber-500"} />
                  <div className="text-[10px] text-white/50">karma {karma} / 100, how the public sees you</div>
                </div>
                {ongoingStories.length > 0 && (
                  <section aria-label="Ongoing stories" className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
                    <h3 className="text-[11px] font-black">Ongoing stories</h3>
                    <ul className="space-y-2">
                      {ongoingStories.map(([flag, label, status]) => (
                        <li key={flag} className="flex items-start justify-between gap-3 text-[10px]">
                          <span className="font-bold">{label}</span><span className="text-right text-white/60">{status}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </>
          )}
        </div>

        {/* home indicator + close */}
        <div className="p-2 flex flex-col items-center gap-1.5 border-t border-white/5 shrink-0">
          {localized && language.warning && <p role="status" className="text-center text-xs text-amber-200">{language.warning}</p>}
          <div className="flex items-center justify-center gap-2">
            {localized && (
              <button type="button" onClick={language.toggle} aria-disabled={language.busy} aria-busy={language.busy}
                lang={pt ? 'en' : 'pt-BR'} className="min-h-11 rounded-full px-3 text-xs font-bold text-sky-300 hover:bg-white/10">
                {language.busy ? 'Carregando…' : pt ? 'English' : 'Português'}
              </button>
            )}
            <button onClick={onClose} className="min-h-11 text-[11px] font-bold text-white/75 hover:text-white px-3 py-1 rounded-full bg-white/5">
              {pt ? 'Guardar celular' : 'Put phone away'}
            </button>
          </div>
          <div className="w-24 h-1 rounded-full bg-white/25" />
        </div>
      </div>
    </div>
  );
}

/* ─── one conversation ───────────────────────────────────────────────────── */

function ThreadScreen({ language, career, thread, onBack, onPick }: {
  language: PhoneLanguage;
  career: CareerState;
  thread: PhoneThread;
  onBack: () => void;
  onPick: (idx: number) => void;
}) {
  const { pt, translate, contact } = language;
  const replies = threadReplies(career, thread);
  const bodyRef = useRef<HTMLDivElement>(null);
  const count = thread.lines.length;

  /* Newest line first: the phone scrolls its OWN list, never the page behind
     it, so the answer that just arrived is on screen without anyone moving. */
  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, replies.length, pt]);

  return (
    <>
      <AppHeader title={`${thread.emoji} ${contact(thread.c, thread.name)}`} backLabel={pt ? 'Conversas' : 'Chats'} onBack={onBack} />
      <div className="px-3 py-1 text-[10px] text-white/70 flex flex-wrap gap-1 items-center justify-between border-b border-white/5 shrink-0">
        <span>{pt ? 'Relação · ' : 'Where you stand: '}{translate(relLabel(thread.rel))}</span>
        {thread.cold > 0 && <span className="text-amber-400 font-bold">{pt ? `Sem resposta há ${thread.cold} ${thread.cold === 1 ? 'temporada' : 'temporadas'}` : <>left waiting {thread.cold} {thread.cold === 1 ? "season" : "seasons"}</>}</span>}
      </div>
      <div ref={bodyRef} className="flex-1 min-h-0 overflow-y-auto break-words p-3 flex flex-col">
        {/* mt-auto keeps a short conversation sitting on the keyboard the way a
            real chat does, and still scrolls normally once it fills up. */}
        <div className="mt-auto space-y-2">
          {thread.lines.map((l, i) => (
            l.w === 1 ? (
              <div key={i} className="flex justify-end">
                <div className="rounded-2xl rounded-br-sm bg-sky-800 px-3 py-1.5 text-xs leading-snug max-w-[82%]">{translate(l.t)}</div>
              </div>
            ) : (
              <div key={i} className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm bg-zinc-800 px-3 py-1.5 text-xs leading-snug max-w-[82%]">{translate(l.t)}</div>
              </div>
            )
          ))}
        </div>
      </div>
      <div className="border-t border-white/10 bg-zinc-950 p-2 space-y-1.5 shrink-0 max-h-[46%] overflow-y-auto">
        {replies.length === 0 ? (
          <p className="text-center text-[11px] text-white/70 py-2">{pt ? 'Nada para responder agora. A conversa pode continuar mais tarde.' : 'Nothing to answer right now. They will be back.'}</p>
        ) : (
          replies.map((r, i) => (
            <button key={i} onClick={() => onPick(i)}
              className="min-h-11 w-full text-left rounded-xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/25 active:bg-sky-500/35 px-3 py-2 text-[11.5px] font-bold transition-colors">
              {translate(r.label)}
            </button>
          ))
        )}
      </div>
    </>
  );
}

/* ─── one contact, and the conversations you could start with them ───────── */

function ContactScreen({ language, career, contactId, phase, thread, onBack, onOpenThread, onStart }: {
  language: PhoneLanguage;
  career: CareerState;
  contactId: string;
  phase: "youth" | "pro";
  thread: PhoneThread | null;
  onBack: () => void;
  onOpenThread: (id: string) => void;
  onStart: (idx: number) => void;
}) {
  const { pt, translate, contact } = language;
  const id = contactId as Parameters<typeof starterConvos>[1];
  const starters = starterConvos(career, id, phase);
  const name = contact(id, contactName(id, career));
  const emoji = contactEmoji(id);
  const busy = !!thread?.pending;

  return (
    <>
      <AppHeader title={`${emoji} ${name}`} backLabel={pt ? 'Contatos' : 'Contacts'} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3 text-center space-y-1.5">
          <div className="text-3xl">{emoji}</div>
          <div className="text-sm font-black break-words">{name}</div>
          <Meter value={thread ? thread.rel : 50} color={(thread?.rel ?? 50) >= 50 ? "bg-emerald-500" : "bg-red-500"} />
          <div className="text-[10px] text-white/70">{thread ? translate(relLabel(thread.rel)) : pt ? 'Vocês ainda não conversaram' : 'You have not spoken yet'}</div>
        </div>

        {thread && thread.lines.length > 0 && (
          <button onClick={() => onOpenThread(thread.id)}
            className="min-h-11 w-full rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-2 text-[11px] font-bold transition-colors">
            {pt ? 'Abrir conversa' : 'Open the chat'}{busy && (pt ? ' (aguardando sua resposta)' : ' (they are waiting on you)')}
          </button>
        )}

        {busy ? (
          <p className="text-[11px] text-white/70 text-center">{pt ? 'Responda à conversa atual antes de começar outra.' : 'Finish what you are already talking about first.'}</p>
        ) : starters.length === 0 ? (
          <p className="text-[11px] text-white/70 text-center">{pt ? 'Nenhum assunto novo por enquanto.' : 'Nothing new to bring up with them right now.'}</p>
        ) : (
          <div className="space-y-1.5">
            <div className="text-[10px] uppercase tracking-widest text-white/70 font-bold px-0.5">{pt ? 'Escolha um assunto' : 'Message them about'}</div>
            {starters.map((c, i) => (
              <button key={c.id} onClick={() => onStart(i)}
                className="min-h-11 w-full text-left rounded-xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/25 px-3 py-2 text-[11px] leading-snug font-semibold transition-colors">
                {translate(convoTopic(c))}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
