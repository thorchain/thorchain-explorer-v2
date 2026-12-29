// Logic behind the /pools page, kept out of the .vue files so it can be tested.
import { cycleFeesDepth } from './polReserve.js'
import { ALLOCATIONS } from './systemEarnings.js'

const isNative = (asset) => asset.startsWith('THOR.')
const sum = (list, pick) => list.reduce((a, x) => a + (pick(x) || 0), 0)

// Trade (BTC~BTC) and secured (BTC-BTC) assets are priced by the BTC.BTC pool.
// Only the first delimiter counts: BSC-USDT-0X55 is BSC.USDT-0X55
export const nativeAsset = (asset) => asset.replace(/[~-]/, '.')

// "ETH.USDC-0XA0B8" -> "ETH.USDC"
export const shortAsset = (asset) => {
  const [, chain, delimiter, symbol] =
    asset.match(/^([^.~-]+)([.~-])(.+)$/) ?? []
  return chain ? `${chain}${delimiter}${symbol.split('-')[0]}` : asset
}
export const tickerOf = (asset) =>
  shortAsset(asset).replace(/^[^.~-]+[.~-]/, '')

/** Coins held across all vaults, in units of each asset. */
export function vaultHoldings(vaults) {
  if (!vaults) return undefined
  const held = {}
  for (const { coins } of vaults) {
    for (const { asset, amount } of coins ?? []) {
      held[asset] = (held[asset] ?? 0) + +amount / 1e8
    }
  }
  return held
}

/**
 * How far a pool's price sits from the oracle price: positive when the pool is
 * dearer. Null when the oracle has no price for the asset.
 */
export function oracleGap(asset, price, oraclePrices) {
  const ticker = tickerOf(asset).toUpperCase()
  const symbols = [ticker, `${asset.split('.')[0]}.${ticker}`.toUpperCase()]
  const oracle = +oraclePrices?.find((o) =>
    symbols.includes(o.symbol?.toUpperCase())
  )?.price
  if (!(oracle > 0) || !(price > 0)) return null
  const gap = price / oracle - 1
  const size = Math.abs(gap)
  return {
    oracle,
    gap,
    // pools always drift a little, so only a wide gap gets a colour
    tone: size >= 0.03 ? 'bad' : size >= 0.01 ? 'warn' : '',
    text:
      size < 0.00005
        ? 'At oracle price'
        : `${(size * 100).toFixed(2)}% ${gap > 0 ? 'above' : 'below'} oracle`,
  }
}

// What a module's units are worth: the asset and RUNE sides are equal, so the
// whole position is twice its RUNE side.
function position(pool, units, runePrice) {
  if (!(units > 0) || !(+pool?.pool_units > 0)) return null
  const share = units / +pool.pool_units
  const value = ((share * +pool.balance_rune * 2) / 1e8) * runePrice
  return value >= 1 ? { value, share } : null
}

/**
 * One row per pool.
 * pools: Midgard's pools. thorPools: THORNode's, by asset. day: the last 24
 * hours per pool. A value that isn't loaded is undefined; one that doesn't
 * apply to the pool is null.
 */
export function poolRows({
  pools,
  thorPools,
  held,
  day,
  oracle,
  polUnits,
  reserveUnits,
  runePrice,
}) {
  return (pools ?? []).map((p) => {
    const thor = thorPools?.[p.asset]
    const price = +p.assetPriceUSD || 0
    const assetDepth = +p.assetDepth / 1e8
    const runeDepth = +p.runeDepth / 1e8
    const depth = assetDepth * price
    // both sides of a pool are worth the same
    const bothSides = depth * 2
    const volume = (+p.volume24h / 1e8) * runePrice
    const vault = isNative(p.asset) ? null : held && (held[p.asset] ?? 0)
    const earned = day?.find((d) => d.pool === p.asset)?.earnings
    const positions = [
      { key: 'pol', label: 'POL', units: polUnits?.[p.asset] },
      { key: 'reserve', label: 'Reserve', units: reserveUnits?.[p.asset] },
    ].flatMap(({ units, ...rest }) => {
      const worth = position(thor, units, runePrice)
      return worth ? [{ ...rest, ...worth }] : []
    })
    return {
      asset: p.asset,
      name: shortAsset(p.asset),
      ticker: tickerOf(p.asset),
      active: p.status?.toLowerCase() === 'available',
      price,
      oracle: oracleGap(p.asset, price, oracle),
      assetDepth,
      runeDepth,
      depth,
      volume,
      volumeDepth: bothSides ? volume / bothSides : 0,
      feesDepth: thor && cycleFeesDepth(thor) / 2,
      held: vault,
      heldShare: vault && assetDepth ? vault / assetDepth : vault,
      positions,
      protocol: sum(positions, (x) => x.value),
      yearly: day && ((+earned || 0) / 1e8) * runePrice * 365,
    }
  })
}

