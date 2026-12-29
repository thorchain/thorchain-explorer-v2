// Synths page figures. Kept out of the .vue file so they can be tested.

const e8 = (v) => (+v || 0) / 1e8
const sum = (list, pick) => list.reduce((a, x) => a + pick(x), 0)

// "btc/btc", "eth/usdc-0x…": chain/ticker, unlike "x/…", "ibc/…", "factory/…"
const SYNTH_DENOM = /^(?!x\/|ibc\/|factory\/)[a-z0-9]+\/[a-z0-9]+(-[a-z0-9]+)?$/

/**
 * Synths that still have a pool, largest value first. A synth is worth its
 * native asset, so `prices` maps the pool asset to USD.
 *
 * `depth` is the synth supply over both sides of the pool, the ratio THORNode
 * compares with MaxSynthPerPoolDepth. It passes 100% when a pool shrinks.
 */
export function synthRows(pools, prices) {
  return (pools ?? [])
    .filter((p) => +p.synth_supply > 0)
    .map((p) => {
      const supply = e8(p.synth_supply)
      const both = 2 * e8(p.balance_asset)
      const price = +prices?.[p.asset] || null
      return {
        asset: p.asset,
        supply,
        usd: price && supply * price,
        savers: Math.min(1, e8(p.savers_depth) / supply),
        depth: both ? supply / both : null,
        depthUsd: price && both * price,
      }
    })
    .sort((a, b) => b.usd - a.usd)
}

/** Totals in USD, over the synths that have a price. */
export function synthTotals(rows) {
  const priced = rows.filter((r) => r.usd !== null)
  const usd = sum(priced, (r) => r.usd)
  const depthUsd = sum(priced, (r) => r.depthUsd)
  if (!usd) return null
  const saversUsd = sum(priced, (r) => r.usd * r.savers)
  return {
    usd,
    saversUsd,
    savers: saversUsd / usd,
    depth: depthUsd ? usd / depthUsd : null,
  }
}

/** Synths left in the bank supply whose pool is gone. */
export function synthsWithoutPool(supply, pools) {
  const known = new Set((pools ?? []).map((p) => p.asset))
  return (supply ?? [])
    .filter((s) => SYNTH_DENOM.test(s.denom) && +s.amount > 0)
    .map((s) => ({
      asset: s.denom.toUpperCase().replace('/', '.'),
      synth: s.denom.toUpperCase(),
      supply: e8(s.amount),
    }))
    .filter((s) => !known.has(s.asset))
}

/** How a pool stands against the synth cap. */
export function capTone(depth, cap) {
  if (depth === null || !cap) return ''
  if (depth > cap) return 'bad'
  return depth >= cap * 0.9 ? 'warn' : 'good'
}

/** Segments for the split bar: the largest, then everything else as one. */
export function synthSplit(rows, total, top) {
  const priced = rows.filter((r) => r.usd)
  const parts = priced
    .slice(0, top)
    .map((r) => ({ key: r.asset, usd: r.usd, share: r.usd / total }))
  const rest = sum(priced.slice(top), (r) => r.usd)
  if (rest) parts.push({ key: 'others', usd: rest, share: rest / total })
  return parts
}
