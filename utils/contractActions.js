// What a Rujira contract call does, read from its message. Used by the
// transaction tables.

const events = (action) => action?.metadata?.contract?.contractEvents || []

/** @returns {string|null} null when neither message nor events are known */
export function contractActionType(action) {
  const msg = action?.metadata?.contract?.msg || {}
  if (msg.order) {
    return (msg.order[0] || []).length > 1 ? 'Scale Order' : 'Limit Order'
  }
  if (msg.swap) return 'Market Order'
  if (msg.cancel_instance) return 'Cancel Strategy'
  if (Array.isArray(msg.execute)) return 'Execute Strategies'
  if (msg.liquidate) return 'Liquidation'
  if (msg.liquid && 'bond' in msg.liquid) return 'Liquid Stake'
  if (msg.liquid && 'unbond' in msg.liquid) return 'Liquid Unstake'
  if ('withdraw' in msg) return 'Ghost Vault Withdraw'
  if ('deposit' in msg) return 'Ghost Vault Deposit'
  if (msg.account?.claim !== undefined) return 'Claim Rewards'
  if (msg.account && 'bond' in msg.account) return 'Yielding Stake'
  if (msg.account && 'unbond' in msg.account) return 'Yielding Unstake'
  if (msg.account) return 'Credit Account'
  if (msg.range?.create) return 'CCL Range'
  if (msg.range?.claim) return 'Claim Yield'
  if (msg.range?.transfer) return 'Transfer CCL'
  // Event-based fallbacks only — every msg-based check above must stay
  // ahead of them. A range action settles its position through the book,
  // so it emits `wasm-rujira-fin/trade` too and would otherwise be
  // mislabelled "Market Order".
  const types = events(action).map((e) => e.type)
  if (types.includes('wasm-calc-manager/strategy.execute')) {
    return 'CALC Strategy'
  }
  if (types.includes('wasm-rujira-fin/trade')) return 'Market Order'
  return null
}

/**
 * Cosmos coins as text, e.g. "100rune,5x/ruji". `denom` keeps its case.
 * @returns {{ asset: string, amount: number }[]}
 */
export function parseCoins(text) {
  return String(text ?? '')
    .split(',')
    .map((coin) => coin.trim().match(/^(\d+)(\D.*)$/))
    .filter(Boolean)
    .map(([, amount, asset]) => ({ asset, amount: Number(amount) }))
}

/** Coins the call paid to `owner`, summed per denom. */
export function contractReceived(action, owner) {
  const total = new Map()
  for (const event of events(action)) {
    if (event.type !== 'coin_received') continue
    const attribute = (key) =>
      event.attributes?.find((a) => a.key === key)?.value
    if (attribute('receiver') !== owner) continue
    for (const { asset, amount } of parseCoins(attribute('amount'))) {
      total.set(asset, (total.get(asset) ?? 0) + amount)
    }
  }
  return [...total].map(([asset, amount]) => ({ asset, amount }))
}
