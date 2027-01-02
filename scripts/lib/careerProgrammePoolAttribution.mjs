// Programme's historical oracle predates these owned pool and playing-size additions.
// Only three pool hunks and two live playing-size rows are removed. Other source stays held.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
export const PROGRAMME_POOL_ADDITIONS = [{"before":"  { id: \"cm-perth-glory\", name: \"Perth Glory\", country: \"Australia\", tier: 4, color: \"#5c2d91\", league: \"A-League\" },\n  { id: \"cm-sydney-fc\", name: \"Sydney FC\", country: \"Australia\", tier: 4, color: \"#6cabdd\", league: \"A-League\" },\n  { id: \"cm-western-sydney-wanderers\", name: \"Western Sydney Wanderers\", country: \"Australia\", tier: 4, color: \"#d02128\", league: \"A-League\" },\n];\n\n/** Every generated league as the career knows it (hand clubs included),\n","file":"src/data/soccerCareerClubPool.ts","id":"club-rows","after":"  { id: \"cm-perth-glory\", name: \"Perth Glory\", country: \"Australia\", tier: 4, color: \"#5c2d91\", league: \"A-League\" },\n  { id: \"cm-sydney-fc\", name: \"Sydney FC\", country: \"Australia\", tier: 4, color: \"#6cabdd\", league: \"A-League\" },\n  { id: \"cm-western-sydney-wanderers\", name: \"Western Sydney Wanderers\", country: \"Australia\", tier: 4, color: \"#d02128\", league: \"A-League\" },\n  { id: \"cm-cremonese\", name: \"Cremonese\", country: \"Italy\", tier: 4, color: \"#e3546c\", league: \"Serie B\" },\n  { id: \"cm-verona\", name: \"Verona\", country: \"Italy\", tier: 4, color: \"#ffdd00\", league: \"Serie B\" },\n  { id: \"cm-pisa\", name: \"Pisa\", country: \"Italy\", tier: 4, color: \"#3a6fc4\", league: \"Serie B\" },\n  { id: \"cm-avellino\", name: \"Avellino\", country: \"Italy\", tier: 4, color: \"#0a7040\", league: \"Serie B\" },\n  { id: \"cm-carrarese\", name: \"Carrarese\", country: \"Italy\", tier: 4, color: \"#f7d417\", league: \"Serie B\" },\n  { id: \"cm-catanzaro\", name: \"Catanzaro\", country: \"Italy\", tier: 4, color: \"#d02128\", league: \"Serie B\" },\n  { id: \"cm-cesena\", name: \"Cesena\", country: \"Italy\", tier: 4, color: \"#d5d5d5\", league: \"Serie B\" },\n  { id: \"cm-empoli\", name: \"Empoli\", country: \"Italy\", tier: 4, color: \"#1a5dad\", league: \"Serie B\" },\n  { id: \"cm-entella\", name: \"Entella\", country: \"Italy\", tier: 4, color: \"#87d8f7\", league: \"Serie B\" },\n  { id: \"cm-juve-stabia\", name: \"Juve Stabia\", country: \"Italy\", tier: 4, color: \"#f7d417\", league: \"Serie B\" },\n  { id: \"cm-mantova\", name: \"Mantova\", country: \"Italy\", tier: 4, color: \"#d02128\", league: \"Serie B\" },\n  { id: \"cm-modena\", name: \"Modena\", country: \"Italy\", tier: 4, color: \"#f7d417\", league: \"Serie B\" },\n  { id: \"cm-padova\", name: \"Padova\", country: \"Italy\", tier: 4, color: \"#d02128\", league: \"Serie B\" },\n  { id: \"cm-palermo\", name: \"Palermo\", country: \"Italy\", tier: 4, color: \"#e75ba5\", league: \"Serie B\" },\n  { id: \"cm-sampdoria\", name: \"Sampdoria\", country: \"Italy\", tier: 4, color: \"#1b5497\", league: \"Serie B\" },\n  { id: \"cm-sudtirol\", name: \"Sudtirol\", country: \"Italy\", tier: 4, color: \"#d02128\", league: \"Serie B\" },\n  { id: \"cm-vicenza\", name: \"Vicenza\", country: \"Italy\", tier: 4, color: \"#d02128\", league: \"Serie B\" },\n  { id: \"cm-arezzo\", name: \"Arezzo\", country: \"Italy\", tier: 4, color: \"#7d1c2a\", league: \"Serie B\" },\n  { id: \"cm-benevento\", name: \"Benevento\", country: \"Italy\", tier: 4, color: \"#f5d800\", league: \"Serie B\" },\n  { id: \"cm-ascoli\", name: \"Ascoli\", country: \"Italy\", tier: 4, color: \"#c9c9c9\", league: \"Serie B\" },\n  { id: \"cm-metz\", name: \"Metz\", country: \"France\", tier: 4, color: \"#a01d3c\", league: \"Ligue 2\" },\n  { id: \"cm-saint-etienne\", name: \"Saint-Etienne\", country: \"France\", tier: 4, color: \"#0a7040\", league: \"Ligue 2\" },\n  { id: \"cm-red-star-fc\", name: \"Red Star FC\", country: \"France\", tier: 4, color: \"#0a7040\", league: \"Ligue 2\" },\n  { id: \"cm-reims\", name: \"Reims\", country: \"France\", tier: 4, color: \"#d02128\", league: \"Ligue 2\" },\n  { id: \"cm-montpellier\", name: \"Montpellier\", country: \"France\", tier: 4, color: \"#1b458f\", league: \"Ligue 2\" },\n  { id: \"cm-nancy\", name: \"Nancy\", country: \"France\", tier: 4, color: \"#d02128\", league: \"Ligue 2\" },\n  { id: \"cm-annecy\", name: \"Annecy\", country: \"France\", tier: 4, color: \"#d02128\", league: \"Ligue 2\" },\n  { id: \"cm-sochaux\", name: \"Sochaux\", country: \"France\", tier: 4, color: \"#f7d417\", league: \"Ligue 2\" },\n  { id: \"cm-dijon\", name: \"Dijon\", country: \"France\", tier: 4, color: \"#d02128\", league: \"Ligue 2\" },\n  { id: \"cm-pau\", name: \"Pau\", country: \"France\", tier: 4, color: \"#f7d417\", league: \"Ligue 2\" },\n  { id: \"cm-guingamp\", name: \"Guingamp\", country: \"France\", tier: 4, color: \"#d02128\", league: \"Ligue 2\" },\n  { id: \"cm-dunkerque\", name: \"Dunkerque\", country: \"France\", tier: 4, color: \"#1b458f\", league: \"Ligue 2\" },\n  { id: \"cm-grenoble\", name: \"Grenoble\", country: \"France\", tier: 4, color: \"#1b458f\", league: \"Ligue 2\" },\n  { id: \"cm-rodez\", name: \"Rodez\", country: \"France\", tier: 4, color: \"#d02128\", league: \"Ligue 2\" },\n  { id: \"cm-clermont\", name: \"Clermont\", country: \"France\", tier: 4, color: \"#d02128\", league: \"Ligue 2\" },\n  { id: \"cm-boulogne\", name: \"Boulogne\", country: \"France\", tier: 4, color: \"#d02128\", league: \"Ligue 2\" },\n  { id: \"cm-laval\", name: \"Laval\", country: \"France\", tier: 4, color: \"#ff6600\", league: \"Ligue 2\" },\n];\n\n/** Every generated league as the career knows it (hand clubs included),\n"},{"before":"  \"HNL\": [[\"Dinamo Zagreb\"], [\"Hajduk Split\"], [\"Gorica\", \"Istra 1961\", \"Lokomotiva Zagreb\", \"Osijek\", \"Rijeka\", \"Rudes\", \"Slaven Belupo\", \"Varazdin\"]],\n  \"Liga MX\": [[\"Tigres UANL\"], [\"Monterrey\"], [\"Club America\"], [\"Toluca\"], [\"Cruz Azul\"], [\"Chivas\"], [\"Leon\"], [\"Pumas\"], [\"Necaxa\"], [\"Atletico San Luis\"], [\"FC Juarez\"], [\"Pachuca\"], [\"Atlante\", \"Atlas\", \"Puebla\", \"Queretaro\", \"Santos Laguna\", \"Tijuana\"]],\n  \"A-League\": [[\"Adelaide United\"], [\"Melbourne City\"], [\"Sydney FC\"], [\"Newcastle Jets\"], [\"Auckland FC\"], [\"Macarthur FC\"], [\"Melbourne Victory\"], [\"Perth Glory\"], [\"Wellington Phoenix\"], [\"Western Sydney Wanderers\"], [\"Brisbane Roar\"], [\"Central Coast Mariners\"]],\n};\n\n/** The first season (start year) the game offers a generated club, for the\n","file":"src/data/soccerCareerClubPool.ts","id":"league-order","after":"  \"HNL\": [[\"Dinamo Zagreb\"], [\"Hajduk Split\"], [\"Gorica\", \"Istra 1961\", \"Lokomotiva Zagreb\", \"Osijek\", \"Rijeka\", \"Rudes\", \"Slaven Belupo\", \"Varazdin\"]],\n  \"Liga MX\": [[\"Tigres UANL\"], [\"Monterrey\"], [\"Club America\"], [\"Toluca\"], [\"Cruz Azul\"], [\"Chivas\"], [\"Leon\"], [\"Pumas\"], [\"Necaxa\"], [\"Atletico San Luis\"], [\"FC Juarez\"], [\"Pachuca\"], [\"Atlante\", \"Atlas\", \"Puebla\", \"Queretaro\", \"Santos Laguna\", \"Tijuana\"]],\n  \"A-League\": [[\"Adelaide United\"], [\"Melbourne City\"], [\"Sydney FC\"], [\"Newcastle Jets\"], [\"Auckland FC\"], [\"Macarthur FC\"], [\"Melbourne Victory\"], [\"Perth Glory\"], [\"Wellington Phoenix\"], [\"Western Sydney Wanderers\"], [\"Brisbane Roar\"], [\"Central Coast Mariners\"]],\n  \"Serie B\": [[\"Pisa\"], [\"Verona\"], [\"Arezzo\", \"Ascoli\", \"Avellino\", \"Benevento\", \"Carrarese\", \"Catanzaro\", \"Cesena\", \"Cremonese\", \"Empoli\", \"Entella\", \"Juve Stabia\", \"Mantova\", \"Modena\", \"Padova\", \"Palermo\", \"Sampdoria\", \"Sudtirol\", \"Vicenza\"]],\n  \"Ligue 2\": [[\"Nantes\"], [\"Saint-Etienne\"], [\"Reims\"], [\"Annecy\", \"Boulogne\", \"Clermont\", \"Dijon\", \"Dunkerque\", \"Grenoble\", \"Guingamp\", \"Laval\", \"Metz\", \"Montpellier\", \"Nancy\", \"Pau\", \"Red Star FC\", \"Rodez\", \"Sochaux\"]],\n};\n\n/** The first season (start year) the game offers a generated club, for the\n"},{"before":"  \"Necaxa\": 2026, \"Puebla\": 2026, \"Queretaro\": 2026, \"Tijuana\": 2026, \"FC Juarez\": 2026, \"Atletico San Luis\": 2026,\n  \"Atlante\": 2026, \"Adelaide United\": 2026, \"Brisbane Roar\": 2026, \"Central Coast Mariners\": 2026,\n  \"Macarthur FC\": 2026, \"Melbourne City\": 2026, \"Newcastle Jets\": 2026, \"Perth Glory\": 2026, \"Sydney FC\": 2026,\n  \"Western Sydney Wanderers\": 2026,\n};\n","file":"src/data/soccerCareerClubPool.ts","id":"club-since","after":"  \"Necaxa\": 2026, \"Puebla\": 2026, \"Queretaro\": 2026, \"Tijuana\": 2026, \"FC Juarez\": 2026, \"Atletico San Luis\": 2026,\n  \"Atlante\": 2026, \"Adelaide United\": 2026, \"Brisbane Roar\": 2026, \"Central Coast Mariners\": 2026,\n  \"Macarthur FC\": 2026, \"Melbourne City\": 2026, \"Newcastle Jets\": 2026, \"Perth Glory\": 2026, \"Sydney FC\": 2026,\n  \"Western Sydney Wanderers\": 2026, \"Cremonese\": 2026, \"Verona\": 2026, \"Pisa\": 2026, \"Avellino\": 2026,\n  \"Carrarese\": 2026, \"Catanzaro\": 2026, \"Cesena\": 2026, \"Empoli\": 2026, \"Entella\": 2026, \"Juve Stabia\": 2026,\n  \"Mantova\": 2026, \"Modena\": 2026, \"Padova\": 2026, \"Palermo\": 2026, \"Sampdoria\": 2026, \"Sudtirol\": 2026,\n  \"Vicenza\": 2026, \"Arezzo\": 2026, \"Benevento\": 2026, \"Ascoli\": 2026, \"Metz\": 2026, \"Saint-Etienne\": 2026,\n  \"Red Star FC\": 2026, \"Reims\": 2026, \"Montpellier\": 2026, \"Nancy\": 2026, \"Annecy\": 2026, \"Sochaux\": 2026,\n  \"Dijon\": 2026, \"Pau\": 2026, \"Guingamp\": 2026, \"Dunkerque\": 2026, \"Grenoble\": 2026, \"Rodez\": 2026, \"Clermont\": 2026,\n  \"Boulogne\": 2026, \"Laval\": 2026,\n};\n"}];
const hash = text => createHash('sha256').update(text).digest('hex');

