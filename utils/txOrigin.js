// Where the back link of the transaction page leads: the overview, address or
// transactions list it was opened from, otherwise all transactions.

export const ALL_TRANSACTIONS = { to: '/txs', label: 'All Transactions' }

const shorten = (address) =>
  address.length > 16 ? `${address.slice(0, 6)}…${address.slice(-6)}` : address

export const isTxPath = (path) => path.startsWith('/tx/')

export function backLink(fullPath) {
  const path = (fullPath ?? '').split(/[?#]/)[0].replace(/\/+$/, '')
  if (path === '/dashboard') return { to: fullPath, label: 'Overview' }
  if (path === '/txs') return { ...ALL_TRANSACTIONS, to: fullPath }
  const address = /^\/address\/([^/]+)$/.exec(path)?.[1]
  if (address) {
    let name = address
    try {
      name = decodeURIComponent(address)
    } catch {}
    return { to: fullPath, label: `Address ${shorten(name)}` }
  }
  return ALL_TRANSACTIONS
}

// The page a transaction was opened from. `saved` is what its history entry
// already holds (after a reload or the browser's back button); `current` is
// kept when going from one transaction to another.
export function originOf({ saved, from, current }) {
  if (saved !== undefined) return saved
  if (!from.matched.length) return null // opened directly
  return isTxPath(from.path) ? current : from.fullPath
}
