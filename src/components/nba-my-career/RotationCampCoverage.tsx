type Point = [number, number];
type Coverage = [ball: Point, defenders: Point[], attackers: Point[]];

// Percent positions on the half court, with the basket at the top.
const coverage: Record<string, Coverage> = {
  'ballScreen/0': [[49, 84], [[32, 72], [68, 40]], [[68, 28]]],
  'ballScreen/1': [[49, 88], [[39, 78], [59, 78]], [[63, 54]]],
  'ballScreen/2': [[46, 76], [[63, 68], [65, 33]], [[65, 21], [88, 35]]],
  'wing/0': [[52, 63], [[22, 73]], [[16, 58]]],
  'wing/1': [[29, 55], [[46, 40]], [[17, 38]]],
  'wing/2': [[29, 17], [[28, 31], [37, 21]], [[16, 53]]],
  'post/0': [[68, 32], [[78, 39]], []],
  'post/1': [[67, 29], [[56, 34], [73, 44]], [[15, 43]]],
  'post/2': [[70, 36], [[75, 22], [29, 66]], [[49, 64]]],
  'screen/0': [[82, 64], [[71, 59], [88, 52]], [[49, 52]]],
  'screen/1': [[79, 67], [[69, 59], [34, 54]], [[31, 14]]],
  'screen/2': [[58, 48], [[63, 24], [44, 34]], [[49, 64]]],
  'perimeter/0': [[83, 85], [[49, 28]], [[71, 63]]],
  'perimeter/1': [[51, 76], [[67, 31], [32, 58]], [[69, 42], [29, 44]]],
  'perimeter/2': [[27, 36], [[53, 74]], [[9, 35], [44, 74]]],
  'help/0': [[79, 61], [[67, 56], [25, 43]], [[63, 24], [16, 39]]],
  'help/1': [[74, 42], [[64, 40], [57, 34]], [[68, 22], [10, 35]]],
  'help/2': [[86, 64], [[65, 63], [35, 22]], [[37, 51]]],
  'paint/0': [[56, 48], [[35, 54], [66, 36]], [[35, 66]]],
  'paint/1': [[84, 45], [[63, 26], [37, 14]], [[51, 37]]],
  'paint/2': [[76, 85], [[69, 72]], [[29, 54]]],
  'rebound/0': [[85, 18], [[32, 64], [58, 54]], [[69, 14]]],
  'rebound/1': [[26, 45], [[49, 30]], [[39, 19], [56, 18]]],
  'rebound/2': [[37, 94], [[47, 27]], [[66, 87]]],
};

const marker = 'pointer-events-none absolute grid h-4 w-4 -translate-x-1/2 -translate-y-1/2 place-items-center text-sm font-black leading-none';
export function RotationCampCoverage({ read }: { read: string }) {
  const layout = coverage[read];
  if (!layout) return null;
  const [ball, defenders, attackers] = layout;
  const at = ([x, y]: Point) => ({left: x + '%', top: y + '%'});
  return <div aria-hidden="true">
    {attackers.map((p, i) => <span key={'o'+i} data-rotation-actor="offense" className={marker+' rounded-full border-2 border-white'} style={at(p)} />)}
    {defenders.map((p, i) => <span key={'d'+i} data-rotation-actor="defense" className={marker+' text-sky-200'} style={at(p)}>✕</span>)}
    <span data-rotation-actor="ball" className={marker+' overflow-hidden rounded-full border border-amber-950 bg-orange-300'} style={at(ball)}>
      <span className="absolute inset-y-0 left-1/2 border-l border-orange-900" /><span className="absolute inset-x-0 top-1/2 border-t border-orange-900" />
    </span>
  </div>;
}
