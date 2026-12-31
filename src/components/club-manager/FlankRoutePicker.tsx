import { ClubSelect } from './ClubSelect';
import type { ReactNode } from 'react';
import { isFlankPlan, type FlankPlan } from '@/lib/clubManagerFlank';

const routes = {
  'left/overlap': 'Overlap on the left',
  'right/overlap': 'Overlap on the right',
  'left/underlap': 'Underlap on the left',
  'right/underlap': 'Underlap on the right',
  'left/short': 'Check short on the left',
  'right/short': 'Check short on the right',
  'left/farPost': 'Attack far post from left',
  'right/farPost': 'Attack far post from right',
  'left/hold': 'Protect the left',
  'right/hold': 'Protect the right',
};

function RunDiagram({ plan }: { plan: FlankPlan }) {
  const inside = plan.support === 'underlap';
  const stays = plan.support === 'hold';
  const wide = plan.holdWidth ? 11 : inside ? 17 : 31;
  const end = stays ? wide : inside ? 38 : 9;
  const mirror = (x: number) => plan.side === 'left' ? x : 126 - x;
  if (plan.support === 'short' || plan.support === 'farPost') {
    const short = plan.support === 'short';
    const start = short ? 63 : 107, x = short ? 43 : 73, y = short ? 47 : 13;
    const wing = plan.holdWidth ? 11 : 20;
    return <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
      <svg aria-hidden="true" className="w-32 max-w-full rounded-lg bg-emerald-950" viewBox="0 0 126 88">
        <path d="M4 85V4H122V85 M32 4V29H94V4 M50 4V13H76V4 M53 29Q63 39 73 29" fill="none" stroke="#92c9af" strokeOpacity=".65" />
        <path d={`M${mirror(wing)} 61 Q${mirror(28)} ${short ? 55 : 17} ${mirror(x)} ${y}`} fill="none" stroke="#fff" strokeDasharray="4 3" strokeWidth="2" />
        <path d={`M${mirror(start)} ${short ? 19 : 48} L${mirror(x)} ${y}`} stroke="#fde68a" strokeWidth="2.6" />
        <circle cx={mirror(x)} cy={y} r="4" fill="#fde68a" />
        {[[wing, 61, 'W'], [start, short ? 19 : 48, short ? 'CF' : 'W']].map(([px, py, label]) => <g key={px}>
          <circle cx={mirror(Number(px))} cy={py} r="9" fill="#ecfdf5" />
          <text x={mirror(Number(px))} y={Number(py) + 3} fontSize="9" textAnchor="middle" fontWeight="800" fill="#052e16">{label}</text>
        </g>)}
      </svg>
      <p className="min-w-0 flex-1 basis-28">{short
        ? 'The forward drops towards the winger for an easier pass. Fewer shots, less risk.'
        : 'The winger crosses for a runner at the back post. A missed cross can start a break.'}</p>
    </div>;
  }
  return <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
    <svg aria-hidden="true" className="w-32 max-w-full rounded-lg bg-emerald-950" viewBox="0 0 126 88">
      <path d="M4 85V4H122V85 M32 4V29H94V4 M50 4V13H76V4 M53 29Q63 39 73 29" fill="none" stroke="#92c9af" strokeOpacity=".65" />
      <path d={stays ? `M${mirror(20)} 73 L${mirror(wide)} 42` : `M${mirror(20)} 73 Q${mirror(end)} 54 ${mirror(end)} 21`}
        stroke="#fde68a" strokeWidth="2.6" fill="none" strokeDasharray={stays ? '4 3' : undefined} />
      {!stays && <path d={`M${mirror(end)} 17l-5 9h10z`} fill="#fde68a" />}
      {[[20, 73, 'FB'], [wide, 42, 'W']].map(([x, y, name]) => <g key={name}>
        <circle cx={mirror(Number(x))} cy={y} r="9" fill="#ecfdf5" />
        <text x={mirror(Number(x))} y={Number(y) + 3} fontSize="9" textAnchor="middle" fontWeight="800" fill="#052e16">{name}</text>
      </g>)}
    </svg>
    <p className="min-w-0 flex-1 basis-28">{stays ? 'The fullback feeds the winger and stays back to cover.' : inside
      ? 'The fullback runs inside the winger for a shot. Losing it can leave the flank open.'
      : 'The fullback goes around the winger to set up a chance. Watch the space left behind.'}</p>
  </div>;
}

export function FlankRoutePicker({ title, plan, onChange, children }: {
  title: string;
  plan?: FlankPlan | null;
  onChange: (plan: FlankPlan | null) => void;
  children?: ReactNode;
}) {
  const active = isFlankPlan(plan) ? plan : null;
  const value = active ? `${active.side}/${active.support}` as const : '';
  return <details className="rounded-lg border border-border bg-card px-2">
    <summary className="min-h-11 cursor-pointer py-3 text-xs font-bold">
      {title}{value && <span className="ml-2 font-normal text-muted-foreground">{routes[value]}{active?.holdWidth && ' · Hold width'}</span>}
    </summary>
    <p className="mb-2 text-xs">After three attacks get through on one side, the other team sends help there. Try switching sides.</p>
    <label className="block pb-2 text-xs font-bold">Buildup route
      <ClubSelect
        value={value} onChange={e => {
          const [side, support] = e.target.value.split('/');
          const chosen = { side, support, ...(active?.holdWidth && { holdWidth: true }) };
          onChange(isFlankPlan(chosen) ? chosen : null);
        }}>
        <option value="">Normal buildup</option>
        {Object.entries(routes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </ClubSelect>
    </label>
    {active && <>
      <RunDiagram plan={active} />
      <label className="mb-2 flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-2 text-xs">
        <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={!!active.holdWidth} onChange={e =>
          onChange({ side: active.side, support: active.support, ...(e.target.checked && { holdWidth: true }) })} />
        <span><strong>Hold width</strong><span className="block">{active.support === 'short' ? 'Keep the winger wide. The forward has further to come for the ball.'
          : active.support === 'farPost' ? 'Keep the winger wide for a better crossing angle.'
          : 'Keep the winger near the touchline to open up space inside.'}</span></span>
      </label>
    </>}
    {children}
  </details>;
}
