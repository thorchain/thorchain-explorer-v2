// Logic behind the /network/outbound-fees page, kept out of the .vue file so it
// can be tested. Amounts from /thorchain/outbound_fees are in 1e8 units.

const BPS = 10_000
// Assets this close to the highest multiplier are treated as being at it
const NEAR_MAX = 0.1

/**
 * The multiplier THORNode gives an asset for its surplus: the highest with no
 * surplus, falling in a straight line to the lowest at the target.
 */
export function multiplierAt(surplus, { max, min, target }) {
  const progress = target > 0 ? Math.min(Math.max(surplus, 0) / target, 1) : 1
  return max - (max - min) * progress
}

const gasTone = (used) =>
  used === null ? '' : used >= 1 ? 'bad' : used >= 0.9 ? 'warn' : 'good'

// Gas spent as a share of the fees withheld; null when nothing was withheld
function gasUse(withheld, spent) {
  const used = withheld > 0 ? spent / withheld : null
  return { used, usedTone: gasTone(used) }
}

/**
 * One row per asset. settings: { max, min, target } with the multipliers as
 * ratios and the target in RUNE; undefined while they aren't known.
 */
export function feeRows(fees, settings) {
  return (fees ?? [])
    .filter((f) => f.asset !== 'THOR.RUNE')
    .map((f) => {
      const [chain, symbol] = f.asset.split('.')
      const ticker = symbol.split('-')[0]
      const withheld = +(f.fee_withheld_rune ?? 0) / 1e8
      const spent = +(f.fee_spent_rune ?? 0) / 1e8
      const surplus = +(f.surplus_rune ?? 0) / 1e8
      const bps = f.dynamic_multiplier_basis_points
      const multiplier = bps === undefined ? null : +bps / BPS
      const known = settings && multiplier !== null
      const atMax = !!known && multiplier >= settings.max - NEAR_MAX
      const atMin = !!known && !atMax && multiplier <= settings.min
      return {
        asset: f.asset,
        chain,
        ticker,
        name: `${chain}.${ticker}`,
        fee: +f.outbound_fee / 1e8,
        withheld,
        spent,
        surplus,
        toTarget: settings?.target > 0 ? surplus / settings.target : null,
        multiplier,
        atMax,
        atMin,
        tone: atMax ? 'bad' : atMin ? 'good' : multiplier >= 1.5 ? 'warn' : '',
        ...gasUse(withheld, spent),
      }
    })
}

export function feeTotals(rows) {
  const sum = (key) => rows.reduce((a, r) => a + r[key], 0)
  const withheld = sum('withheld')
  const spent = sum('spent')
  return {
    withheld,
    spent,
    surplus: sum('surplus'),
    ...gasUse(withheld, spent),
  }
}

/** Assets under their chain; chains and assets by gas spent, largest first. */
export function feesByChain(rows) {
  const chains = {}
  for (const row of rows) (chains[row.chain] ??= []).push(row)
  return Object.entries(chains)
    .map(([chain, assets]) => ({
      chain,
      assets: assets.sort((a, b) => b.spent - a.spent),
      atMax: assets.filter((a) => a.atMax).length,
      ...feeTotals(assets),
    }))
    .sort((a, b) => b.spent - a.spent)
}
