const STO = ['sto', 'x3']
const THORWALLET = ['wr', 'w1', 'tgt']

const sum = (rows, key) => rows.reduce((total, r) => total + (+r[key] || 0), 0)
const largest = (rows, key) => Math.max(...rows.map((r) => +r[key] || 0))

function mergeRows(rows, names, combine) {
  const own = rows.filter((row) => names.includes(row.affiliate))
  if (!own.length) return rows

  return [
    ...rows.filter((row) => !names.includes(row.affiliate)),
    {
      ...own[0],
      affiliate: names[0],
      volume: combine(own, 'volume'),
      count: combine(own, 'count'),
      earnings: sum(own, 'earnings'),
    },
  ]
}

/**
 * Leaderboard rows with one row per interface for those that use several names.
 *
 * The leaderboard counts a "sto/x3" swap in full under both names, so THORChain
 * Swap takes the larger row: adding them would count those swaps twice.
 * THORWallet's names never share a swap, so its rows add up.
 */
export function mergeAffiliateRows(rows) {
  return mergeRows(mergeRows(rows ?? [], STO, largest), THORWALLET, sum)
}
