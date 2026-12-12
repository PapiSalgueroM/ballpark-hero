import { parseIsoDate, shortDate } from '@/lib/calDate';

export function QualificationMatchDate({ start, end }: { start: string; end: string }) {
  return <><time dateTime={start}>{shortDate(parseIsoDate(start))}</time>
    {start !== end && <> to <time dateTime={end}>{shortDate(parseIsoDate(end))}</time></>}</>;
}
