// TCY page figures. Kept out of the .vue file so they can be tested.
import { networkSetting } from './pendulum.js'

// THORNode pays the TCY fund out at every multiple of this height
export const PAYOUT_BLOCKS = 14_400
const BLOCK_SECONDS = 6

export const TCY_FUNCTIONS = [
  { name: 'Claiming', key: 'TCYClaimingHalt' },
  { name: 'Claiming swap', key: 'TCYClaimingSwapHalt' },
  { name: 'Stake distribution', key: 'TCYStakeDistributionHalt' },
  { name: 'Staking', key: 'TCYStakingHalt' },
  { name: 'Unstaking', key: 'TCYUnstakingHalt' },
  { name: 'Trading', key: 'HaltTCYTrading' },
]

const e8 = (v) => (+v || 0) / 1e8

/** The six functions with their halt state. Null until Mimir is known. */
export function tcyFunctions(mimir, constants) {
  if (!mimir) return null
  return TCY_FUNCTIONS.map((f) => ({
    ...f,
    halted: (networkSetting(f.key, mimir, constants)?.value ?? 0) > 0,
  }))
}

/**
 * When the fund next pays out and how much it would pay as it stands. Only
 * whole multiples of `step` go out; the rest stays in the fund.
 */
export function nextPayout(height, fund, step) {
  if (!height) return null
  const blocks = PAYOUT_BLOCKS - (height % PAYOUT_BLOCKS)
  const known = step > 0 && Number.isFinite(fund)
  const amount = known ? Math.floor(fund / step) * step : null
  return {
    blocks,
    height: height + blocks,
    seconds: blocks * BLOCK_SECONDS,
    amount,
    rest: known ? fund - amount : null,
  }
}

/**
 * The fund as a bar with one segment per step, the last one part filled. Past
 * `max` segments the full ones become a single one, as they'd be too thin.
 */
export function fundSegments(fund, step, max = 20) {
  if (!(step > 0) || !Number.isFinite(fund)) return []
  const full = Math.floor(fund / step)
  const last = { size: 1, fill: fund / step - full, partial: true }
  const whole = (size) => ({ size, fill: 1, partial: false })
  return full >= max
    ? [whole(full), last]
    : [...Array.from({ length: full }, () => whole(1)), last]
}

/**
 * APR over the whole supply: a payout is split over all 210M TCY, not just the
 * staked part, so every staked TCY earns this rate.
 */
export function tcyApr(info, runePrice) {
  const cap = info?.TCYSupply * info?.price
  if (!cap || !runePrice) return null
  return (e8(info.last_week_earnings) * runePrice * 52) / cap
}

/**
 * TCY's market cap against RUNE's and against its own earnings. Both caps use
 * the total supply. A figure whose input is missing is null.
 */
export function tcyEconomics(info, runePrice) {
  const marketCap = info?.TCYSupply * info?.price
  if (!marketCap) return null
  const runeCap = e8(info.runeSupply) * runePrice || null
  const apr = tcyApr(info, runePrice)
  return {
    marketCap,
    runeCap,
    vsRune: runeCap && marketCap / runeCap,
    yearlyEarnings: apr ? apr * marketCap : null,
    multiple: apr ? 1 / apr : null,
  }
}

/** Payout rounds, newest first. `steps` needs the size of a step in RUNE. */
export function payoutRows(payouts, supply, step) {
  return (payouts ?? [])
    .map((p) => ({
      height: +p.blockHeight,
      time: +p.date * 1e3,
      amount: e8(p.amount),
      usd: e8(p.amount) * e8(p.price),
      recipients: +p.recipientCount,
      steps: step > 0 ? Math.round(e8(p.amount) / step) : null,
      per1000: supply ? (e8(p.amount) / supply) * 1000 : null,
    }))
    .sort((a, b) => b.height - a.height)
}

/** Daily staked and unstaked TCY. */
export function stakingDays(intervals) {
  return (intervals ?? []).map((i) => ({
    start: +i.startTime * 1e3,
    staked: e8(i.stakeAmount),
    unstaked: e8(i.unstakeAmount),
    net: e8(i.netAmount),
  }))
}

/**
 * Daily stake earnings from Midgard, in RUNE and in USD at each day's price.
 * Midgard reports nothing for the day still running, so that one is filled
 * from the TCY info. Pool fees are totalled apart: they aren't in the earnings.
 */
export function stakeEarnings(intervals, info, now) {
  if (!intervals?.length) return null
  const days = intervals.map((i) => {
    const pool = (name) => i.pools?.find((p) => p.pool === name)
    const price = +i.runePriceUSD || 0
    const today = +i.endTime * 1e3 > now
    const rune = e8(
      (today && info?.tcy_stake_eod) || pool('tcy_stake_reward')?.earnings
    )
    const fees = e8(
      (today && info?.tcy_pool_eod) || pool('THOR.TCY')?.totalLiquidityFeesRune
    )
    return {
      start: +i.startTime * 1e3,
      today,
      rune,
      usd: rune * price,
      feesUsd: fees * price,
    }
  })
  const total = (key) => days.reduce((a, d) => a + d[key], 0)
  return {
    days,
    rune: total('rune'),
    usd: total('usd'),
    feesUsd: total('feesUsd'),
  }
}

/** Where the fixed supply sits, largest first. The staked part leaves out the
 * treasury's stake, which counts as treasury. */
export function tcySupply(info) {
  if (!info?.TCYSupply) return null
  const parts = {
    staked: e8(info.staker_info?.total) - e8(info.treasury_staked),
    treasury: e8(info.treasury) + e8(info.treasury_staked),
    unclaimed: e8(info.unclaim_info?.total),
    unstaked: e8(info.claimed_not_staked),
    protocol: e8(info.pol_tcy),
    pooled: e8(info.tcy_in_pool),
  }
  return Object.entries(parts)
    .map(([key, amount]) => ({
      key,
      amount,
      share: amount / info.TCYSupply,
      usd: amount * info.price,
    }))
    .sort((a, b) => b.amount - a.amount)
}

/** Claimed against unclaimed, and the unclaimed TCY by asset. */
export function tcyClaims(info) {
  if (!info?.claimed_info || !info.unclaim_info) return null
  const claimed = e8(info.claimed_info.total)
  const unclaimed = e8(info.unclaim_info.total)
  const wallets = +info.claimed_info.count + +info.unclaim_info.count
  return {
    claimed,
    unclaimed,
    unclaimedUsd: unclaimed * info.price,
    share: claimed / (claimed + unclaimed || 1),
    claimedWallets: +info.claimed_info.count,
    unclaimedWallets: +info.unclaim_info.count,
    walletShare: +info.claimed_info.count / (wallets || 1),
    assets: Object.entries(info.unclaim_info.assets ?? {})
      .map(([asset, v]) => ({
        asset,
        amount: e8(v),
        usd: e8(v) * info.price,
        share: e8(v) / (unclaimed || 1),
      }))
      .sort((a, b) => b.amount - a.amount),
  }
}