// The original hunks ended at a closing bracket. Spain now follows the
// French clubs and Russia follows Serie B. Swap only the shared context.
// Keep the full owned edits, the original layout and exact reverse replay.
const nextRow = {
  'club-rows': ['\n];\n', '\n  { id: "cm-real-oviedo", name: "Real Oviedo",'],
  'league-order': ['\n};\n', '\n  "Segunda Division": [["Girona"], ["Mallorca"],'],
  'club-since': ['\n};\n', ' "Real Oviedo": 2026, "Mallorca": 2026,'],
  'SerieB-live-playing-size': ['};\n', '  "Russian Premier League": [{ from: 2026, size: 16 }],\n'],
};
function contextualEdits(source, additions) {
  return additions.map(span => {
    if (!nextRow[span.id]) return span;
    const [end, next] = nextRow[span.id];
    const start = span.before.lastIndexOf(end);
    assert(start >= 0, span.id);
    const oldTail = span.before.slice(start);
    assert(span.after.endsWith(oldTail), span.id);
    const replaceTail = value => value.slice(0, -oldTail.length) + next;
    const after = replaceTail(span.after);
    const prefix = span.after.slice(0, -oldTail.length);
    assert.equal(source.split(prefix).length, 2, 'Unique owned Programme content: ' + span.id);
    if (source.includes(span.after)) return span;
    return { ...span, before: replaceTail(span.before), after };
  });
}
export function inverseProgrammePool(relative, source, receipts) {
  if (relative !== 'src/data/soccerCareerClubPool.ts') return source;
  let result = source;
  const edits = contextualEdits(source, PROGRAMME_POOL_ADDITIONS);
  for (const span of [...edits].reverse()) {
    assert.equal(result.split(span.after).length, 2, 'Unique owned Programme pool inverse: ' + span.id);
    const before = result; result = result.replace(span.after, span.before);
    receipts.push({ id: span.id, file: relative, beforeSHA256: hash(before), afterSHA256: hash(result), beforeHunkSHA256: hash(span.after), afterHunkSHA256: hash(span.before), onlyOwnedPoolSemantics: true });
  }
  let restored = result;
  for (const span of edits) {
    assert.equal(restored.split(span.before).length, 2, 'Unique owned Programme pool forward replay: ' + span.id);
    restored = restored.replace(span.before, span.after);
  }
  assert.equal(restored, source, 'Whole Programme pool inverse and forward restoration');
  return result;
}
export function programmePoolReceiptProblem(receipts) {
  const actual = receipts.map(row => row.id), expected = [...PROGRAMME_POOL_ADDITIONS].reverse().map(row => row.id);
  return JSON.stringify(actual) === JSON.stringify(expected) ? '' : 'Programme historical arm must remove every owned pool semantic hunk once';
}

