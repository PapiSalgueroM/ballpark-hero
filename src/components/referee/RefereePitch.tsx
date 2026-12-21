import { useId } from 'react';
import type { Incident } from '@/lib/refereeIncidents';

const names: Record<Incident['scene'], string> = {
  area: 'Contact', line: 'Goal line', card: 'Challenge', restart: 'Restart', advantage: 'Advantage',
  rebound: 'Rebound', official: 'Official', return: 'Penalty', shield: 'Obstruction',
  flag: 'Pass released', keeper: 'Keeper', hand: 'Handball',
};

export function RefereePitch({ incident }: { incident?: Incident }) {
  const id = useId();
  const off = incident?.offside;
  // The yardage near the goal is enlarged so close calls still have a
  // readable distance scale. The text gives the precise recorded distances.
  const scale = (distance: number) => 328 - 8.25 * distance;
  const runner = off ? scale(off.runner) : 203;
  const defender = off ? scale(off.defender) : 248;
  const ball = off ? scale(off.ball) : 125;
  const flag = incident?.scene === 'flag';
  const dot = (x: number, y: number, home: boolean, key: string) => <g key={key} transform={`translate(${x} ${y})`}>
    <ellipse cy="3.3" rx="6" ry="4" fill="#071c20" opacity=".55" />
    <circle r="5.5" stroke={home ? '#c7f9ef' : '#ffe4ac'} strokeWidth="1.4" fill={home ? '#0bbca4' : '#ee8639'} />
    <path d="M-3 0H3" stroke="#0a2024" strokeWidth="1.7" />
  </g>;
  const x = incident ? ({ card: 147, advantage: 152, rebound: 305, official: 83, return: 278, shield: 93, flag: ball, line: 325, hand: 274, keeper: 298, area: 248, restart: 329 })[incident.scene] : 163;
  const y = flag ? 103 : incident?.scene === 'official' ? 91 : 79;
  return (
    <figure className="overflow-hidden rounded-2xl border border-emerald-100/15 bg-[#0c302b] text-[#d7ffed]">
      <svg viewBox="0 0 350 156" aria-hidden className="block w-full">
        <defs>
          <pattern id={id} width="60" height="156" patternUnits="userSpaceOnUse">
            <rect width="60" height="156" fill="#124c3e" />
            <rect width="30" height="156" fill="#114438" />
          </pattern>
        </defs>
        <rect width="350" height="156" fill={`url(#${id})`} />
        <g stroke="#b6f4dd" opacity=".59" fill="none" strokeWidth="1">
          <path d="M-2 9H328V147H-2M47 9V147M328 26H248V130H328M328 53H302V103H328M328 63H339V93H328" />
          <circle cx="47" cy="78" r="34" />
          <circle cx="47" cy="78" r="1.5" fill="white" />
          <path d="M248 55Q221 78 248 101M318 9a10 10 0 0 0 10 10M318 147a10 10 0 0 1 10-10"/>
          <circle cx="278" cy="78" r="1.5" fill="white" />
        </g>
        {flag && <path d={`M${defender} 10V146`} stroke="#ffd27e" strokeDasharray="4 3" strokeWidth="1.8" />}
        {!off && [[99, 39], [126, 113], [174, 33], [206, 122], [202, 68]].map(([px, py], i) => dot(px, py, true, 'a' + i))}
        {!off && [[176, 116], [206, 40], [244, 48], [254, 100], [283, 67]].map(([px, py], i) => dot(px, py, false, 'd' + i))}
        {dot(314, 88, false, 'goalkeeper')}
        {off && <>
          {dot(runner, 47, true, 'runner')}
          {dot(defender, 73, false, 'defender')}
          {dot(ball - 10, 111, true, 'passer')}
          <g fontSize="10" fill="#f2fff9" fontWeight="bold">
            <text x={runner} y="34" textAnchor="middle">Runner {off.runner} m</text>
            <text x={defender + 11} y="76">Defender {off.defender} m</text>
            <text x={ball} y="130" textAnchor="middle">Ball {off.ball} m</text>
          </g>
        </>}
        <path d={`M83 91 L${x} ${y}`} stroke="#e2ff89" opacity=".8" strokeDasharray="3 4" />
        <circle cx={x} cy={y} r="13" fill="#e2ff89" fillOpacity=".14" stroke="#e2ff89" />
        <circle cx={x} cy={y} r="4" fill="#fff" stroke="#09362d" />
        <g transform="translate(83 91)">
          <rect width="12" height="12" x="-6" y="-6" rx="3" fill="#e2ff89" stroke="#08332a" />
          <text y="3" textAnchor="middle" fontSize="8" fill="#123228" fontWeight="900">R</text>
        </g>
      </svg>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
        <span className="font-bold text-[#e2ff89]">{incident ? names[incident.scene] : 'Field of play'}</span>
        <span>Illustration · Attack →</span>
      </figcaption>
    </figure>
  );
}
