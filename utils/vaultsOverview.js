// Logic behind the /vaults page, kept out of the .vue file so it can be tested.
// Amounts are in RUNE. A figure whose source hasn't loaded is null, never 0.

// A vault holding more than its members bonded is at risk; past this it is
// well over.
export const OVER_LIMIT = 1.2
// The bars run a little past the bond, so going over it stays visible
export const BAR_SCALE = 1.4
// A vault with more outbounds waiting than this stands out
export const BUSY_VAULT = 20
export const BUSY_QUEUE = 50
// A chain is worth a warning when it is this much of all vault assets and more
// than this much of it sits in two vaults
const LARGE_CHAIN = 0.05
const CONCENTRATED = 0.9

const STATUS = {
  ActiveVault: 'active',
  RetiringVault: 'retiring',
  InactiveVault: 'retired',
}

const chainOf = (asset) => asset.split('.')[0].toUpperCase()
const total = (values) => values.reduce((a, b) => a + b, 0)

export const riskTone = (ratio) =>
  ratio === null
    ? undefined
    : ratio > OVER_LIMIT
      ? 'bad'
      : ratio > 1
        ? 'warn'
        : 'good'

export const isConcentrated = (share) => share > CONCENTRATED

/** RUNE per unit of each asset with a pool, or null before pools load. */
export function runePrices(pools) {
  if (!pools?.length) return null
  const prices = { 'THOR.RUNE': 1 }
  for (const { asset, assetPrice } of pools) {
    if (+assetPrice > 0) prices[asset] = +assetPrice
  }
  return prices
}

const bondOf = (members, bonds) =>
  bonds && total([...members].map((key) => bonds.get(key) ?? 0))

function bondsByKey(nodes) {
  if (!nodes?.length) return null
  return new Map(
    nodes.map((n) => [n.pub_key_set?.secp256k1, +n.total_bond / 1e8])
  )
}

/** One row per vault of /vaults/asgard. */
export function vaultRows(vaults, { prices, nodes } = {}) {
  const bonds = bondsByKey(nodes)
  return (vaults ?? []).map((v) => {
    const coins = (v.coins ?? []).filter((c) => +c.amount > 0)
    const chains = {}
    let unpriced = 0
    for (const { asset, amount } of prices ? coins : []) {
      if (prices[asset]) {
        const chain = chainOf(asset)
        const value = (+amount / 1e8) * prices[asset]
        chains[chain] = (chains[chain] ?? 0) + value
      } else {
        unpriced++
      }
    }
    const members = v.membership ?? []
    const holds = prices && total(Object.values(chains))
    const bond = bondOf(members, bonds)
    return {
      key: v.pub_key,
      // the vault page is found by address
      address: v.addresses?.find((a) => a.chain === 'THOR')?.address,
      status: STATUS[v.status] ?? 'retired',
      members,
      ins: +v.inbound_tx_count || 0,
      outs: +v.outbound_tx_count || 0,
      created: +v.block_height,
      since: +v.status_since,
      empty: !coins.length,
      chains,
      unpriced,
      holds,
      bond,
      ratio: holds !== null && bond ? holds / bond : null,
    }
  })
}

/** Headline figures over the vaults in use, active and retiring. */
export function vaultTotals(rows, nodes) {
  const active = rows.filter((r) => r.status === 'active')
  const live = rows.filter((r) => r.status !== 'retired')
  // a node can be in a retiring vault and an active one
  const members = new Set(live.flatMap((r) => r.members))
  const priced = live.length && live.every((r) => r.holds !== null)
  const holds = priced ? total(live.map((r) => r.holds)) : null
  const bond = live.length ? bondOf(members, bondsByKey(nodes)) : null
  // retiring vaults are being emptied, so they say nothing about the range
  const ratios = active.map((r) => r.ratio).filter((r) => r !== null)
  return {
    holds,
    bond,
    members: members.size,
    chains: new Set(live.flatMap((r) => Object.keys(r.chains))).size,
    ratio: holds !== null && bond ? holds / bond : null,
    min: ratios.length ? Math.min(...ratios) : null,
    max: ratios.length ? Math.max(...ratios) : null,
    ins: total(active.map((r) => r.ins)),
    outs: total(active.map((r) => r.outs)),
  }
}

/** Queued outbounds, grouped by the vault that has to sign them. */
export function queueByVault(queue, prices) {
  if (!queue) return null
  const vaults = {}
  for (const { vault_pub_key: key, chain, coin } of queue) {
    const v = (vaults[key] ??= { key, count: 0, value: 0, chains: {} })
    const price = prices?.[coin?.asset]
    v.count++
    if (price) v.value += (+coin.amount / 1e8) * price
    else v.unpriced = true
    v.chains[chain] = (v.chains[chain] ?? 0) + 1
  }
  const busiest = Object.values(vaults).sort((a, b) => b.count - a.count)[0]
  const count = queue.length
  const [chain, most] = Object.entries(busiest?.chains ?? {}).sort(
    (a, b) => b[1] - a[1]
  )[0] ?? [undefined, 0]
  const oneVault = !!busiest && busiest.count > count / 2
  return {
    count,
    vaults,
    spread: Object.keys(vaults).length,
    busiest: oneVault
      ? {
          key: busiest.key,
          count: busiest.count,
          chain: most > busiest.count / 2 ? chain : undefined,
          only: most === busiest.count,
        }
      : null,
    // one vault holding most of a short queue is nothing unusual
    busy: count > BUSY_QUEUE || (oneVault && busiest.count > BUSY_VAULT),
  }
}

/** Chains against vaults, largest chain first. `rows` are the vaults shown. */
export function chainGrid(rows) {
  const names = [...new Set(rows.flatMap((r) => Object.keys(r.chains)))]
  return names
    .map((chain) => {
      const values = rows.map((r) => r.chains[chain] ?? 0)
      const sum = total(values)
      const top = rows
        .map((r, i) => ({ key: r.key, value: values[i] }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 2)
      return {
        chain,
        total: sum,
        cells: rows.map((r, i) => ({
          key: r.key,
          value: values[i],
          share: values[i] / sum,
        })),
        top: top.filter((t) => t.value > 0).map((t) => t.key),
        topShare: total(top.map((t) => t.value)) / sum,
      }
    })
    .sort((a, b) => b.total - a.total)
}

/** The large chain that depends the most on two vaults, if any does. */
export function concentratedChain(grid) {
  // with two vaults or fewer, everything is in two vaults
  if (!grid.length || grid[0].cells.length < 3) return null
  const all = total(grid.map((c) => c.total))
  return (
    grid
      .filter((c) => c.total >= all * LARGE_CHAIN && isConcentrated(c.topShare))
      .sort((a, b) => b.topShare - a.topShare)[0] ?? null
  )
}
