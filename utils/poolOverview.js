// Logic behind /pool/<asset>, kept out of the .vue files so it can be tested.
// Amounts are in 1e8 units, Midgard's USD volumes in cents, times in seconds.
import { addressTypes } from './address.js'
import { chainHalts } from './chainHalts.js'
import { ALLOCATIONS } from './systemEarnings.js'

const E8 = 1e8
const sum = (list, pick) => list.reduce((a, x) => a + (pick(x) || 0), 0)

/** Finished days only: the running day has no totals in the history yet. */
export const completeDays = (intervals, now = Date.now()) =>
  (intervals ?? []).filter((it) => +it.endTime * 1000 <= now)

/**
 * What can be done with the pool: true, false, or null while it isn't known.
 * Withdrawals only stop with the chain's LP actions; deposits also have a
 * switch per pool.
 */
export function poolSwitches({ pool, inbound, mimir, height }) {
  if (!pool) return { trading: null, deposits: null, withdrawals: null }
  const chain = pool.asset.split('.')[0]
  // THOR pools have no inbound address
  const halts = chainHalts(inbound ?? { chain }, mimir, height)
  const known = mimir && (inbound || chain === 'THOR')
  const open = (check) =>
    check.status === 'halted' ? false : known ? true : null
  const withdrawals = open(halts.lp)
  const depositPause = +(
    mimir?.[`PAUSELPDEPOSIT-${pool.asset.replace('.', '-').toUpperCase()}`] ?? 0
  )
  return {
    trading: pool.trading_halted ? false : open(halts.trading),
    deposits: depositPause > 0 ? false : withdrawals,
    withdrawals,
  }
}

/**
 * Who got the pool's fees, per day and in total, in RUNE. What LPs don't get
 * goes to the nodes and the protocol's allocations. That is only reported for
 * the whole network, so the pool's part is split by the same proportions.
 */
export function feeSplit(intervals, asset) {
  const days = intervals.map((it) => {
    const pool = it.pools?.find((p) => p.pool === asset)
    const fees = (+pool?.totalLiquidityFeesRune || 0) / E8
    const lps = Math.min(Math.max((+pool?.earnings || 0) / E8, 0), fees)
    const bonders = Math.max(+it.bondingEarnings || 0, 0)
    const allocated = sum(
      ALLOCATIONS,
      (a) => +it.pools?.find((p) => p.pool === a.pool)?.earnings
    )
    const nodes = bonders ? ((fees - lps) * bonders) / (bonders + allocated) : 0
    return {
      time: +it.startTime * 1000,
      fees,
      usd: fees * (+it.runePriceUSD || 0),
      lps,
      nodes,
      protocol: fees - lps - nodes,
    }
  })
  const total = (key) => sum(days, (d) => d[key])
  return {
    days,
    fees: total('fees'),
    usd: total('usd'),
    lps: total('lps'),
    nodes: total('nodes'),
    protocol: total('protocol'),
  }
}

/** A yearly rate of `value` made over `days`, against `base`. */
export const yearlyShare = (value, days, base) =>
  days > 0 && base > 0 ? ((value / days) * 365) / base : null

export const SWAP_TYPES = [
  { key: 'native', name: 'Native', fields: ['toAsset', 'toRune'] },
  { key: 'trade', name: 'Trade asset', fields: ['toTrade', 'fromTrade'] },
  {
    key: 'secured',
    name: 'Secured asset',
    fields: ['toSecured', 'fromSecured'],
  },
  { key: 'synth', name: 'Synth', fields: ['synthMint', 'synthRedeem'] },
]

/** Daily volume by type in USD. Types without any volume are left out. */
export function swapVolumes(intervals) {
  const days = intervals.map((it) => {
    const day = { time: +it.startTime * 1000, count: +it.totalCount || 0 }
    for (const { key, fields } of SWAP_TYPES) {
      day[key] = sum(fields, (f) => +it[`${f}VolumeUSD`]) / 100
    }
    day.total = sum(SWAP_TYPES, (t) => day[t.key])
    return day
  })
  const total = sum(days, (d) => d.total)
  return {
    days,
    total,
    count: sum(days, (d) => d.count),
    types: SWAP_TYPES.map(({ key, name }) => {
      const usd = sum(days, (d) => d[key])
      return { key, name, usd, share: total ? usd / total : 0 }
    }).filter((t) => t.usd > 0),
    // days without a swap, unless the pool had none at all
    empty: total ? days.filter((d) => !d.total).map((d) => d.time) : [],
  }
}

/**
 * The largest counterpart pools. Swaps with one counterpart are part of the
 * pool's volume, so a row above that volume is a reporting error: those are
 * returned apart.
 */
