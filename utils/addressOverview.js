// Address page: what an address holds and how its transactions read.
import { contractReceived, parseCoins } from './contractActions.js'

const E8 = 1e8
const DAY = 86400

export const isThorAddress = (address) => /^[st]?thor1/i.test(address ?? '')

// ---------------------------------------------------------------------------
// Holdings
// ---------------------------------------------------------------------------

/** Price of a balance in USD; null when no pool prices it. */
function balancePrice(asset, pools, runePrice) {
  if (asset.chain === 'THOR' && asset.ticker === 'RUNE') {
    return Number(runePrice) || null
  }
  // sRUJI is staked RUJI
  const ticker =
    asset.chain === 'THOR' && asset.ticker === 'sRUJI' ? 'RUJI' : asset.ticker
  // Chain and ticker, so trade, secured and synth assets match their pool too
  const pool = (pools ?? []).find((p) => {
    const [chain, symbol = ''] = p.asset.split('.')
    return chain === asset.chain && symbol.split('-')[0] === ticker
  })
  return Number(pool?.assetPriceUSD) || null
}

/**
 * Liquid balances, highest value first, then the ones without a price.
 * @param {{ asset: object, quantity: number|string }[]} balances
 */
export function walletRows(balances, pools, runePrice) {
  const rows = (balances ?? [])
    .filter((b) => b?.asset && Number(b.quantity) > 0)
    .map(({ asset, quantity }) => {
      const price = balancePrice(asset, pools, runePrice)
      const amount = Number(quantity)
      return { asset, amount, value: price === null ? null : price * amount }
    })
  const total = rows.reduce((sum, r) => sum + (r.value ?? 0), 0)
  return rows
    .map((r) => ({
      ...r,
      share: r.value !== null && total > 0 ? r.value / total : null,
    }))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || b.amount - a.amount)
}

/**
 * LP and saver positions. Midgard has no USD value of a deposit, so the added
 * amounts are given as they were.
 * @param {object[]} [members] Midgard member/<address> `pools`
 * @param {object[]} [savers] Midgard saver/<address> `pools`
 */
export function liquidityRows(members, savers, pools, runePrice) {
  const byAsset = new Map((pools ?? []).map((p) => [p.asset, p]))
  const e8 = (v) => Number(v ?? 0) / E8
  const lps = (members ?? []).map((m) => {
    const pool = byAsset.get(m.pool)
    const known = !!pool
    // Synths worth more than twice the pool's asset turn Midgard's units
    // negative. THORNode then redeems nothing for an LP.
    const overhang = known && !(Number(pool.units) > 0)
    const share = overhang ? 0 : Number(m.liquidityUnits) / Number(pool?.units)
    const rune = known ? share * e8(pool.runeDepth) : null
    const asset = known ? share * e8(pool.assetDepth) : null
    return {
      key: `lp-${m.pool}-${m.runeAddress}-${m.assetAddress}`,
      pool: m.pool,
      saver: false,
      overhang,
      share: known && !overhang ? share : null,
      rune,
      asset,
      value: known
        ? rune * (Number(runePrice) || 0) + asset * Number(pool.assetPriceUSD)
        : null,
      added: { rune: e8(m.runeAdded), asset: e8(m.assetAdded) },
      withdrawn: { rune: e8(m.runeWithdrawn), asset: e8(m.assetWithdrawn) },
      firstAdded: Number(m.dateFirstAdded) || null,
      active: Number(m.liquidityUnits) > 0,
    }
  })
  const saved = (savers ?? []).map((s) => {
    // a saver pool can come as its synth, BTC/BTC
    const name = s.pool.replace('/', '.')
    const pool = byAsset.get(name)
    const share = Number(s.saverUnits) / Number(pool?.saversUnits)
    const asset = e8(s.assetRedeem)
    return {
      key: `saver-${s.pool}-${s.assetAddress}`,
      pool: name,
      saver: true,
      overhang: false,
      share: Number.isFinite(share) ? share : null,
      rune: 0,
      asset,
      value: pool ? asset * Number(pool.assetPriceUSD) : null,
      added: { rune: 0, asset: e8(s.assetAdded ?? s.assetDeposit) },
      withdrawn: { rune: 0, asset: e8(s.assetWithdrawn) },
      firstAdded: Number(s.dateFirstAdded) || null,
      active: asset > 0,
    }
  })
  return [...lps, ...saved].sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
}

