/**
 * Multi-message contract transactions.
 *
 * A single Cosmos tx can carry several MsgExecuteContract messages, and
 * Midgard reports each one as its own `contract` action. Three things about
 * that shape have to be corrected for before the page can render it:
 *
 * - Midgard does not return the actions in message order and has no
 *   msg_index field. The index is only on the wasm events (`msg_index`
 *   attribute), so we read it from there.
 * - When a FIN book fills against its virtual liquidity, the
 *   `rujira-thorchain-swap` contract swaps through a THORChain pool inside
 *   the message. Midgard raises that nested swap as a top-level `swap`
 *   action (in/out both the contract), and attaches its output to the `out`
 *   of every contract action in the tx. It is an internal fill, not a leg
 *   the user traded.
 * - Contract actions have empty `in` coins; what the sender attached is
 *   only in `metadata.contract.funds`.
 *
 * Kept free of `~` imports so specs/ can load it under plain node.
 */

const SWAP_EVENT = 'wasm-rujira-fin/swap'
const TRADE_EVENT = 'wasm-rujira-fin/trade'
const THORCHAIN_SWAP_EVENT = 'wasm-rujira-thorchain-swap/swap'

const attrsOf = (e) =>
  Object.fromEntries((e.attributes || []).map(({ key, value }) => [key, value]))

const eventsOf = (action) => action?.metadata?.contract?.contractEvents || []

function parseCoin(str = '') {
  const s = `${str}`.trim()
  const amount = parseInt(s) || 0
  const denom = s.replace(/^\d+/, '').trim()
  return { amount, denom }
}

/** The message's position in the tx, from its wasm events; null if absent. */
export function msgIndexOf(action) {
  for (const e of eventsOf(action)) {
    const idx = (e.attributes || []).find((a) => a.key === 'msg_index')
    if (idx && idx.value !== '' && !isNaN(parseInt(idx.value))) {
      return parseInt(idx.value)
    }
  }
  return null
}

/** Contract actions in message order; actions without an index keep their place at the end. */
export function orderContractActions(actions = []) {
  return actions
    .map((action, pos) => ({ action, pos, idx: msgIndexOf(action) }))
    .sort((a, b) => {
      if (a.idx == null && b.idx == null) return a.pos - b.pos
      if (a.idx == null) return 1
      if (b.idx == null) return -1
      return a.idx - b.idx || a.pos - b.pos
    })
    .map((x) => x.action)
}

/** The contract the message executed: the first `execute` event, else out[0]. */
export function contractAddressOf(action) {
  const exec = eventsOf(action).find((e) => e.type === 'execute')
  return (
    (exec && attrsOf(exec)._contract_address) || action?.out?.[0]?.address || ''
  )
}

/**
 * Short name for the message: its top-level key, plus the inner key when the
 * value is an object with exactly one key (`account.claim`, `range.create`).
 */
export function msgTypeOf(action) {
  const msg = action?.metadata?.contract?.msg
  if (!msg || typeof msg !== 'object') return ''
  const [top] = Object.keys(msg)
  if (!top) return ''
  const inner = msg[top]
  if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
    const keys = Object.keys(inner)
    if (
      keys.length === 1 &&
      inner[keys[0]] &&
      typeof inner[keys[0]] === 'object'
    ) {
      return `${top}.${keys[0]}`
    }
  }
  return top
}

/** One row per message: what it called, with what, and whether it failed. */
export function summarizeContractMessages(actions = []) {
  return orderContractActions(actions).map((action, pos) => {
    const funds = action?.metadata?.contract?.funds || ''
    return {
      action,
      msgIndex: msgIndexOf(action) ?? pos,
      contract: contractAddressOf(action),
      sender: action?.in?.[0]?.address || '',
      msgType: msgTypeOf(action),
      msg: action?.metadata?.contract?.msg ?? null,
      funds: funds
        .split(',')
        .map(parseCoin)
        .filter((c) => c.denom && c.amount > 0),
      failed: (action?.metadata?.contract?.code ?? 0) > 0,
      logs: action?.metadata?.contract?.logs || '',
    }
  })
}

/**
 * Contracts that ran a `rujira-thorchain-swap` inside any of the messages.
 * A non-contract action whose sender is one of these is that nested pool
 * swap, not something the user did.
 */
export function internalSwapContracts(actions = []) {
  const out = new Set()
  actions.forEach((action) =>
    eventsOf(action)
      .filter((e) => e.type === THORCHAIN_SWAP_EVENT)
      .forEach((e) => {
        const addr = attrsOf(e)._contract_address
        if (addr) out.add(addr)
      })
  )
  return out
}

/** Non-contract, non-refund actions that are not nested internal fills. */
export function unexplainedActions(rawActions = []) {
  const contracts = rawActions.filter((a) => a.type === 'contract')
  const internal = internalSwapContracts(contracts)
  return rawActions.filter(
    (a) =>
      a.type !== 'contract' &&
      a.type !== 'refund' &&
      !internal.has(a.in?.[0]?.address || '')
  )
}

