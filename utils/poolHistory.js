// Logic behind /pools/tvl and /pools/depths, kept out of the .vue files so it
// can be tested. Amounts from Midgard are in 1e8 units, times in seconds.

const E8 = 1e8

/** Relative change; null when there was nothing to start from. */
export const changeOf = (now, start) => (start > 0 ? now / start - 1 : null)

/**
 * What the pools held on each chain over time, in USD. Midgard's totalDepth
 * counts both sides of a pool, in RUNE. Chains come largest first, by the
 * latest value.
 */
export function tvlByChain(intervals) {
  const list = (intervals ?? []).filter((it) => +it.runePriceUSD > 0)
  const chains = {}
  list.forEach((it, i) => {
    for (const { pool, totalDepth } of it.poolsDepth ?? []) {
      if (!(+totalDepth > 0)) continue
      const chain = pool.split('.')[0]
      chains[chain] ??= new Array(list.length).fill(0)
      chains[chain][i] += (+totalDepth / E8) * +it.runePriceUSD
    }
  })
  const rows = Object.entries(chains).map(([chain, values]) => ({
    chain,
    values,
  }))
  return {
    times: list.map((it) => +it.startTime * 1000),
    totals: list.map((_, i) => rows.reduce((t, c) => t + c.values[i], 0)),
    chains: rows.sort((a, b) => b.values.at(-1) - a.values.at(-1)),
  }
}

/** Both sides of a pool as they are now, from Midgard's pool list. */
export function poolNow(pool) {
  const asset = +pool.assetDepth / E8
  return {
    asset,
    rune: +pool.runeDepth / E8,
    usd: asset * +pool.assetPriceUSD * 2 || 0,
  }
}

/**
 * What each chain's pools hold now, largest first. `change` is against the
 * start of the history: undefined while that isn't known, null for a chain
 * that had nothing then.
 */
export function chainsNow(pools, history) {
  const chains = {}
  let total = 0
  for (const pool of pools ?? []) {
    if (pool.status === 'suspended') continue
    const { usd } = poolNow(pool)
    if (!usd) continue
    const chain = pool.asset.split('.')[0]
    chains[chain] ??= { chain, usd: 0, pools: 0, largest: { usd: 0 } }
    const c = chains[chain]
    c.usd += usd
    c.pools++
    total += usd
    if (usd > c.largest.usd) c.largest = { pool: pool.asset, usd }
  }
  return Object.values(chains)
    .map((c) => {
      const past = history?.chains.find((h) => h.chain === c.chain)
      return {
        ...c,
        share: c.usd / total,
        change: history?.times.length
          ? changeOf(c.usd, past?.values[0])
          : undefined,
      }
    })
    .sort((a, b) => b.usd - a.usd)
}

/** The first `limit` chains as chart series, the rest added up in one. */
export function tvlSeries(chains, limit) {
  const rest = chains.slice(limit)
  const series = chains.slice(0, limit).map((c) => ({
    name: c.chain,
    values: c.values,
  }))
  if (rest.length) {
    series.push({
      name: 'Others',
      others: true,
      values: rest[0].values.map((_, i) =>
        rest.reduce((t, c) => t + c.values[i], 0)
      ),
    })
  }
  return series
}

/** Index of the largest value. */
export const peakIndex = (values) => values.indexOf(Math.max(...values))

/**
 * One pool over time, from the first moment it held something. The changes are
 * against that first point.
 */
export function depthHistory(intervals) {
  const all = intervals ?? []
  const from = all.findIndex((it) => +it.runeDepth > 0 && +it.assetDepth > 0)
  if (from < 0) return []
  const first = all[from]
  return all.slice(from).map((it) => {
    const asset = +it.assetDepth / E8
    const price = +it.assetPriceUSD
    return {
      time: +it.startTime * 1000,
      asset,
      rune: +it.runeDepth / E8,
      usd: price > 0 ? asset * price * 2 : null,
      members: +it.membersCount || 0,
      assetChange: changeOf(+it.assetDepth, +first.assetDepth),
      runeChange: changeOf(+it.runeDepth, +first.runeDepth),
    }
  })
}

// Both sides moving this much together in one step is liquidity being added or
// taken out; a price move takes them in opposite directions
const BIG_MOVE = 0.25

/** The largest such moves: [{ index, change }], at most `limit`. */
export function liquidityMoves(points, limit = 2) {
  return points
    .map((p, index) => {
      const prev = points[index - 1]
      if (!prev) return null
      const asset = changeOf(p.asset, prev.asset)
      const rune = changeOf(p.rune, prev.rune)
      if (asset === null || rune === null || asset * rune <= 0) return null
      const size = Math.min(Math.abs(asset), Math.abs(rune))
      return size >= BIG_MOVE
        ? { index, change: Math.sign(asset) * size }
        : null
    })
    .filter(Boolean)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, limit)
}

/**
 * How much can be swapped at once before the slip reaches `slip`, in the unit
 * of the depth. THORChain's slip is swap / (swap + depth).
 */
export const swapAtSlip = (depth, slip) => (depth * slip) / (1 - slip)