/**
 * @param {object[]} [nodes] THORNode /nodes
 * @returns {{ rune: number, bonded: number, whitelisted: number,
 *   operated: number, listed: number }} counts of nodes
 */
export function bondPosition(address, nodes) {
  const result = { rune: 0, bonded: 0, whitelisted: 0, operated: 0, listed: 0 }
  for (const node of nodes ?? []) {
    const provider = node.bond_providers?.providers?.find(
      (p) => p.bond_address === address
    )
    const isOperator = node.node_operator_address === address
    if (!provider && !isOperator) continue
    const bond = Number(provider?.bond ?? 0) / E8
    result.listed++
    result.rune += bond
    if (bond > 0) result.bonded++
    else if (isOperator) result.operated++
    else result.whitelisted++
  }
  return result
}

/**
 * RUNE paid to a TCY staker.
 * @param {object} [distribution] vanaheimex tcy/distribution/<address>
 * @param {number} [now] in seconds
 */
export function tcyEarnings(distribution, now = Date.now() / 1000) {
  const payouts = (distribution?.distributions ?? [])
    .map((d) => {
      const rune = Number(d.amount) / E8
      return {
        date: Number(d.date),
        height: Number(d.blockHeight),
        rune,
        value: (rune * Number(d.price)) / E8,
      }
    })
    .sort((a, b) => b.date - a.date)
  const sum = (rows) =>
    rows.reduce(
      (t, p) => ({ rune: t.rune + p.rune, value: t.value + p.value }),
      { rune: 0, value: 0 }
    )
  return {
    payouts,
    total: sum(payouts),
    last30: sum(payouts.filter((p) => p.date >= now - 30 * DAY)),
    apr: Number(distribution?.apr ?? 0),
  }
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase()
const txId = (action) =>
  action.in?.find((l) => l.txID)?.txID ?? action.out?.find((l) => l.txID)?.txID
const coinsOf = (legs) =>
  (legs ?? [])
    .flatMap((l) => l.coins ?? [])
    .map((c) => ({ asset: c.asset, amount: Number(c.amount) }))
const ourOuts = (action) => (action.out ?? []).filter((l) => !l.affiliate)
const isSwap = (action) => ['swap', 'limitSwap'].includes(action.type)

/** One coin per asset. A trade or secured asset is reported on every leg. */
function mergeCoins(coins) {
  const byAsset = new Map()
  for (const { asset, amount } of coins) {
    const held = byAsset.get(asset)
    const wrapped = /[~]|^[^.]+-/.test(asset)
    if (held === undefined) byAsset.set(asset, amount)
    else if (!wrapped) byAsset.set(asset, held + amount)
  }
  return [...byAsset].map(([asset, amount]) => ({ asset, amount }))
}

/**
 * Midgard lists the refunded part of a swap both as an out leg of the swap, in
 * the asset that was sent, and as an own action. A limit swap's out is its
 * target, so there is nothing to split.
 */
function splitSwap(action) {
  const sent = coinsOf(action.in)
  const outs = ourOuts(action)
  const isRefund = (leg) =>
    action.type === 'swap' &&
    leg.coins?.length > 0 &&
    leg.coins[0].asset === sent[0]?.asset
  return {
    sent,
    legs: outs.filter((l) => !isRefund(l)),
    refunded: coinsOf(outs.filter(isRefund)),
  }
}

const KINDS = {
  swap: ['swap', 'limitSwap', 'limitSwapMod', 'trade', 'secure'],
  liquidity: [
    'addLiquidity',
    'withdraw',
    'donate',
    'runePoolDeposit',
    'runePoolWithdraw',
  ],
  transfer: ['send', 'switch'],
  refund: ['refund'],
  failed: ['failed'],
  contract: ['contract'],
  tcy: ['tcyClaim', 'tcyStake', 'tcyUnstake'],
  bond: ['bond', 'unbond', 'rebond', 'bondYield', 'leave', 'operatorRotate'],
}

/** The type to show: Midgard reports a synth deposit or withdrawal as a swap. */
export function actionType(action) {
  if (action?.type !== 'swap') return action?.type
  const txType = action.metadata?.swap?.txType
  return { add: 'addLiquidity', withdraw: 'withdraw' }[txType] ?? 'swap'
}

/** A limit order is cancelled by changing its target to 0. */
export const isLimitCancel = (action) =>
  action?.type === 'limitSwapMod' &&
  Number(action.metadata?.limitSwapMod?.modifiedTargetAmount) === 0

/** The group a type belongs to; each one has its own colour. */
export const actionKind = (type) =>
  Object.keys(KINDS).find((k) => KINDS[k].includes(type)) ?? 'other'

/**
 * What happened: `from` and `to` are coins; `target` names what is not a coin
 * (a pool, a node). Null when the type has no such reading.
 */
function amounts(action, type, owner) {
  const from = coinsOf(action.in)
  const to = coinsOf(ourOuts(action))
  const node = action.metadata?.bond?.nodeAddress
  switch (type) {
    case 'swap': {
      const { sent, legs, refunded } = splitSwap(action)
      const back = refunded.reduce((sum, c) => sum + c.amount, 0)
      const deposited = Number(
        action.metadata?.swap?.streamingSwapMeta?.depositedCoin?.amount ?? 0
      )
      const from = sent.map((c, i) =>
        // while it streams, `in` only counts what was swapped so far
        i === 0 && deposited - back > c.amount
          ? { ...c, amount: deposited - back }
          : c
      )
      const to = mergeCoins(coinsOf(legs))
      const pending =
        action.status === 'pending' || (!to.length && !refunded.length)
      return { from, to, pending }
    }
    case 'limitSwap': {
      // the first out is the order's target; what it paid out follows it
      const [target, ...paid] = to
      return paid.length
        ? { from, to: mergeCoins(paid) }
        : { from, to: target ? [target] : [], note: 'target' }
    }
    case 'limitSwapMod': {
      const mod = action.metadata?.limitSwapMod
      if (!mod) return null
      const cancelled = isLimitCancel(action)
      const amount = cancelled ? mod.targetAmount : mod.modifiedTargetAmount
      return {
        from,
        to: [{ asset: mod.targetAsset, amount: Number(amount) }],
        note: cancelled ? 'cancelled' : 'new target',
      }
    }
    case 'reserve':
      return { from, to: [], target: { text: 'Reserve' } }
    case 'switch':
    case 'trade':
    case 'secure':
      return { from, to: mergeCoins(to) }
    case 'refund':
      return { from, to: [], note: 'returned' }
    case 'send':
      return {
        from: from.length ? from : [{ asset: 'THOR.RUNE', amount: 0 }],
        to: [],
      }
    case 'tcyStake':
      return { from, to: [] }
    case 'tcyClaim':
    case 'tcyUnstake':
    case 'bondYield':
      return { from: to, to: [] }
    case 'addLiquidity':
    case 'donate':
      return { from, to: [], target: { pool: action.pools?.[0] } }
    case 'runePoolDeposit':
      return { from, to: [], target: { text: 'RUNEPool' } }
    case 'withdraw':
    case 'runePoolWithdraw': {
      const { withdraw, runePoolWithdraw } = action.metadata ?? {}
      const points = Number((withdraw ?? runePoolWithdraw)?.basisPoints ?? 0)
      const pool = action.pools?.[0]
      return {
        source: {
          ...(pool ? { pool } : { text: 'RUNEPool' }),
          share: points / 1e4,
        },
        from: [],
        to,
      }
    }
    case 'bond':
      return node ? { from, to: [], target: { node } } : null
    case 'rebond': {
      const to = action.metadata?.rebond?.nodeAddress
      return to ? { from, to: [], target: { node: to } } : null
    }
    case 'unbond':
      return node ? { source: { node }, from: [], to } : null
    case 'contract': {
      const contract = action.metadata?.contract
      // a merge pays out shares, which are not a coin
      if (!contract || contract.contractType === 'wasm-rujira-merge/deposit') {
        return null
      }
      return {
        from: parseCoins(contract.funds),
        to: contractReceived(action, owner),
      }
    }
    default:
      return null
  }
}

/**
 * One action as the tables draw it, for the address `owner` (by default the
 * sender): what moved, and the part of a swap that was sent back.
 */
export function actionView(action, owner = action?.in?.[0]?.address) {
  const type = actionType(action)
  const what = amounts(action, type, owner)
  const refunded = type === 'swap' ? mergeCoins(splitSwap(action).refunded) : []
  return {
    type,
    what,
    refund: refunded.length
      ? {
          coins: refunded,
          partial: !!what?.to?.length,
          reason:
            action.metadata?.swap?.streamingSwapMeta?.failedSwapReasons?.[0] ??
            '',
        }
      : null,
  }
}

function recipientsOf(action) {
  // a rebond's out leg is the bond module; the memo names the new provider
  const rebondTo = action.metadata?.rebond?.newBondAddress
  if (rebondTo) return [rebondTo]
  // the refund leg returns to the sender: it would make every one "self"
  const legs = isSwap(action) ? splitSwap(action).legs : ourOuts(action)
  return legs.map((l) => l.address).filter(Boolean)
}

/**
 * Who is on the other side, as seen from `owner`. A swap that only paid
 * `owner` an affiliate fee is between two others: `other` sent it and
 * `recipient` got it.
 */
function counterparty(action, owner) {
  const ins = (action.in ?? []).map((l) => l.address).filter(Boolean)
  const outs = recipientsOf(action)
  if (ins.some((a) => same(a, owner))) {
    const other = outs.find((a) => !same(a, owner))
    return other
      ? { direction: 'OUT', other }
      : { direction: 'SELF', other: null }
  }
  const affiliateOnly =
    !outs.some((a) => same(a, owner)) &&
    (action.out ?? []).some((l) => l.affiliate && same(l.address, owner))
  return {
    direction: 'IN',
    other: ins[0] ?? null,
    recipient: affiliateOnly ? (outs[0] ?? null) : null,
  }
}

/**
 * Who sent and who received in the steps of a transaction, for a list that is
 * not about one address. Affiliates and the refunded part of a swap are left
 * out.
 * @param {{ action: object }[]} steps
 * @returns {{ from: string[], to: string[] }}
 */
export function transactionEnds(steps) {
  const from = steps.map(
    ({ action }) => action.in?.find((l) => l.address)?.address
  )
  const to = steps.flatMap(({ action }) => recipientsOf(action))
  const unique = (list) => [...new Set(list.filter(Boolean))]
  return { from: unique(from), to: unique(to) }
}

// Actions THORChain makes by itself all carry this hash
const isInternal = (hash) => !hash || /^0+$/.test(hash)

/**
 * Limit orders with their fill in place of the order. Midgard lists both, and
 * only the fill always says what was paid out.
 */
function withFills(actions) {
  const fills = new Map()
  for (const a of actions) {
    if (a.type === 'swap' && !fills.has(txId(a))) fills.set(txId(a), a)
  }
  const orders = new Set(
    actions
      .filter((a) => a.type === 'limitSwap' && fills.has(txId(a)))
      .map(txId)
  )
  return actions
    .filter((a) => !(orders.has(txId(a)) && a === fills.get(txId(a))))
    .map((a) =>
      a.type === 'limitSwap' && orders.has(txId(a))
        ? { order: a, action: fills.get(txId(a)) }
        : { action: a }
    )
}

/**
 * Rows of the transactions table, one per transaction where
 * Midgard lists several actions of it:
 * - a refund becomes part of its swap's row
 * - a limit order and its fill are one row
 * - other actions of it, like several contract calls, are `steps` of one row
 * What is on another page of the list keeps its own row.
 */
export function transactionRows(actions, owner) {
  const list = actions ?? []
  const swaps = new Set(list.filter(isSwap).map(txId).filter(Boolean))
  const partOfSwap = (a) => a.type === 'refund' && swaps.has(txId(a))
  const refunds = new Map(list.filter(partOfSwap).map((a) => [txId(a), a]))

  const rows = withFills(list.filter((a) => !partOfSwap(a))).map(
    ({ action, order }, i) => {
      const hash = txId(action)
      const { type, what, refund } = actionView(action, owner)
      const refundAction = isSwap(action) ? refunds.get(hash) : undefined
      const reason = refundAction?.metadata?.refund?.reason
      const { height, date } = order ?? action
      return {
        key: `${hash}-${height}-${i}`,
        action: order ? { ...action, type: order.type } : action,
        hash,
        height: Number(height),
        date: Number(date) / 1e6,
        type: order ? order.type : type,
        what,
        reason:
          type === 'refund' ? (action.metadata?.refund?.reason ?? '') : '',
        refund: refund
          ? { ...refund, reason: reason ?? refund.reason }
          : refundAction
            ? {
                coins: mergeCoins(coinsOf(refundAction.in)),
                // an open limit order's out is its target, not a fill
                partial: what.to.length > 0 && what.note !== 'target',
                reason: reason ?? '',
              }
            : null,
        ...counterparty(action, owner),
      }
    }
  )
  return groupSteps(rows)
}

function groupSteps(rows) {
  const byTx = new Map()
  for (const row of rows) {
    const id = isInternal(row.hash) ? row.key : row.hash
    if (byTx.has(id)) byTx.get(id).push(row)
    else byTx.set(id, [row])
  }
  // What moved coins says more than a call that only changed a setting. A
  // payment to the reserve is a side effect, and its sender is a contract.
  const rank = ({ type, what }) => {
    if (type === 'reserve') return 2
    return what?.from.length || what?.to.length ? 0 : 1
  }
  return [...byTx.values()].map((group) => {
    const steps = [...group].sort((a, b) => rank(a) - rank(b))
    return { ...steps[0], steps }
  })
}

const MAX_STEPS = 3

/** A transaction with many steps starts with the first few. */
export const visibleSteps = (steps, expanded) =>
  expanded ? steps : steps.slice(0, MAX_STEPS)

/** One step per type, for the badges of a transaction. */
export const stepTypes = (steps) =>
  steps.filter((s, i) => steps.findIndex((o) => o.type === s.type) === i)

/**
 * Hashes of incoming transfers from an address made to look like one `owner`
 * has sent to before (address poisoning).
 */
export function poisonedTxs(actions, owner) {
  const hashes = []
  if (owner === undefined) return hashes
  const short = (a) => a.slice(0, 4) + a.slice(-4)
  const sentTo = new Set()
  const sends = (actions ?? []).filter((a) => a.type === 'send').reverse()
  for (const action of sends) {
    const from = action.in[0]?.address
    const to = action.out[0]?.address
    if (!from || !to) continue
    if (from === owner) sentTo.add(to)
    if (to !== owner) continue
    for (const known of sentTo) {
      if (known !== from && short(known) === short(from)) {
        hashes.push(action.in[0].txID)
      }
    }
  }
  return hashes
}
