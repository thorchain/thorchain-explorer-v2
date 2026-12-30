// Logic behind /pools/earnings, kept out of the .vue file so it can be tested.
import { changeOf } from './poolHistory.js'
import { shortAsset, tickerOf } from './poolsOverview.js'

const E8 = 1e8
const PER_YEAR = { day: 365, week: 365 / 7, month: 12, year: 1 }

const sum = (rows, key) => rows.reduce((total, r) => total + r[key], 0)
const ratio = (part, whole) => (whole > 0 ? part / whole : null)

// What LPs earned in the period, over a year, against what the pools hold
const yearlyReturn = (earnings, depth, period) =>
  depth > 0 ? (earnings / depth) * PER_YEAR[period] : null

/**
 * One row per pool, in RUNE; `depth` counts both sides. `earnings` is what the
 * LPs kept of the swap fees, the rest left the pool for nodes and the
 * protocol. The changes are against the period before: undefined while that
 * isn't known, null for a pool that had nothing then.
 */
export function earningRows(pools, previous, period) {
  return (pools ?? []).map((p) => {
    const before = previous?.find((o) => o.pool === p.pool)
    const change = (key) =>
      previous ? changeOf(+p[key], +before?.[key]) : undefined
    const earnings = +p.earnings / E8
    const fees = +p.swapFees / E8
    const volume = +p.swapVolume / E8
    const depth = (+p.endRuneDepth * 2) / E8
    return {
      asset: p.pool,
      name: shortAsset(p.pool),
      ticker: tickerOf(p.pool),
      earnings,
      fees,
      volume,
      depth,
      swaps: +p.swapCount || 0,
      yearly: yearlyReturn(earnings, depth, period),
      kept: ratio(earnings, fees),
      feeRate: ratio(fees, volume),
      earningsChange: change('earnings'),
      feesChange: change('swapFees'),
      volumeChange: change('swapVolume'),
    }
  })
}

/** All pools together, in the shape of a row; null without pools. */
export function earningTotals(rows, previous, period) {
  if (!rows.length) return null
  const [earnings, fees, volume, depth, swaps] = [
    'earnings',
    'fees',
    'volume',
    'depth',
    'swaps',
  ].map((key) => sum(rows, key))
  const change = (now, key) =>
    previous
      ? changeOf(now, previous.reduce((t, o) => t + +o[key], 0) / E8)
      : undefined
  return {
    earnings,
    fees,
    volume,
    depth,
    swaps,
    yearly: yearlyReturn(earnings, depth, period),
    kept: ratio(earnings, fees),
    feeRate: ratio(fees, volume),
    earningsChange: change(earnings, 'earnings'),
    feesChange: change(fees, 'swapFees'),
    volumeChange: change(volume, 'swapVolume'),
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
 * Bars as wide as a pool is deep and as high as its yearly return, so their
 * area is what the LPs earned. Pools under `minShare` of the depth are too
 * narrow to see and become one bar.
 */
export function returnBars(rows, period, minShare = 0.01) {
  const total = sum(rows, 'depth')
  if (!(total > 0)) return { bars: [], lines: [0] }
  const big = rows
    .filter((r) => r.depth / total >= minShare)
    .sort((a, b) => b.depth - a.depth)
  const rest = rows.filter((r) => r.depth > 0 && r.depth / total < minShare)
  const bars = big.map((r) => ({ ...r, count: 1 }))
  if (rest.length) {
    const earnings = sum(rest, 'earnings')
    const depth = sum(rest, 'depth')
    bars.push({
      asset: null,
      name: `${rest.length} smaller pool${rest.length > 1 ? 's' : ''}`,
      count: rest.length,
      earnings,
      depth,
      yearly: yearlyReturn(earnings, depth, period),
    })
  }
  const lines = gridlines(Math.max(...bars.map((b) => b.yearly)))
  const top = lines.at(-1)
  return {
    lines,
    bars: bars.map((b) => ({
      ...b,
      width: b.depth / total,
      height: top ? Math.max(0, b.yearly) / top : 0,
    })),
  }
}
