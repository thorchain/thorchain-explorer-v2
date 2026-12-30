// Logic behind /pools/earnings, kept out of the .vue file so it can be tested.
import { changeOf } from './poolHistory.js'
import { shortAsset, tickerOf } from './poolsOverview.js'

const E8 = 1e8
const PER_YEAR = { day: 365, week: 365 / 7, month: 12, year: 1 }

const sum = (rows, key) => rows.reduce((total, r) => total + r[key], 0)
const ratio = (part, whole) => (whole > 0 ? part / whole : null)

// The period's swap fees over a year, against what the pools hold
const yearlyRate = (fees, depth, period) =>
  depth > 0 ? (fees / depth) * PER_YEAR[period] : null

const difference = (now, before) =>
  now === null || before === null ? null : now - before

/**
 * One row per pool, in RUNE; `depth` counts both sides. `lps` is the part of
 * the swap fees that stayed in the pool for its LPs, `others` the part that
 * left it for nodes and the protocol; together they are `distributed`.
 *
 * Changes are against the period before: undefined while that isn't known,
 * null for a pool that had nothing then. The depth has its own start in the
 * same period, so it changes against that instead. `aprChange` is a
 * difference, not a ratio.
 */
export function earningRows(pools, previous, period) {
  return (pools ?? []).map((p) => {
    const before = previous?.find((o) => o.pool === p.pool)
    const change = (pick) =>
      previous ? changeOf(pick(p), before ? pick(before) : 0) : undefined
    const lps = (r) => +r.earnings / E8
    const others = (r) => -r.rewards / E8
    const fees = (r) => +r.swapFees / E8
    const volume = (r) => +r.swapVolume / E8
    const depth = (+p.endRuneDepth * 2) / E8
    const startDepth = (+p.startRuneDepth * 2) / E8
    const apr = yearlyRate(fees(p), depth, period)
    const feesDepth = ratio(fees(p), depth)
    return {
      asset: p.pool,
      name: shortAsset(p.pool),
      ticker: tickerOf(p.pool),
      fees: fees(p),
      volume: volume(p),
      lps: lps(p),
      others: others(p),
      distributed: lps(p) + others(p),
      yearlyFees: fees(p) * PER_YEAR[period],
      apr,
      depth,
      startDepth,
      assetDepth: +p.endAssetDepth / E8,
      runeDepth: +p.endRuneDepth / E8,
      swaps: +p.swapCount || 0,
      feesDepth,
      feesChange: change(fees),
      volumeChange: change(volume),
      // the period before ended with the depth this one started with
      feesDepthChange: change((r) =>
        r === p ? feesDepth : ratio(fees(r), startDepth)
      ),
      lpsChange: change(lps),
      othersChange: change(others),
      distributedChange: change((r) => lps(r) + others(r)),
      aprChange:
        previous &&
        difference(
          apr,
          before ? yearlyRate(fees(before), startDepth, period) : null
        ),
      assetDepthChange: changeOf(+p.endAssetDepth, +p.startAssetDepth),
      runeDepthChange: changeOf(+p.endRuneDepth, +p.startRuneDepth),
    }
  })
}

/** All pools together; null without pools. */
export function earningTotals(rows, previous, period) {
  if (!rows.length) return null
  const total = (key) => sum(rows, key)
  const change = (now, pick) =>
    previous
      ? changeOf(now, previous.reduce((t, o) => t + pick(o), 0) / E8)
      : undefined
  const fees = total('fees')
  const volume = total('volume')
  const depth = total('depth')
  return {
    fees,
    volume,
    depth,
    swaps: total('swaps'),
    yearlyFees: total('yearlyFees'),
    apr: yearlyRate(fees, depth, period),
    feesChange: change(fees, (o) => +o.swapFees),
    volumeChange: change(volume, (o) => +o.swapVolume),
    depthChange: changeOf(depth, total('startDepth')),
  }
}

/** Round gridline values from 0 to at least `max`, three or so. */
export function gridlines(max) {
  if (!(max > 0)) return [0]
  const rough = max / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= rough) * power
  const count = Math.ceil(max / step - 1e-9)
  return Array.from({ length: count + 1 }, (_, i) => i * step)
}

/**
 * Bars as wide as a pool is deep and as high as its APR, so their area is the
 * swap fees. Pools under `minShare` of the depth are too
 * narrow to see and become one bar.
 */
export function aprBars(rows, period, minShare = 0.01) {
  const total = sum(rows, 'depth')
  if (!(total > 0)) return { bars: [], lines: [0] }
  const big = rows
    .filter((r) => r.depth / total >= minShare)
    .sort((a, b) => b.depth - a.depth)
  const rest = rows.filter((r) => r.depth > 0 && r.depth / total < minShare)
  const bars = big.map((r) => ({ ...r, count: 1 }))
  if (rest.length) {
    const fees = sum(rest, 'fees')
    const depth = sum(rest, 'depth')
    bars.push({
      asset: null,
      name: `${rest.length} smaller pool${rest.length > 1 ? 's' : ''}`,
      count: rest.length,
      fees,
      depth,
      apr: yearlyRate(fees, depth, period),
    })
  }
  const lines = gridlines(Math.max(...bars.map((b) => b.apr)))
  const top = lines.at(-1)
  return {
    lines,
    bars: bars.map((b) => ({
      ...b,
      width: b.depth / total,
      height: top ? Math.max(0, b.apr) / top : 0,
    })),
  }
}

/**
 * The pools by swap fees: the `limit` largest that earned any, then all others
 * as `rest`. `width` is against the longest bar, `share` against all fees.
 */
export function feesRanking(rows, limit = 8) {
  const total = sum(rows, 'fees')
  if (!(total > 0)) return { top: [], rest: null }
  const sorted = [...rows].sort((a, b) => b.fees - a.fees)
  const top = sorted.slice(0, limit).filter((r) => r.fees > 0)
  const others = sorted.slice(top.length)
  const rest = others.length
    ? { count: others.length, fees: sum(others, 'fees') }
    : null
  const longest = Math.max(top[0].fees, rest?.fees ?? 0)
  const bar = (r) => ({
    ...r,
    share: r.fees / total,
    width: Math.max(0, r.fees) / longest,
  })
  return { top: top.map(bar), rest: rest && bar(rest) }
}

/**
 * How concentrated the fees are, in words; null with fewer than three pools,
 * where there is nothing to compare. Third place is only "distant" with less
 * than half of what the second made.
 */
export function feesSummary({ top }) {
  if (top.length < 3) return null
  const [first, second, third] = top
  const share = ((first.share + second.share) * 100).toFixed(0)
  return {
    lead: `2 pools made ${share}% of the money.`,
    rest:
      third.fees < second.fees / 2
        ? `${third.name} is a distant third.`
        : `${third.name} is third with ${(third.share * 100).toFixed(0)}%.`,
  }
}
