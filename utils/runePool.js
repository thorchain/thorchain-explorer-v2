// Logic behind /pools/runepool, kept out of the .vue file so it can be tested.
import { networkSetting } from './pendulum.js'
import { claimedBySynths } from './poolOverview.js'
import { shortAsset } from './poolsOverview.js'

const E8 = 1e8
export const SECONDS_PER_BLOCK = 6

const ratio = (part, whole) => (whole > 0 ? part / whole : null)

/** One owner of RUNEPool: the providers or the Reserve, in RUNE. */
function ownerOf(owner, total) {
  const value = +owner.value / E8
  const deposit = +owner.current_deposit / E8
  const pnl = +owner.pnl / E8
  return {
    value,
    // what was put in, minus what was taken out
    deposit,
    pnl,
    result: ratio(pnl, deposit),
    share: ratio(value, total),
    units: +owner.units / E8,
  }
}

/** THORNode's /runepool in RUNE; null until it is loaded. */
export function runePoolSummary(data) {
  if (!data?.pol) return null
  const value = +data.pol.value / E8
  const providers = ownerOf(data.providers, value)
  return {
    value,
    deposit: +data.pol.current_deposit / E8,
    providers,
    reserve: ownerOf(data.reserve, value),
    unitPrice: ratio(providers.value, providers.units),
  }
}

/**
 * The pools RUNEPool is in, largest first. A pool counts both sides, as
 * THORNode does. `claimed` is set when synths are owed at least the whole pool,
 * so nothing is left for its LPs until synths are redeemed.
 */
export function positionRows(positions, thorPools) {
  return (positions ?? [])
    .filter((p) => +p.units > 0)
    .map((p) => {
      const pool = thorPools?.find((t) => t.asset === p.pool)
      const both = +pool?.balance_asset * 2
      return {
        asset: p.pool,
        name: shortAsset(p.pool),
        value: (+p.rune_redeem_value * 2) / E8,
        added: (+p.rune_deposit_value * 2) / E8,
        share: pool ? ratio(+p.units, +pool.LP_units) : undefined,
        synths: pool ? ratio(+pool.synth_supply, both) : undefined,
        claimed: claimedBySynths(pool),
        moved: Math.max(+p.last_add_height || 0, +p.last_withdraw_height || 0),
      }
    })
    .sort((a, b) => b.value - a.value || b.added - a.added)
}

/** Everyone who ever deposited, in RUNE. `wait` is blocks until unlocked. */
export function providerRows(providers, { height, maturity }) {
  const list = providers ?? []
  const units = list.reduce((t, p) => t + +p.units, 0)
  return list.map((p) => {
    const deposited = +p.deposit_amount / E8
    const pnl = +p.pnl / E8
    const age = height ? Math.max(0, height - p.last_deposit_height) : undefined
    return {
      asset: p.rune_address,
      address: p.rune_address,
      value: +p.value / E8,
      share: ratio(+p.units, units),
      deposited,
      withdrawn: +p.withdraw_amount / E8,
      pnl,
      // over everything they put in: after withdrawals, little or nothing of
      // the deposit can be left to compare with
      result: ratio(pnl, deposited),
      age,
      wait:
        age === undefined || !maturity
          ? undefined
          : Math.max(0, maturity - age),
      active: +p.units > 0,
    }
  })
}

/** Month-end units of the providers, from the first month with any. */
export function unitsHistory(intervals) {
  const list = intervals ?? []
  const first = list.findIndex((i) => +i.units > 0)
  if (first < 0) return []
  return list.slice(first).map((i) => ({
    time: +i.startTime * 1000,
    units: +i.units / E8,
    count: +i.count,
  }))
}

/** Change of the units over the last `months` months; null when too short. */
export function unitsChange(history, months = 12) {
  const before = history.at(-1 - months)
  return before ? history.at(-1).units / before.units - 1 : null
}

/** Whether deposits and withdrawals work now; null until Mimir is loaded. */
export function runePoolStatus(mimir, constants, height) {
  const value = (name) => networkSetting(name, mimir, constants)?.value
  const enabled = value('RUNEPoolEnabled')
  if (enabled === undefined) return null
  // a halt is the block it starts at
  const halted = (name) => value(name) > 0 && height >= value(name)
  return {
    deposits: enabled > 0 && !halted('RUNEPoolHaltDeposit'),
    withdrawals: enabled > 0 && !halted('RUNEPoolHaltWithdraw'),
    maturity: value('RUNEPoolDepositMaturityBlocks'),
    cap: value('POLMaxNetworkDeposit') / E8 || null,
  }
}
