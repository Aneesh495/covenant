export interface RankedItem {
  chunkId: string;
  rank: number;
}

export interface FusedSearchResult {
  chunkId: string;
  rrfScore: number;
  bm25Rank?: number;
  denseRank?: number;
  exactRank?: number;
}

export interface RrfOptions {
  k?: number;
  bm25Weight?: number;
  denseWeight?: number;
  exactWeight?: number;
}

export function reciprocalRankFusion(
  bm25Results: RankedItem[],
  denseResults: RankedItem[],
  exactResults: RankedItem[],
  options: RrfOptions = {}
): FusedSearchResult[] {
  const k = options.k ?? 60;
  const wBm25 = options.bm25Weight ?? 1.0;
  const wDense = options.denseWeight ?? 1.0;
  const wExact = options.exactWeight ?? 1.5;

  const scoreMap = new Map<string, { rrfScore: number; bm25Rank?: number; denseRank?: number; exactRank?: number }>();

  // Each ranking contributes at most once per chunk, at its best rank.
  // An upstream duplicate must not inflate the score or overwrite that rank.
  function addRanking(
    items: RankedItem[],
    rankField: "bm25Rank" | "denseRank" | "exactRank",
    weight: number
  ): void {
    const bestRanks = new Map<string, number>();
    for (const { chunkId, rank } of items) {
      const previous = bestRanks.get(chunkId);
      if (previous === undefined || rank < previous) bestRanks.set(chunkId, rank);
    }
    for (const [chunkId, rank] of bestRanks) {
      const current = scoreMap.get(chunkId) || { rrfScore: 0 };
      current.rrfScore += weight / (k + rank);
      current[rankField] = rank;
      scoreMap.set(chunkId, current);
    }
  }

  addRanking(bm25Results, "bm25Rank", wBm25);
  addRanking(denseResults, "denseRank", wDense);
  addRanking(exactResults, "exactRank", wExact);

  const sorted = Array.from(scoreMap.entries())
    .sort((a, b) => b[1].rrfScore - a[1].rrfScore);

  return sorted.map(([chunkId, data]) => ({
    chunkId,
    rrfScore: Number(data.rrfScore.toFixed(6)),
    bm25Rank: data.bm25Rank,
    denseRank: data.denseRank,
    exactRank: data.exactRank,
  }));
}
