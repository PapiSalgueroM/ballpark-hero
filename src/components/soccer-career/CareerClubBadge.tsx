import { luminance } from '@/lib/readableColor';

// A solid team colour makes the painted contrast independent of the card,
// theme and overlays. Never rewrite the saved colour for display.
export function CareerClubBadge({ colour, label, large = false }: { colour: string; label: string; large?: boolean }) {
  const backgroundColor = /^#[0-9a-f]{6}$/i.test(colour) ? colour : '#475569';
  const hex = parseInt(backgroundColor.slice(1), 16);
  const light = luminance({ r: hex >> 16, g: (hex >> 8) & 255, b: hex & 255 });
  const color = (light + 0.05) / 0.05 >= 1.05 / (light + 0.05) ? '#000000' : '#ffffff';
  return <div aria-hidden="true" data-career-club-badge=""
    className={'shrink-0 flex items-center justify-center rounded-lg border-2 border-white/25 font-black '
      + (large ? 'h-12 w-12 text-xl' : 'h-10 w-10 text-sm')}
    style={{ backgroundColor, color }}>{label}</div>;
}
