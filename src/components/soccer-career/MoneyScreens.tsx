/* ─── Round 134: the money screens, all of them inside the phone ────────────

   His note: "In the bank there should be more options on what u can do with ur
   money. Like all those options that appear on your my life should be on ur
   phone instead. And there should be a lot more things u can do with ur
   money."

   So the whole of My Life moved off the season page and into a phone app, and
   four more apps arrived beside it: the bank, the market, the game he plays on
   his own phone, and the card school on the team bus.

   Tile rule, inside the phone, all the way down. Every screen here is one
   screen with a back button at the top, and where there is a list of things,
   the list is the screen rather than one section of a longer page. The shop
   goes home screen, then aisle, then the things in that aisle, and every step
   of that is a tap and a back button.

   No scroll rule, phone edition, same as Round 130 solved it for Messages: the
   handset scrolls its own body and never the page behind it, and the thing you
   just tapped answers inside the frame you are already looking at. */
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CareerState, SpendingCategory } from "@/lib/soccerCareerEngine";
import { SPENDING_ITEMS, formatNetWorth } from "@/lib/soccerCareerEngine";
import {
  ASSETS, ensureMoney, bankSummary, holdingValue, unrealised, priceRead, lastMove,
  spendable, cardCap, cardStatus, MAX_LEDGER, PAR,
  CARD_WIN, CARD_PAYS, CARD_MAX, CARD_SHUT, ARCADE_PRIZE,
} from "@/lib/soccerMoney";
import type { MoneyAction } from "@/lib/soccerMoney";
import { localizeMoneyGrouped, rateNote, RATES_AS_OF } from '@/lib/soccerCurrency';
import { MarketOrders } from './MarketOrders';
import { arcadeQuestions } from "@/lib/soccerArcade";

/* ─── shared bits ────────────────────────────────────────────────────────── */

export function AppHeader({ title, backLabel, onBack }: { title: string; backLabel: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-1 px-2 py-2 border-b border-white/10 bg-zinc-950/95 backdrop-blur shrink-0">
      <button onClick={onBack} className="min-h-11 min-w-11 text-sky-400 text-[11px] font-bold px-1.5 py-1 rounded hover:bg-white/5 shrink-0">‹ {backLabel}</button>
      <div className="flex-1 text-center min-w-0 break-words text-[13px] leading-tight font-black pr-3">{title}</div>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-1 break-words text-[11px] py-1">
      <span className="text-white/55">{label}</span>
      <span className={`font-black ${tone ?? ""}`}>{value}</span>
    </div>
  );
}

function Chip({ label, onClick, disabled, tone }: { label: string; onClick: () => void; disabled?: boolean; tone?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`min-h-11 flex-1 rounded-xl px-1 py-2 text-[11px] font-black transition-colors ${
        disabled
          ? "bg-white/5 text-white/25"
          : tone === "sell"
            ? "bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/30"
            : "bg-sky-500/15 border border-sky-500/40 text-sky-300 hover:bg-sky-500/30"
      }`}
    >
      {label}
    </button>
  );
}