export const PROGRAMME_PLAYING_SIZE_ADDITIONS = [{"before":"  \"Brasileirao\": [{ from: 2026, size: 20 }],\n","file":"src/lib/soccerCareerLeague.ts","id":"Ligue2-live-playing-size","after":"  \"Brasileirao\": [{ from: 2026, size: 20 }],\n  \"Ligue 2\": [{ from: 2026, size: 18 }],\n"},{"before":"};\n/* The dugout's alone:","file":"src/lib/soccerCareerLeague.ts","id":"SerieB-live-playing-size","after":"  \"Serie B\": [{ from: 2026, size: 20 }],\n};\n/* The dugout's alone:"}];
export function inverseProgrammePlayingSizes(relative, source, receipts) {
  if (relative !== 'src/lib/soccerCareerLeague.ts') return source;
  let result = source;
  const edits = contextualEdits(source, PROGRAMME_PLAYING_SIZE_ADDITIONS);
  for (const span of [...edits].reverse()) {
    assert.equal(result.split(span.after).length, 2, 'Unique owned Programme playing-size inverse: ' + span.id);
    const before = result; result = result.replace(span.after, span.before);
    receipts.push({ id: span.id, file: relative, beforeSHA256: hash(before), afterSHA256: hash(result), beforeHunkSHA256: hash(span.after), afterHunkSHA256: hash(span.before), onlyOwnedLivePlayingSizes: true });
  }
  let restored = result;
  for (const span of edits) {
    assert.equal(restored.split(span.before).length, 2, 'Unique owned Programme playing-size forward replay: ' + span.id);
    restored = restored.replace(span.before, span.after);
  }
  assert.equal(restored, source, 'Whole Programme playing-size inverse and forward restoration');
  return result;
}
export function programmePlayingSizeReceiptProblem(receipts) {
  const actual = receipts.map(row => row.id), expected = [...PROGRAMME_PLAYING_SIZE_ADDITIONS].reverse().map(row => row.id);
  return JSON.stringify(actual) === JSON.stringify(expected) ? '' : 'Programme historical arm must remove both owned live playing-size rows once';
}
