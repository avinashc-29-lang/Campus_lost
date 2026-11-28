/**
 * Custom feature: duplicate-item alerts.
 *
 * When a student reports an item we look for existing listings that look like
 * the same object (very often one student reports the item lost while another
 * has already reported finding it). A similarity score is computed from the
 * title tokens plus matching category / location / date proximity.
 */

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'my', 'with', 'and', 'of', 'in', 'on', 'at', 'for', 'to',
  'is', 'was', 'lost', 'found', 'item', 'black', 'blue', 'red', 'new', 'old'
]);

function tokenize(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

/** Jaccard-style overlap of the two token sets, with prefix matching. */
function titleSimilarity(a, b) {
  const ta = new Set(tokenize(a));
  const tb = new Set(tokenize(b));
  if (!ta.size || !tb.size) return 0;

  let shared = 0;
  for (const token of ta) {
    for (const other of tb) {
      if (token === other || (token.length > 3 && other.length > 3 && (token.startsWith(other) || other.startsWith(token)))) {
        shared += 1;
        break;
      }
    }
  }
  return shared / Math.min(ta.size, tb.size);
}

function daysApart(dateA, dateB) {
  const a = new Date(dateA).getTime();
  const b = new Date(dateB).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.abs(a - b) / 86400000;
}

/**
 * Score a candidate listing against the item being reported.
 * Returns 0..1; >= 0.55 is treated as a likely duplicate.
 */
function scoreCandidate(candidate, incoming) {
  const similarity = titleSimilarity(incoming.title, candidate.title);
  const sameCategory = candidate.category === incoming.category ? 1 : 0;
  const sameLocation = candidate.location === incoming.location ? 1 : 0;
  const closeInTime = daysApart(candidate.date, incoming.date) <= 30 ? 1 : 0;
  const oppositeType = candidate.type !== incoming.type ? 1 : 0;

  const score =
    0.5 * similarity + 0.2 * sameCategory + 0.15 * sameLocation + 0.1 * closeInTime + 0.05 * oppositeType;

  return Math.round(score * 100) / 100;
}

/**
 * @param {object} incoming  the item about to be created
 * @param {object[]} candidates  existing listings to compare against
 * @param {number} threshold  minimum score to raise an alert
 */
function findDuplicates(incoming, candidates = [], threshold = 0.55) {
  return candidates
    .filter((c) => c.id !== incoming.id)
    .map((c) => ({ ...c, matchScore: scoreCandidate(c, incoming) }))
    .filter((c) => c.matchScore >= threshold)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 3);
}

module.exports = { findDuplicates, titleSimilarity, tokenize };