/**
 * One hop per FIN `swap` event: who swapped what on which pair.
 *
 * The sent denom comes from the funds the owner transferred to the pair (or
 * the message's funds), the received denom from the pair's transfer back to
 * the owner of exactly the `received` amount. Both come from the tx itself,
 * so no pair registry is needed.
 */
function hopsOf(action) {
  const events = eventsOf(action)
  const funds = parseCoin(action?.metadata?.contract?.funds || '')
  const minReturn = action?.metadata?.contract?.msg?.swap?.min_return
  return events
    .filter((e) => e.type === SWAP_EVENT)
    .map((e) => {
      const a = attrsOf(e)
      const pair = a._contract_address || ''
      const owner = a.owner || ''
      const sent = parseInt(a.sent) || 0
      const received = parseInt(a.received) || 0
      const transfers = events
        .filter((t) => t.type === 'transfer')
        .map((t) => ({ ...attrsOf(t), coin: parseCoin(attrsOf(t).amount) }))
      const inTransfer = transfers.find(
        (t) =>
          t.sender === owner && t.recipient === pair && t.coin.amount === sent
      )
      const outTransfer = transfers.find(
        (t) =>
          t.sender === pair &&
          t.recipient === owner &&
          t.coin.amount === received
      )
      const fills = events.filter(
        (t) => t.type === TRADE_EVENT && attrsOf(t)._contract_address === pair
      ).length
      return {
        msgIndex:
          a.msg_index != null ? parseInt(a.msg_index) : msgIndexOf(action),
        pair,
        owner,
        sent,
        sentDenom:
          inTransfer?.coin.denom ||
          (funds.amount === sent ? funds.denom : '') ||
          funds.denom,
        received,
        receivedDenom: outTransfer?.coin.denom || '',
        fee: parseInt(a.fee) || 0,
        price: a.price || '',
        minReturn: minReturn ? parseInt(minReturn) || 0 : null,
        fills,
        viaThorchain: events.some((t) => t.type === THORCHAIN_SWAP_EVENT),
        failed: (action?.metadata?.contract?.code ?? 0) > 0,
        action,
      }
    })
}

/**
 * Resolves several FIN market swaps signed together into a route.
 *
 * Returns null unless there are at least two contract actions and every one
 * of them is a FIN market swap (msg.swap, with its swap event). Hops are in
 * message order. `isChain` is true when each hop spends what the previous
 * one received (USDC→TCY, TCY→RUNE, RUNE→BTC, or a loop back to USDC for an
 * arbitrage); then input is the first hop's
 * spend and output the last hop's receipt, and `leftovers` are intermediate
 * amounts received but not spent on. Otherwise the swaps are independent and
 * inputs/outputs are the sender's net flows per denom.
 */
export function resolveFinRoute(rawActions = []) {
  const contracts = orderContractActions(
    rawActions.filter((a) => a.type === 'contract')
  )
  if (contracts.length < 2) return null
  const perAction = contracts.map(hopsOf)
  const allSwaps = contracts.every(
    (a, i) => a?.metadata?.contract?.msg?.swap && perAction[i].length > 0
  )
  if (!allSwaps) return null

  const hops = perAction
    .flat()
    .sort((a, b) => (a.msgIndex ?? 0) - (b.msgIndex ?? 0))
  const sender = contracts[0]?.in?.[0]?.address || hops[0].owner

  const net = {}
  hops.forEach((h) => {
    if (h.sentDenom) net[h.sentDenom] = (net[h.sentDenom] || 0) - h.sent
    if (h.receivedDenom)
      net[h.receivedDenom] = (net[h.receivedDenom] || 0) + h.received
  })
  const byAmount = (sign) =>
    Object.entries(net)
      .filter(([, v]) => (sign < 0 ? v < 0 : v > 0))
      .map(([denom, v]) => ({ denom, amount: Math.abs(v) }))
      .sort((a, b) => b.amount - a.amount)

  const isChain =
    hops.length > 1 &&
    hops.every(
      (h, i) =>
        i === 0 || (h.sentDenom && h.sentDenom === hops[i - 1].receivedDenom)
    )

  const first = hops[0]
  const last = hops[hops.length - 1]
  const input = isChain
    ? { denom: first.sentDenom, amount: first.sent }
    : byAmount(-1)[0] || null
  const output = isChain
    ? { denom: last.receivedDenom, amount: last.received }
    : byAmount(1)[0] || null
  const leftovers = isChain
    ? hops
        .slice(0, -1)
        .map((h, i) => ({
          denom: h.receivedDenom,
          amount: h.received - hops[i + 1].sent,
        }))
        .filter((l) => l.denom && l.amount > 0)
    : []

  return {
    hops,
    sender,
    isChain,
    input,
    output,
    inputs: byAmount(-1),
    outputs: byAmount(1),
    leftovers,
    internalSwapContracts: internalSwapContracts(contracts),
    failed: hops.some((h) => h.failed),
  }
}
