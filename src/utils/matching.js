/**
 * Rule-based matching between one lost report and found listings.
 * score = category 25 + name 30 + description 20 + location 15 + date 10
 */
export const MATCH_WEIGHTS = { category: 25, name: 30, description: 20, location: 15, date: 10 };
export const MIN_SCORE = 45;
const DATE_WINDOW_DAYS = 14;

const STOP_WORDS = new Set(
  ('a an and are as at be been but by for from had has have i in is it its my near of on or our ' +
    'some that the there this to was were with lost found item left one very inside').split(' ')
);
// Colours and vague words add to a score but cannot by themselves make two items related.
const WEAK_WORDS = new Set(
  'black white blue red green grey gray brown pink yellow silver gold dark light small big new old colour color'.split(' ')
);
const SYNONYMS = {
  mobile: 'phone', smartphone: 'phone', cellphone: 'phone',
  backpack: 'bag', rucksack: 'bag',
  earbuds: 'earphone', airpods: 'earphone', headphone: 'earphone',
  spectacles: 'glasses', specs: 'glasses',
  purse: 'wallet', flask: 'bottle', idcard: 'id',
};

export function tokenize(text) {
  const words = String(text || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const out = new Set();
  for (const word of words) {
    if (word.length < 2 || STOP_WORDS.has(word)) continue;
    const singular = word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
    out.add(SYNONYMS[word] || SYNONYMS[singular] || (word === 'glasses' ? word : singular));
  }
  return out;
}

/** Shared words divided by the size of the smaller set, so extra detail is not punished. */
function overlap(a, b) {
  if (!a.size || !b.size) return { score: 0, shared: [] };
  const shared = [...a].filter((word) => b.has(word));
  return { score: shared.length / Math.min(a.size, b.size), shared };
}

function dateScore(lostDate, foundDate) {
  if (!lostDate || !foundDate) return 0;
  const days = (Date.parse(foundDate) - Date.parse(lostDate)) / 86400000;
  if (days < -1) return 0; // found well before it was lost
  return Math.max(0, 1 - Math.abs(days) / DATE_WINDOW_DAYS);
}

export function scoreMatch(lost, found) {
  const name = overlap(tokenize(lost.title), tokenize(found.title));
  // Description words may also appear in the other item's name.
  const description = overlap(tokenize(lost.description), tokenize(found.description));
  const location = overlap(tokenize(lost.location), tokenize(found.location));
  const parts = {
    category: lost.category === found.category ? 1 : 0,
    name: name.score,
    description: description.score,
    location: location.score,
    date: dateScore(lost.item_date, found.item_date),
  };
  const score = Math.round(
    Object.entries(MATCH_WEIGHTS).reduce((sum, [key, weight]) => sum + weight * parts[key], 0)
  );
  const related = [...name.shared, ...description.shared].some((word) => !WEAK_WORDS.has(word));

  const reasons = [];
  if (parts.category) reasons.push('same category');
  if (parts.name) reasons.push('similar name');
  if (parts.description) reasons.push('shared details');
  if (parts.location) reasons.push('nearby location');
  if (parts.date >= 0.5) reasons.push('close dates');
  return { score, related, reasons };
}

export function findMatches(lost, candidates, limit = 4) {
  return candidates
    .filter((item) => item.type === 'found' && item.status === 'open' && item.id !== lost.id)
    .map((item) => ({ item, ...scoreMatch(lost, item) }))
    .filter((match) => match.related && match.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function matchLabel(score) {
  if (score >= 75) return 'Strong match';
  if (score >= 60) return 'Likely match';
  return 'Possible match';
}
