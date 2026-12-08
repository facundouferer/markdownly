const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Subsequence match score (higher is better), or null when `query` does not
 * match. Rewards consecutive characters, word starts and file-name matches.
 */
export function fuzzyScore(query: string, candidate: string): number | null {
  const q = fold(query.replace(/\s+/g, ""));
  if (!q) return 0;
  const c = fold(candidate);
  const nameStart = Math.max(c.lastIndexOf("/"), c.lastIndexOf("\\")) + 1;

  let score = 0;
  let ci = 0;
  let prev = -2;
  for (const ch of q) {
    const found = c.indexOf(ch, ci);
    if (found === -1) return null;
    score += 1;
    if (found === prev + 1) score += 5;
    if (found === 0 || /[\\/ _\-.]/.test(c[found - 1])) score += 3;
    if (found >= nameStart) score += 2;
    prev = found;
    ci = found + 1;
  }
  return score - c.length * 0.01;
}

export function fuzzyFilter<T>(query: string, items: readonly T[], key: (item: T) => string): T[] {
  return items
    .map((item, index) => ({ item, index, score: fuzzyScore(query, key(item)) }))
    .filter((r): r is { item: T; index: number; score: number } => r.score !== null)
    .sort((a, b) => (query.trim() ? b.score - a.score : 0) || a.index - b.index)
    .map((r) => r.item);
}
