import type { CMPlayer } from './clubManager';

export type DismissalPlan =
  | { mode: 'rebuild'; outletId: string; defenderId: string; decision: 'auto' | 'ask' }
  | { mode: 'outlet'; outletId: string; decision: 'auto' | 'ask' };

export interface DismissalPlayer { id: string; name: string; generated?: true }
export interface DismissalReceipt {
  mode: DismissalPlan['mode'];
  status: 'applied' | 'unavailable' | 'stood-down';
  minute: number;
  plus?: number;
  sentOff: DismissalPlayer;
  outlet: DismissalPlayer;
  defender?: DismissalPlayer;
  shape?: '4-4-1' | '3-4-2';
  reason?: string;
}

export function isDismissalPlan(value: unknown): value is DismissalPlan {
  if (!value || typeof value !== 'object') return false;
  const plan = value as Partial<DismissalPlan>;
  if (typeof plan.outletId !== 'string' || !plan.outletId.trim() || (plan.decision !== 'auto' && plan.decision !== 'ask')) return false;
  const keys = Object.keys(plan).length;
  return plan.mode === 'outlet' ? keys === 3 : plan.mode === 'rebuild' && keys === 4
    && typeof plan.defenderId === 'string' && !!plan.defenderId.trim() && plan.defenderId !== plan.outletId;
}

export function dismissalPlayer(player: CMPlayer): DismissalPlayer {
  return { id: player.id, name: player.name, ...(player.generated ? { generated: true } : {}) };
}

function isReceiptPlayer(value: unknown): value is DismissalPlayer {
  if (!value || typeof value !== 'object') return false;
  const p = value as Partial<DismissalPlayer>;
  return typeof p.id === 'string' && !!p.id.trim() && typeof p.name === 'string' && !!p.name.trim()
    && (p.generated === undefined || p.generated === true);
}

export function isDismissalReceipt(value: unknown): value is DismissalReceipt {
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<DismissalReceipt>;
  if ((r.mode !== 'rebuild' && r.mode !== 'outlet') || !isReceiptPlayer(r.sentOff) || !isReceiptPlayer(r.outlet)
    || (r.mode === 'rebuild' ? !isReceiptPlayer(r.defender) : r.defender !== undefined)
    || !Number.isSafeInteger(r.minute) || r.minute! < 1 || r.minute! > 120
    || (r.plus !== undefined && (!Number.isSafeInteger(r.plus) || r.plus <= 0 || ![45,90,120].includes(r.minute!)))
    || (r.reason !== undefined && typeof r.reason !== 'string')) return false;
  if (r.status === 'applied') return r.shape === (r.mode === 'rebuild' ? '4-4-1' : '3-4-2');
  return (r.status === 'unavailable' || r.status === 'stood-down') && r.shape === undefined;
}