/** Eight seasons of price, drawn small. */
function Spark({ points, up, pt }: { points: number[]; up: boolean; pt: boolean }) {
  if (points.length < 2) {
    return <div className="h-14 flex items-center justify-center text-center text-[11px] text-white/70">{pt ? 'O gráfico aparece após uma temporada.' : 'No history yet. Come back after a season.'}</div>;
  }
  const lo = Math.min(...points), hi = Math.max(...points);
  const span = Math.max(hi - lo, 1);
  const w = 260, h = 54;
  const d = points
    .map((p, i) => `${(i / (points.length - 1)) * w},${h - ((p - lo) / span) * (h - 6) - 3}`)
    .join(" ");
  return (
    <svg role="img" aria-label={(pt ? 'Histórico de preços' : 'Price history') + ' · ' + points.join(' → ')} viewBox={`0 0 ${w} ${h}`} className="w-full h-14" preserveAspectRatio="none">
      <polyline points={d} fill="none" stroke={up ? "#34d399" : "#f87171"} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/* ─── the bank ───────────────────────────────────────────────────────────── */

function statementLabel(text: string, pt: boolean): string {
  if (!pt) return text;
  switch (text) {
    case 'Savings covered the bills': return 'Contas pagas com a poupança';
    case 'Savings interest': return 'Juros da poupança';
    case 'Into savings': return 'Depósito na poupança';
    case 'Out of savings': return 'Saque da poupança';
    case 'Cards on the bus': return 'Cartas no ônibus';
    case 'Won the phone quiz': return 'Prêmio do quiz';
    default: return text.replace(/^Bought /, 'Compra · ').replace(/^Sold /, 'Venda · ').replace(/^Forced sale /, 'Venda forçada · ');
  }
}

export function BankScreen({ career, onBack, onMoney, pt = false }: {
  pt?: boolean;
  career: CareerState;
  onBack: () => void;
  onMoney: (a: MoneyAction) => void;
}) {
  const bank = bankSummary(career);
  const wage = localizeMoneyGrouped(`€${career.weeklyWage}`);
  const note = rateNote();
  const free = spendable(career);
  return (
    <>
      <AppHeader title={pt ? '🏦 Banco' : '🏦 Bank'} backLabel={pt ? 'Início' : 'Home'} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-center">
          <div className="text-[10px] uppercase tracking-widest text-white/70 font-bold">{pt ? 'Patrimônio total' : 'Everything you have'}</div>
          <div className="text-2xl font-black break-words">{formatNetWorth(bank.total)}</div>
          <div className="text-[10px] text-white/70">{pt ? `Salário semanal de ${wage}` : `wage ${wage} a week`}</div>
          {note && <div className="mt-1 text-[10px] text-white/70">{pt
            ? `Conversão de euros com taxas de ${new Date(RATES_AS_OF).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}`
            : note}</div>}
        </div>

        <div className="grid grid-cols-3 gap-1 break-words text-center">
          <div className="rounded-xl bg-white/5 px-1 py-2"><div className="text-xs font-black">{formatNetWorth(bank.cash)}</div><div className="text-[9px] text-white/70">{pt ? 'Na conta' : 'in the account'}</div></div>
          <div className="rounded-xl bg-white/5 px-1 py-2"><div className="text-xs font-black text-emerald-300">{formatNetWorth(bank.vault)}</div><div className="text-[9px] text-white/70">{pt ? 'Poupança' : 'savings'}</div></div>
          <div className="rounded-xl bg-white/5 px-1 py-2"><div className="text-xs font-black text-sky-300">{formatNetWorth(bank.invested)}</div><div className="text-[9px] text-white/70">{pt ? 'Investido' : 'invested'}</div></div>
        </div>

        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-2">
          <div className="flex flex-wrap gap-1 items-center justify-between">
            <span className="text-[11px] font-black">{pt ? 'Poupança' : '💷 Savings'}</span>
            <span className="text-[10px] text-emerald-300 font-bold">{pt ? 'Rende 2,5% por temporada' : 'pays 2.5% a season, never loses'}</span>
          </div>
          <p className="text-[10px] text-white/70 leading-snug">{pt ? 'Escolha quanto do saldo disponível quer guardar. Você pode sacar quando precisar.' : 'Boring, safe, and better than leaving it in the current account doing nothing.'}</p>
          <div className="flex gap-1.5">
            <Chip label={pt ? 'Guardar 25%' : 'Save 25%'} disabled={free < 0.2} onClick={() => onMoney({ t: "deposit", amount: free * 0.25 })} />
            <Chip label={pt ? 'Guardar metade' : 'Save half'} disabled={free < 0.1} onClick={() => onMoney({ t: "deposit", amount: free * 0.5 })} />
            <Chip label={pt ? 'Guardar tudo' : 'Save it all'} disabled={free < 0.05} onClick={() => onMoney({ t: "deposit", amount: free })} />
          </div>
          <div className="flex gap-1.5">
            <Chip tone="sell" label={pt ? 'Sacar metade' : 'Take out half'} disabled={bank.vault < 0.02} onClick={() => onMoney({ t: "withdraw", amount: bank.vault * 0.5 })} />
            <Chip tone="sell" label={pt ? 'Sacar tudo' : 'Take it all out'} disabled={bank.vault < 0.01} onClick={() => onMoney({ t: "withdraw", amount: bank.vault })} />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-1">
          <div className="flex flex-wrap gap-1 items-center justify-between pb-1">
            <span className="text-[11px] font-black">{pt ? 'Extrato' : '📄 Statement'}</span>
            <span className="text-[9px] text-white/70">{pt ? `Últimos ${MAX_LEDGER} registros` : `last ${MAX_LEDGER} only`}</span>
          </div>
          {bank.entries.length === 0 ? (
            <p className="text-[10px] text-white/70 py-3 text-center">{pt ? 'Ainda não há movimentações. Faça um depósito ou uma compra.' : 'Nothing yet. Save something or buy something.'}</p>
          ) : (
            bank.entries.map((e, i) => (
              <div key={i} className="flex flex-wrap gap-1 items-center justify-between break-words text-[11px] py-1 border-b border-white/5 last:border-0">
                <span className="min-w-0 break-words text-white/70">{statementLabel(e.t, pt)}</span>
                <span className="flex items-center gap-2 shrink-0 pl-2">
                  <span className="text-[9px] text-white/70">{e.y}</span>
                  <span className={`font-black ${e.a >= 0 ? "text-emerald-400" : "text-white/70"}`}>{e.a >= 0 ? "+" : ""}{formatNetWorth(e.a)}</span>
                </span>
              </div>
            ))
          )}
          <p className="text-[9px] text-white/70 pt-1.5">{pt ? 'Os registros mais antigos saem do extrato para limitar o tamanho do jogo salvo.' : 'Older lines drop off so your save does not grow forever.'}</p>
        </div>

        <div className="rounded-xl bg-white/5 p-2.5 flex flex-wrap gap-1 items-center justify-between text-[10px]">
          <span className="text-white/70">{pt ? 'Ganhos em investimentos' : 'Made on investments'}</span>
          <span><span className="text-emerald-400 font-black">{formatNetWorth(bank.won)}</span> <span className="text-white/70">/</span> <span className="text-red-400 font-black">{formatNetWorth(bank.lost)}</span> <span className="text-white/70">{pt ? 'perdidos' : 'lost'}</span></span>
        </div>
      </div>
    </>
  );
}

/* ─── the market ─────────────────────────────────────────────────────────── */

const marketDescriptions: Record<string, string> = {
  ladder: 'Um pouco de tudo. Um fundo diversificado, sem grandes emoções.',
  bricks: 'Apartamentos em cima das lojas da sua cidade natal.',
  cleats: 'Fabrica chuteiras para metade da liga.',
  screens: 'Vende direitos de transmissão, publicidade e melhores momentos.',
  spark: 'Uma moeda criada pelo primo de um amigo. Pode dobrar de valor ou cair pela metade.',
};

function priceLabel(label: string, pt: boolean) {
  if (!pt) return label;
  switch (label) {
    case 'way under what it usually goes for': return 'Muito abaixo do preço habitual';
    case 'cheaper than usual': return 'Abaixo do preço habitual';
    case 'about what it usually goes for': return 'Perto do preço habitual';
    case 'dearer than usual': return 'Acima do preço habitual';
    case 'way over what it usually goes for': return 'Muito acima do preço habitual';
    default: return label;
  }
}

export function MarketScreen({ career, onBack, onOpen, pt = false }: {
  pt?: boolean;
  career: CareerState;
  onBack: () => void;
  onOpen: (id: string) => void;
}) {
  const m = ensureMoney(career);
  const invested = ASSETS.reduce((s, a) => s + holdingValue(m, a.id), 0);
  return (
    <>
      <AppHeader title={pt ? '📈 Mercado' : '📈 Market'} backLabel={pt ? 'Início' : 'Home'} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-2 px-1 text-[11px] text-white/75">
          <span>{pt ? 'Disponível ' + formatNetWorth(spendable(career)) : 'You have ' + formatNetWorth(spendable(career)) + ' to put in'}</span>
          <span>{pt ? 'Investido' : 'holding'} {formatNetWorth(invested)}</span>
        </div>
        {ASSETS.map(a => {
          const read = priceRead(m, a.id);
          const move = lastMove(m, a.id);
          const held = holdingValue(m, a.id);
          const gain = unrealised(m, a.id);
          return (
            <button
              key={a.id}
              onClick={() => onOpen(a.id)}
              className="w-full text-left rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 px-3 py-2.5 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-xl leading-none">{a.emoji}</span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black break-words">{a.name}</span>
                    <span className="text-xs font-black shrink-0">{Math.round(m.price[a.id])}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] leading-tight ${read.tone}`}>{priceLabel(read.label, pt)}</span>
                    <span className={`text-[10px] font-bold shrink-0 ${move > 0 ? "text-emerald-400" : move < 0 ? "text-red-400" : "text-white/70"}`}>
                      {move > 0 ? "+" : ""}{move}%
                    </span>
                  </span>
                </span>
              </div>
              {held > 0 && (
                <div className="text-[11px] text-sky-300 pt-1 pl-8">
                  {pt ? 'Posição' : 'You hold'} {formatNetWorth(held)} · {gain > 0 ? '+' : ''}{formatNetWorth(gain)}
                </div>
              )}
            </button>
          );
        })}
        <p className="text-[11px] text-white/70 text-center px-2 pt-1">
          {pt ? 'Os preços mudam a cada temporada e podem continuar caindo. A taxa é de 1% por operação.'
            : 'Prices move every season whether you look or not. Cheap can get cheaper. There is a 1% fee each way.'}
        </p>
      </div>
    </>
  );
}

export function AssetScreen({ career, assetId, onBack, onMoney, pt = false }: {
  pt?: boolean;
  career: CareerState;
  assetId: string;
  onBack: () => void;
  onMoney: (a: MoneyAction) => void;
}) {
  const m = ensureMoney(career);
  const market = pt ? 'Mercado' : 'Market';
  const def = ASSETS.find(a => a.id === assetId);
  const free = spendable(career);
  if (!def) {
    return (
      <>
        <AppHeader title={market} backLabel={market} onBack={onBack} />
        <div className="flex-1 flex items-center justify-center text-xs text-white/75">{pt ? 'Ativo indisponível.' : 'That one is not listed.'}</div>
      </>
    );
  }
  const read = priceRead(m, def.id);
  const move = lastMove(m, def.id);
  const held = holdingValue(m, def.id);
  const pnl = unrealised(m, def.id);
  const hist = m.hist[def.id] ?? [];
  const riskWord = pt ? ({ steady: 'Estável', bumpy: 'Oscilante', wild: 'Volátil' })[def.risk]
    : def.risk === "steady" ? "Steady" : def.risk === "bumpy" ? "Bumpy" : "Wild";
  const riskTone = def.risk === "steady" ? "text-emerald-400" : def.risk === "bumpy" ? "text-amber-400" : "text-red-400";
  return (
    <>
      <AppHeader title={`${def.emoji} ${def.name}`} backLabel={market} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-3xl font-black leading-none">{Math.round(m.price[def.id])}</div>
              <div className={`text-[10px] font-bold ${move > 0 ? "text-emerald-400" : move < 0 ? "text-red-400" : "text-white/70"}`}>
                {move > 0 ? "+" : ""}{move}% {pt ? 'na última temporada' : 'last season'}
              </div>
            </div>
            <div className="text-right">
              <div className={`text-[11px] font-black ${riskTone}`}>{riskWord}</div>
              <div className="text-[9px] text-white/70">{pt ? 'Preço inicial' : 'started at'} {PAR}</div>
            </div>
          </div>
          <Spark pt={pt} points={hist} up={move >= 0} />
          <div className={`text-[11px] font-bold text-center ${read.tone}`}>{priceLabel(read.label, pt)}</div>
        </div>

        <p className="text-[10px] text-white/75 leading-snug px-1">{pt ? marketDescriptions[def.id] ?? def.blurb : def.blurb}</p>

        <div role="status" className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-0.5">
          <Row label={pt ? 'Disponível' : 'You have to spend'} value={formatNetWorth(free)} />
          <Row label={pt ? 'Posição' : 'You are holding'} value={formatNetWorth(held)} tone={held > 0 ? "text-sky-300" : "text-white/70"} />
          {held > 0 && <Row label={pt ? 'Variação antes da venda' : 'Change before sale'} value={`${pnl >= 0 ? "+" : ""}${formatNetWorth(pnl)}`} tone={pnl >= 0 ? "text-emerald-400" : "text-red-400"} />}
        </div>

        <MarketOrders career={career} pt={pt} id={def.id} onMoney={onMoney} />
      </div>
    </>
  );
}

/* ─── My Life, the shop, moved off the season page ───────────────────────── */

const CATEGORIES: { key: SpendingCategory; label: string; emoji: string }[] = [
  { key: "property", label: "Where you live", emoji: "🏠" },
  { key: "vehicle", label: "What you drive", emoji: "🏎️" },
  { key: "performance", label: "Your football", emoji: "⚡" },
  { key: "lifestyle", label: "Day to day", emoji: "✨" },
  { key: "family", label: "Family and giving", emoji: "❤️" },
  { key: "flex", label: "Pure flex", emoji: "💎" },
  { key: "investment", label: "Businesses", emoji: "💼" },
  { key: "shady", label: "The other list", emoji: "🕶️" },
];

export function ShopScreen({ career, onBack, onOpen }: {
  career: CareerState;
  onBack: () => void;
  onOpen: (cat: SpendingCategory) => void;
}) {
  const owned = career.purchasedItems ?? [];
  const shady = (career.corruptionHeat ?? 0) > 0 || (career.dirtyMoney ?? 0) > 0;
  const cats = CATEGORIES.filter(c => c.key !== "shady" || shady);
  return (
    <>
      <AppHeader title="🛒 My Life" backLabel="Home" onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <div className="flex items-center justify-between text-[10px] text-white/50 px-0.5">
          <span>{formatNetWorth(spendable(career))} to spend</span>
          <span>{owned.length} things owned</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {cats.map(c => {
            const n = SPENDING_ITEMS.filter(i => i.category === c.key && !(i.oneTime && owned.includes(i.id))).length;
            return (
              <button
                key={c.key}
                onClick={() => onOpen(c.key)}
                className={`rounded-2xl border p-3 text-left transition-colors ${
                  c.key === "shady"
                    ? "border-red-500/30 bg-red-500/5 hover:bg-red-500/15"
                    : "border-white/10 bg-white/5 hover:bg-white/10"
                }`}
              >
                <div className="text-2xl">{c.emoji}</div>
                <div className="text-[11px] font-black leading-tight pt-1">{c.label}</div>
                <div className="text-[9px] text-white/40">{n} left to buy</div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

export function ShopCategoryScreen({ career, cat, onBack, onBuy }: {
  career: CareerState;
  cat: SpendingCategory;
  onBack: () => void;
  onBuy: (id: string) => void;
}) {
  const owned = career.purchasedItems ?? [];
  const meta = CATEGORIES.find(c => c.key === cat);
  const items = useMemo(() => SPENDING_ITEMS.filter(i => i.category === cat), [cat]);
  return (
    <>
      <AppHeader title={`${meta?.emoji ?? "🛒"} ${meta?.label ?? cat}`} backLabel="My Life" onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {items.map(item => {
          const isOwned = item.oneTime && owned.includes(item.id);
          /* Mirrored from purchaseSpendingItem so a button never lies about
             what it will do when you press it. */
          const canAfford = item.cost === 0 || career.netWorth >= item.cost * 0.5;
          const meetsMin = !item.minNetWorth || career.netWorth >= item.minNetWorth;
          const meetsFame = !item.minPopularity || career.popularity >= item.minPopularity;
          const meetsDirty = !item.requiresDirty || (career.dirtyMoney ?? 0) > 0;
          const blocked = !canAfford || !meetsMin || !meetsFame || !meetsDirty;
          const lock = !meetsFame
            ? `needs ${item.minPopularity} popularity`
            : !meetsDirty
              ? "needs money nobody can trace"
              : !meetsMin
                ? `needs ${formatNetWorth(item.minNetWorth || 0)} to your name`
                : !canAfford ? "you cannot afford this yet" : null;
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-2.5 ${
                isOwned ? "border-emerald-500/30 bg-emerald-500/5"
                  : blocked ? "border-white/5 bg-white/5 opacity-55"
                    : "border-white/10 bg-white/5"
              }`}
            >
              <div className="flex items-start gap-2">
                <span className="text-lg leading-none pt-0.5">{item.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11.5px] font-black truncate">{item.name}</span>
                    {isOwned && <span className="text-[8px] px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black shrink-0">OWNED</span>}
                  </div>
                  <p className="text-[10px] text-white/50 leading-snug">{localizeMoneyGrouped(item.description)}</p>
                  {item.effect && <p className="text-[10px] text-amber-300/90 leading-snug pt-0.5">⚡ {localizeMoneyGrouped(item.effect)}</p>}
                  {!isOwned && lock && <p className="text-[10px] text-red-400/80 pt-0.5">🔒 {lock}</p>}
                  {item.monthlyCost ? <p className="text-[9px] text-white/35 pt-0.5">then {formatNetWorth(item.monthlyCost)} a year, every year</p> : null}
                </div>
                {!isOwned && (
                  <button
                    onClick={() => onBuy(item.id)}
                    disabled={blocked}
                    className={`shrink-0 text-[10px] font-black px-2.5 py-1.5 rounded-lg transition-colors ${
                      blocked ? "bg-white/5 text-white/25" : "bg-emerald-600 hover:bg-emerald-500 text-black active:scale-95"
                    }`}
                  >
                    {item.cost > 0 ? formatNetWorth(item.cost) : "Hire"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ─── the game inside the game ───────────────────────────────────────────── */

export function ArcadeScreen({ career, onBack, onMoney, pt = false }: {
  career: CareerState;
  onBack: () => void;
  onMoney: (a: MoneyAction) => void;
  pt?: boolean;
}) {
  const m = ensureMoney(career);
  const year = career.seasons.at(-1)?.year ?? 2020;
  const playedThisSeason = m.aYear === year;
  const questions = useMemo(() => arcadeQuestions(career, pt), [career, pt]);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [startingMorale, setStartingMorale] = useState<number | null>(null);
  const q = questions[step];
  const picked = answers[step];
  const right = answers.filter((answer, i) => questions[i]?.answer === answer).length;
  const prompt = useRef<HTMLParagraphElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const feedbackId = useId();

  useLayoutEffect(() => {
    // The selected answer becomes disabled, then the advance button disappears.
    // Keep both transitions inside the handset for keyboard players.
    if (result.current) result.current.focus();
    else if (picked !== undefined) nextButton.current?.focus();
    else if (step > 0) prompt.current?.focus();
  }, [step, picked, playedThisSeason]);

  const next = () => {
    if (picked === undefined || playedThisSeason) return;
    if (step + 1 === questions.length) {
      setStartingMorale(career.morale);
      onMoney({ t: "arcade", right });
    } else setStep(step + 1);
  };

  return (
    <>
      <AppHeader title="🎮 DoUKnowBall" backLabel={pt ? "Início" : "Home"} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-3 space-y-3 break-words">
        {playedThisSeason && startingMorale !== null ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center space-y-2">
            <div ref={result} tabIndex={-1} role="heading" aria-level={3} className="text-4xl font-black">{right}/3</div>
            <p className="text-xs text-white/85 leading-snug">
              {right === 3
                ? pt ? `Acertou todas! Você ganhou ${formatNetWorth(ARCADE_PRIZE)}.` : `Three from three. You earned ${formatNetWorth(ARCADE_PRIZE)}.`
                : pt ? "O prêmio é para quem acerta as três. Tente de novo na próxima temporada." : "A perfect round earns the prize. Try again next season."}
            </p>
            {career.morale > startingMorale && (
              <p className="text-xs text-emerald-300">{pt ? "Moral" : "Morale"} +{career.morale - startingMorale}</p>
            )}
            <ol className="text-left space-y-2 py-1">
              {questions.map((item, i) => (
                <li key={i} className="text-[11px] leading-snug border-t border-white/10 pt-2">
                  <p className="font-semibold">{item.q}</p>
                  {item.answer !== answers[i] && <p className="text-amber-200">{pt ? "Sua resposta" : "You chose"} · {item.options[answers[i]]}</p>}
                  <p className="text-emerald-200">{pt ? "Resposta certa" : "Correct answer"} · {item.options[item.answer]}</p>
                </li>
              ))}
            </ol>
            <button onClick={onBack} className="min-h-11 w-full text-xs font-black px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20">
              {pt ? "Voltar ao início" : "Put it away"}
            </button>
          </div>
        ) : playedThisSeason || questions.length < 3 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center space-y-2">
            <div className="text-3xl">🎮</div>
            <p className="text-xs text-white/80 leading-snug">
              {playedThisSeason
                ? pt ? "Você já jogou. Volte na próxima temporada." : "You played this round. Come back next season."
                : pt ? "Ainda faltam dados para três perguntas. Jogue mais uma temporada." : "Play another season to unlock three questions about your career."}
            </p>
            {m.aPlays > 0 && <p className="text-[11px] text-white/70">{pt
              ? `Recorde de acertos · ${m.aBest}/3 · Rodadas disputadas · ${m.aPlays}`
              : `Best round · ${m.aBest}/3 · Rounds played · ${m.aPlays}`}</p>}
          </div>
        ) : q ? (
          <>
            <div className="flex flex-wrap items-center justify-between text-[11px] text-white/75 px-0.5">
              <span>{pt ? `Pergunta ${step + 1} de ${questions.length}` : `Question ${step + 1} of ${questions.length}`}</span>
              <span>{pt ? `Acertos · ${right}` : `${right} right so far`}</span>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <p ref={prompt} tabIndex={-1} className="text-[13px] font-black leading-snug">{q.q}</p>
            </div>
            <div className="space-y-1.5">
              {q.options.map((o, i) => {
                const state = picked === undefined ? "idle" : i === q.answer ? "right" : i === picked ? "wrong" : "dim";
                return (
                  <button
                    key={i}
                    onClick={() => setAnswers(prev => prev.length === step ? [...prev, i] : prev)}
                    disabled={picked !== undefined}
                    className={`min-h-11 w-full text-left rounded-xl px-3 py-2 text-[12px] font-bold border transition-colors ${
                      state === "right" ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-200"
                        : state === "wrong" ? "border-red-500/60 bg-red-500/20 text-red-200"
                          : state === "dim" ? "border-white/5 bg-white/5 text-white/60"
                            : "border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/25"
                    }`}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
            {picked !== undefined && (
              <div className="space-y-2 motion-safe:animate-fade-in">
                <div id={feedbackId} className="text-[11px] text-white/80 leading-snug text-center">
                  <p className="font-black">{picked === q.answer
                    ? pt ? "Acertou!" : "Correct!"
                    : pt ? `Resposta certa · ${q.options[q.answer]}` : `Correct answer · ${q.options[q.answer]}`}</p>
                  <p>{q.source}</p>
                </div>
                <button ref={nextButton} aria-describedby={feedbackId} onClick={next} className="min-h-11 w-full rounded-xl bg-sky-700 hover:bg-sky-600 px-3 py-2 text-[12px] font-black">
                  {step + 1 >= questions.length ? (pt ? "Ver resultado" : "See how you did") : (pt ? "Próxima" : "Next one")}
                </button>
              </div>
            )}
          </>
        ) : null}
      </div>
    </>
  );
}

/* ─── the card school on the bus ─────────────────────────────────────────────
   Read the long note in soccerMoney.ts before changing anything here. The odds
   and the lifetime record are on the screen because they have to be, not
   because there was space. */

export function CardsScreen({ career, onBack, onMoney }: {
  career: CareerState;
  onBack: () => void;
  onMoney: (a: MoneyAction) => void;
}) {
  const m = ensureMoney(career);
  const status = cardStatus(career);
  const cap = cardCap(career);
  const down = m.cNet < 0;
  return (
    <>
      <AppHeader title="🃏 Cards on the bus" backLabel="Home" onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-1.5">
          <p className="text-[11px] text-white/70 leading-snug">
            Six hours to an away game and the card school is running down the back. Sitting in is how a dressing room takes to you.
          </p>
          <p className="text-[11px] text-white/70 leading-snug">
            You win about {Math.round(CARD_WIN * 100)} hands in 100, and a winning hand pays {CARD_PAYS} times what you put in. Do that maths and you are losing money slowly. That is what this is.
          </p>
        </div>

        <div className={`rounded-2xl border p-3 text-center ${down ? "border-red-500/30 bg-red-500/5" : "border-white/10 bg-white/5"}`}>
          <div className="text-[10px] uppercase tracking-widest text-white/45 font-bold">Your record on the bus</div>
          <div className={`text-2xl font-black ${down ? "text-red-400" : m.cNet > 0 ? "text-emerald-400" : ""}`}>
            {m.cNet >= 0 ? "+" : ""}{formatNetWorth(m.cNet)}
          </div>
          <div className="text-[10px] text-white/45">over {m.cPlays} {m.cPlays === 1 ? "sitting" : "sittings"}</div>
        </div>

        {status.open ? (
          <>
            <button
              onClick={() => onMoney({ t: "cards", stake: cap })}
              className="w-full rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-2.5 text-[12px] font-black text-amber-200"
            >
              Sit in for {formatNetWorth(cap)}
            </button>
            <button
              onClick={onBack}
              className="w-full rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-2 text-[11px] font-bold text-white/70"
            >
              Keep your headphones on
            </button>
          </>
        ) : (
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-center">
            <p className="text-[11px] text-white/60 leading-snug">{status.why}</p>
          </div>
        )}

        <p className="text-[9px] text-white/35 leading-snug text-center px-1">
          One sitting a season, never more than {formatNetWorth(CARD_MAX)}, and it stops for good if you ever get {formatNetWorth(CARD_SHUT)} down. Nobody is losing a career on this bus.
        </p>
      </div>
    </>
  );
}