/**
 * Trade or secured assets, largest first. Assets without a pool have no price,
 * and empty ones nothing to show, so both are left out.
 */
export function wrappedRows({ list, pools, held, day }) {
  const byAsset = Object.fromEntries((pools ?? []).map((p) => [p.asset, p]))
  return (list ?? [])
    .filter((x) => +x.depth > 0 && byAsset[nativeAsset(x.asset)])
    .map((x) => {
      const native = nativeAsset(x.asset)
      const pool = byAsset[native]
      const units = +x.depth / 1e8
      const poolUnits = +pool.assetDepth / 1e8
      const inVaults = held && (held[native] ?? 0)
      return {
        asset: x.asset,
        native,
        name: shortAsset(x.asset),
        ticker: tickerOf(native),
        units,
        value: units * (+pool.assetPriceUSD || 0),
        share: poolUnits ? units / poolUnits : 0,
        held: inVaults,
        heldShare: inVaults && poolUnits ? inVaults / poolUnits : inVaults,
        // reported in US cents
        volume:
          day &&
          (+day.find((d) => d.pool === native)?.securedVolume || 0) / 100,
      }
    })
    .sort((a, b) => b.value - a.value)
}

/** USD value of the asset side of the pools whose coins sit in vaults. */
export function pooledAssets(pools) {
  const inVaults = (pools ?? []).filter((p) => !isNative(p.asset))
  return {
    count: inVaults.filter((p) => p.status?.toLowerCase() === 'available')
      .length,
    value: sum(inVaults, (p) => (+p.assetDepth / 1e8) * +p.assetPriceUSD),
  }
}

/** Both sides of the active pools, in USD. */
export const totalPooled = (pools, runePrice) =>
  sum(
    (pools ?? []).filter((p) => p.status?.toLowerCase() === 'available'),
    (p) => ((+p.runeDepth * 2) / 1e8) * runePrice
  )

const PER_YEAR = { day: 365, week: 365 / 7, month: 12, year: 1 }

/** Activity over one period, from the history of every pool. */
export function poolActivity(history, { period, pooled, runePrice }) {
  if (!history) return undefined
  // Midgard lists protocol allocations as if they were pools
  const pools = history.filter(
    (p) => !ALLOCATIONS.some((a) => a.pool === p.pool)
  )
  const usd = (field) => sum(pools, (p) => +p[field] / 1e8) * runePrice
  const volume = usd('swapVolume')
  const earnings = usd('earnings')
  return {
    volume,
    swaps: sum(pools, (p) => +p.swapCount),
    earnings,
    apr: pooled ? (earnings / pooled) * PER_YEAR[period] : 0,
    feeBps: volume ? (usd('totalLiquidityFeesRune') / volume) * 1e4 : 0,
  }
}

/**
 * The sort after clicking a column: its natural direction first (numbers from
 * the largest, names from A), then the reverse, then back to the default.
 */
export function nextSort(current, { key, num }, initial) {
  const natural = !!num
  if (key !== current.key) return { key, descending: natural }
  if (current.descending === natural) return { key, descending: !natural }
  return { ...initial }
}

/** Sorts by a column; rows without a value stay at the end either way. */
export function sortRows(rows, key, descending) {
  const missing = (v) => v === undefined || v === null
  return [...rows].sort((a, b) => {
    const [x, y] = [a[key], b[key]]
    if (missing(x) || missing(y)) return missing(x) - missing(y)
    const order = typeof x === 'string' ? x.localeCompare(y) : x - y
    return descending ? -order : order
  })
}