export function counterpartPools(counterparts, poolVolume, limit) {
  const rows = (counterparts ?? [])
    .map((c) => ({
      pool: c.pool,
      usd: +c.volumeUSD / E8,
      count: +c.swapCount,
    }))
    .sort((a, b) => b.usd - a.usd)
  return {
    rows: rows.filter((r) => r.usd <= poolVolume).slice(0, limit),
    rejected: rows.filter((r) => !(r.usd <= poolVolume)).map((r) => r.pool),
  }
}

/**
 * The part of the pool that belongs to its LPs. Synths hold units as well and
 * can crowd LPs out completely.
 */
export const lpClaim = (pool) =>
  +pool?.pool_units > 0 ? +pool.LP_units / +pool.pool_units : null

/**
 * Whether synths are owed at least both sides of the pool, which leaves nothing
 * for its LPs to redeem. Takes THORNode's pool: Midgard overcounts synths.
 */
export const claimedBySynths = (pool) =>
  +pool?.balance_asset > 0 && +pool.synth_supply >= +pool.balance_asset * 2

/** What LP units can be redeemed for, in the pool's asset and RUNE. */
export function redeemable(units, pool) {
  const share = +pool?.pool_units > 0 ? +units / +pool.pool_units : 0
  return {
    asset: (share * +pool?.balance_asset || 0) / E8,
    rune: (share * +pool?.balance_rune || 0) / E8,
  }
}

const typeOf = (lp) =>
  lp.rune_address && lp.asset_address
    ? 'both'
    : lp.rune_address
      ? 'rune'
      : 'asset'

// Liquidity that isn't a user's. POL and the Reserve (RUNEPool) are named as on
// the pools page.
export const LP_OWNERS = [
  { key: 'pol', name: 'POL' },
  { key: 'reserve', name: 'Reserve' },
  { key: 'treasury', name: 'Treasury' },
  { key: 'other', name: 'Other LPs' },
]

// Holds protocol-owned liquidity outside the POL reserve module
const POL_ADDRESS = 'thor1vmafl8f3s6uuzwnxkqz0eza47v6ecn0t086r2p'

/** `modules` has the network's own `pol` and `reserve` addresses. */
function ownerOf(address, modules) {
  if (!address) return 'other'
  if (address === modules?.pol || address === POL_ADDRESS) return 'pol'
  if (address === modules?.reserve) return 'reserve'
  return addressTypes[address] === 'treasury' ? 'treasury' : 'other'
}

/** One row per position, largest first. Shares are of the LP units. */
export function lpRows(positions, pool, runePrice, modules) {
  const list = [...(positions ?? [])].sort((a, b) => b.units - a.units)
  const units = sum(list, (p) => +p.units)
  const price =
    +pool?.balance_asset > 0
      ? (+pool.balance_rune / +pool.balance_asset) * runePrice
      : 0
  return list.map((p) => {
    const redeem = redeemable(p.units, pool)
    const added = {
      asset: (+p.asset_deposit_value || 0) / E8,
      rune: (+p.rune_deposit_value || 0) / E8,
    }
    return {
      id: `${p.rune_address ?? ''}/${p.asset_address ?? ''}`,
      address: p.rune_address || p.asset_address,
      // shown under the RUNE address when a position has both
      paired: p.rune_address ? p.asset_address : undefined,
      type: typeOf(p),
      owner: ownerOf(p.rune_address, modules),
      share: units ? +p.units / units : 0,
      added,
      addedUsd: added.asset * price + added.rune * runePrice,
      redeem,
      usd: redeem.asset * price + redeem.rune * runePrice,
      height: +p.last_add_height || null,
      pending: +p.pending_asset > 0 || +p.pending_rune > 0,
    }
  })
}

/** The positions at a glance, by type and by owner. */
export function lpSummary(rows) {
  const group = (key, list) => ({
    key,
    count: list.length,
    share: rows.length ? list.length / rows.length : 0,
    // of the LP units
    held: sum(list, (r) => r.share),
    usd: sum(list, (r) => r.usd),
  })
  return {
    count: rows.length,
    pending: rows.filter((r) => r.pending).length,
    top10: sum(rows.slice(0, 10), (r) => r.share),
    types: ['both', 'asset', 'rune'].map((key) =>
      group(
        key,
        rows.filter((r) => r.type === key)
      )
    ),
    owners: LP_OWNERS.map(({ key, name }) => ({
      name,
      ...group(
        key,
        rows.filter((r) => r.owner === key)
      ),
    })).filter((o) => o.count),
  }
}

/** Rows that match a filter and contain the text in one of their addresses. */
export function filterLps(rows, filter, search) {
  const text = search.trim().toLowerCase()
  const matches = {
    all: () => true,
    protocol: (r) => r.owner !== 'other',
    pending: (r) => r.pending,
  }
  const match = matches[filter] ?? ((r) => r.type === filter)
  return rows.filter(
    (r) => match(r) && (!text || r.id.toLowerCase().includes(text))
  )
}
