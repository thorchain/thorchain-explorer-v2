// Logic behind /insights/main, kept out of the .vue file so it can be tested.
// Amounts from Midgard are in 1e8 units, USD volumes in cents, times in seconds.
import { changeOf } from './poolHistory.js'

const E8 = 1e8

/** Swap types with the name and colour they have in every chart. */
export const SWAP_TYPES = {
  native: { name: 'Native', color: 'var(--hue-blue)' },
  trade: { name: 'Trade', color: 'var(--primary-color)' },
  secured: { name: 'Secured', color: 'var(--hue-amber)' },
  synth: { name: 'Synth', color: 'var(--hue-purple)' },
}

const SWAP_FIELDS = {
  native: ['toRuneVolume', 'toAssetVolume'],
  trade: ['fromTradeVolume', 'toTradeVolume'],
  secured: ['fromSecuredVolume', 'toSecuredVolume'],
  synth: ['synthMintVolume', 'synthRedeemVolume'],
}

const sum = (list, pick) => list.reduce((total, it) => total + pick(it), 0)
const ratio = (part, whole) => (whole > 0 ? part / whole : null)

// Midgard sometimes has no USD figure for a day that did have swaps; the RUNE
// amount at that day's price stands in for it
function swapUSD(interval, field, price) {
  const usd = +interval[`${field}USD`] / 100
  return usd > 0 ? usd : (+interval[field] / E8) * price || 0
}

/** USD volume of one Midgard swap interval by type. */
export function swapVolumes(interval, price = +interval.runePriceUSD) {
  const types = {}
  for (const [type, fields] of Object.entries(SWAP_FIELDS)) {
    types[type] = sum(fields, (field) => swapUSD(interval, field, price))
  }
  return types
}

/**
 * One entry per whole day, joined from the parts of `dashboardPlots`. The last
 * interval is the day still running, so it is left out; its place says so more
 * reliably than the clock, as the response can be cached past midnight. A part
 * that is missing gives null, not 0.
 */
export function insightDays(plots) {
  const byDay = (part) =>
    new Map((plots?.[part]?.intervals ?? []).map((it) => [+it.startTime, it]))
  const swaps = byDay('swaps')
  const tvl = byDay('tvl')
  const liquidity = byDay('LPChange')

  return (plots?.earning?.intervals ?? []).slice(0, -1).map((it) => {
    const start = +it.startTime
    const price = +it.runePriceUSD
    const swap = swaps.get(start)
    const held = tvl.get(start)
    const lp = liquidity.get(start)
    const feesRune = +it.liquidityFees / E8

    const types = swap ? swapVolumes(swap, price) : {}

    const pools = {}
    let burned = 0
    for (const p of it.pools ?? []) {
      // entries without a chain are the protocol's own cuts of the income
      if (p.pool === 'income_burn') burned = +p.earnings / E8
      else if (p.pool.includes('.')) {
        pools[p.pool] = (+p.totalLiquidityFeesRune / E8) * price
      }
    }

    return {
      time: start * 1000,
      price,
      types,
      volume: swap ? sum(Object.values(types), (v) => v) : null,
      swaps: swap ? +swap.totalCount : null,
      fees: feesRune * price,
      feeRate: swap ? ratio(feesRune, +swap.totalVolume / E8) : null,
      pools,
      burned,
      burnedUSD: burned * price,
      pooled: held ? (+held.totalValuePooled / E8) * +held.runePriceUSD : null,
      added: lp ? (+lp.addLiquidityVolume / E8) * price : null,
      withdrawn: lp ? (+lp.withdrawVolume / E8) * price : null,
    }
  })
}

/** The whole window added up; null without days. */
export function insightTotals(days) {
  if (!days.length) return null
  const total = (key) => sum(days, (d) => d[key] ?? 0)
  const pooled = days.map((d) => d.pooled).filter((v) => v !== null)
  // only days with a known volume, so both sides cover the same days
  const swapped = days.filter((d) => d.volume !== null)
  const volume = total('volume')
  return {
    volume: swapped.length ? volume : null,
    averageVolume: ratio(volume, swapped.length),
    swaps: total('swaps'),
    fees: total('fees'),
    feeRate: ratio(
      sum(swapped, (d) => d.fees),
      volume
    ),
    burned: total('burned'),
    burnedUSD: total('burnedUSD'),
    added: total('added'),
    withdrawn: total('withdrawn'),
    pooled: pooled.length ? pooled.at(-1) : null,
    pooledChange: changeOf(pooled.at(-1), pooled[0]),
    priceChange: changeOf(days.at(-1).price, days[0].price),
  }
}

/** The swap types that were used at all, with their share of the volume. */
export function swapTypes(days) {
  const total = sum(days, (d) => d.volume ?? 0)
  return Object.keys(SWAP_FIELDS)
    .map((key) => {
      const values = days.map((d) => d.types[key])
      return {
        key,
        values,
        share: ratio(
          sum(values, (v) => v ?? 0),
          total
        ),
      }
    })
    .filter((type) => type.share > 0)
}

/**
 * Daily swap fees of the pools that made the most over the whole window, with
 * all other pools added up in one series.
 */
export function feesByPool(days, limit) {
  const totals = {}
  for (const { pools } of days) {
    for (const [pool, fees] of Object.entries(pools)) {
      totals[pool] = (totals[pool] ?? 0) + fees
    }
  }
  const ranked = Object.keys(totals)
    .filter((pool) => totals[pool] > 0)
    .sort((a, b) => totals[b] - totals[a])
  const all = sum(ranked, (pool) => totals[pool])
  const series = (pools) => ({
    share: ratio(
      sum(pools, (pool) => totals[pool]),
      all
    ),
    values: days.map((d) => sum(pools, (pool) => d.pools[pool] ?? 0)),
  })
  const shown = ranked.slice(0, limit).map((pool) => ({
    pool,
    ...series([pool]),
  }))
  const rest = ranked.slice(limit)
  if (rest.length) {
    shown.push({ pool: null, count: rest.length, ...series(rest) })
  }
  return shown
}

/**
 * Income per month in RUNE: swap fees, and what the reserve emitted on top.
 * Midgard's blockRewards can dip below 0, which is kept. The last month is
 * still running.
 */
export function incomeHistory(intervals) {
  return (intervals ?? []).map((it) => ({
    time: +it.startTime * 1000,
    fees: +it.liquidityFees / E8,
    emission: +it.blockRewards / E8,
  }))
}

// Emission under this share of a month's income counts as switched off
const EMISSION_OFF = 0.01

/**
 * Both sources over the whole history; null without months. `offSince` is the
 * first month after emission last mattered, null while it still does.
 */
export function incomeTotals(months) {
  if (!months.length) return null
  const fees = sum(months, (m) => m.fees)
  const emission = sum(months, (m) => m.emission)
  const last = months.findLastIndex(
    (m) => m.emission > EMISSION_OFF * (m.fees + m.emission)
  )
  return {
    fees,
    emission,
    total: fees + emission,
    feesShare: ratio(fees, fees + emission),
    emissionShare: ratio(emission, fees + emission),
    offSince: months[last + 1]?.time ?? null,
  }
}
