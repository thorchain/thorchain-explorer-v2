// Logic behind the /holders page, kept out of the .vue file so it can be
// tested. Shares are fractions of the asset's total supply, and null while the
// supply isn't known.

import labels, { addressTypes } from './address.js'

export const RUNE = 'THOR.RUNE'

// In the order the page lists them
export const HOLDER_TYPES = [
  { key: 'wallet', name: 'Wallet', plural: 'Wallets' },
  { key: 'module', name: 'Protocol module', plural: 'Protocol modules' },
  { key: 'exchange', name: 'Exchange', plural: 'Exchanges' },
  { key: 'treasury', name: 'Treasury', plural: 'Treasury' },
  { key: 'contract', name: 'Contract', plural: 'Contracts' },
  { key: 'protocol', name: 'Other protocol', plural: 'Other protocols' },
]

// Accounts are 20 bytes and contracts 32, which is 38 and 58 characters
// after the "thor1"
const isContract = (address) =>
  address.split('1').slice(1).join('1').length > 50

export function holderType(address) {
  return addressTypes[address] ?? (isContract(address) ? 'contract' : 'wallet')
}

const sum = (rows) => rows.reduce((total, r) => total + r.amount, 0)
const shareOf = (amount, supply) => (supply > 0 ? amount / supply : null)

/** Rows of the holders endpoint for one asset, largest first. */
export function holderRows(data, asset, supply) {
  return (Array.isArray(data) ? data : [])
    .map(({ address, coins }) => ({
      address,
      name: labels[address] ?? '',
      type: holderType(address),
      amount: +(coins?.find((c) => c.asset === asset)?.amount ?? 0) / 1e8,
    }))
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map((r, i) => ({ ...r, rank: i + 1, share: shareOf(r.amount, supply) }))
}

/**
 * The rows of one type ('all' for every row) with their running total. The
 * rank stays the one in the full list.
 */
export function filterHolders(rows, type, supply) {
  let running = 0
  return rows
    .filter((r) => type === 'all' || r.type === type)
    .map((r) => {
      running += r.amount
      return { ...r, running: shareOf(running, supply) }
    })
}

/** Holder types that occur, with their count, total and share. */
export function holderTotals(rows, supply) {
  return HOLDER_TYPES.map((t) => {
    const list = rows.filter((r) => r.type === t.key)
    const amount = sum(list)
    return { ...t, count: list.length, amount, share: shareOf(amount, supply) }
  }).filter((t) => t.count)
}

/** Supply that none of the listed holders has; null when it can't be known. */
export function everyoneElse(rows, supply) {
  const amount = supply - sum(rows)
  return supply > 0 && amount >= 0 ? { amount, share: amount / supply } : null
}

/** What the largest 1, 10, 50, 100 and all listed wallets hold together. */
export function walletConcentration(rows, supply) {
  const wallets = rows.filter((r) => r.type === 'wallet')
  if (!wallets.length) return []
  return [1, 10, 50, 100]
    .filter((n) => n < wallets.length)
    .concat(wallets.length)
    .map((count) => {
      const amount = sum(wallets.slice(0, count))
      return { count, amount, share: shareOf(amount, supply) }
    })
}

/**
 * USD price of an asset, null when no pool prices it. Trade, secured and synth
 * assets are worth their native coin.
 */
export function holderPrice(asset, pools, runePrice) {
  if (asset === RUNE) return +runePrice || null
  const native =
    { TCY: 'THOR.TCY', 'X/RUJI': 'THOR.RUJI' }[asset] ??
    // only the first separator: ETH-USDC-0X… is ETH.USDC-0X…
    (asset.includes('.') ? asset : asset.replace(/[-~/]/, '.'))
  const pool = pools?.find((p) => p.asset.toUpperCase() === native)
  return +pool?.assetPriceUSD || null
}
