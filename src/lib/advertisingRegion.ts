// Keep only the applicable default in memory for this document.
const optInCountries = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH AX GF GP MQ RE YT MF GI SJ'.split(' '));
const countries = new Set(('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ ' +
  'NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ ' +
  'TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW').split(' '));

type AdvertisingRegion = 'pending' | 'europe' | 'us' | 'outside' | 'india' | 'opt-in' | 'unknown';
// India's broader DPDP provisions take effect on May 13, 2027, local time.
const indiaDefaultEnd = Date.parse('2027-05-12T18:30:00Z');
function classifyTrace(trace: string, host: string): Exclude<AdvertisingRegion, 'pending'> {
  const codes = [...trace.matchAll(/^loc=([^\r\n]*)$/gm)];
  const hosts = [...trace.matchAll(/^h=([^\r\n]*)$/gm)];
  if (hosts.length !== 1 || hosts[0][1] !== host || codes.length !== 1 || !countries.has(codes[0][1])) return 'unknown';
  const country = codes[0][1];
  if (optInCountries.has(country)) return 'europe';
  if (country === 'US') return 'us';
  if (country === 'AU' || country === 'NZ') return 'outside';
  return country === 'IN' ? 'india' : 'opt-in';
}

const permitsRegionalAds = (region: AdvertisingRegion) => region === 'us' || region === 'outside' ||
  (region === 'india' && Date.now() < indiaDefaultEnd);
export function allowsRegionalAds(trace: string, host: string): boolean {
  return permitsRegionalAds(classifyTrace(trace, host));
}

let region: AdvertisingRegion = 'pending';
let lookup: Promise<void> | undefined;
export const hasRegionalAdDefault = () => permitsRegionalAds(region);
export const hasRegionalAnalyticsDefault = () => region === 'us';
export const regionalAdDefaultDeadline = () => region === 'india' ? indiaDefaultEnd : null;
export const requiresRegionalAdNotice = () => region !== 'us' && hasRegionalAdDefault();
export const regionalLookupFailed = () => region === 'unknown';
export const regionalLookupPending = () => region === 'pending' && typeof window !== 'undefined' && location.origin === 'https://douknowball.com' && !Reflect.get(window, '__DUKB_PRERENDER__');
export function getAdvertisingRegion(): AdvertisingRegion {
  if (region === 'india' && Date.now() >= indiaDefaultEnd) return 'opt-in';
  return region === 'pending' && !regionalLookupPending() ? 'unknown' : region;
}

export function resolveAdvertisingRegion(): Promise<void> {
  if (lookup) return lookup;
  if (location.origin !== 'https://douknowball.com' || Reflect.get(window, '__DUKB_PRERENDER__')) return Promise.resolve();
  lookup = (async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch('/cdn-cgi/trace', {
        cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal,
      });
      if (response.ok && response.headers.get('content-type')?.startsWith('text/plain')) {
        region = classifyTrace(await response.text(), location.hostname);
      }
    } catch { /* A failed country check leaves ads off. */ }
    finally {
      if (region === 'pending') region = 'unknown';
      window.clearTimeout(timeout);
      window.dispatchEvent(new Event('dukb-ad-region-ready'));
    }
  })();
  return lookup;
}
