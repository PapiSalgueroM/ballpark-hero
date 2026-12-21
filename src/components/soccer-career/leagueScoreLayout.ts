// Keep a single accessible score. A long club name gets a full line on
// narrow screens, with its own goal count next to it.
export function scoreLayout(home: string, away: string, inset = false) {
  const long = [home, away].some(name => name.length > 16 || name.split(/\s/).some(word => word.length > (inset ? 8 : 10)));
  return long ? {
    grid: 'max-[410px]:grid-cols-[minmax(0,1fr)_auto] max-[410px]:grid-rows-2 max-[410px]:gap-y-0 max-[410px]:text-left',
    goals: 'max-[410px]:row-span-2 max-[410px]:flex max-[410px]:flex-col max-[410px]:items-center',
    separator: 'max-[410px]:sr-only',
  } : { grid: '', goals: '', separator: '' };
}
