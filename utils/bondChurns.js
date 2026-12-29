// Bond provider / node operator earnings for the address page Bond tab.
// Source: vanaheimex `bonds/<address>/churns` (completed churns per node, about
// the last 365 days, plus the in-progress churn as `pending`) merged with THORNode `nodes` for
// the current bond, fee and operator.

const E8 = 1e8

const num = (v) => (v == null || v === '' ? 0 : Number(v) / E8)

// churn `date` is a unix timestamp in nanoseconds (string)
export function churnDateMs(date) {
  if (date == null || date === '') return null
  try {
    return Number(BigInt(date) / 1000000n)
  } catch {
    return Number(date) / 1e6
  }
}

/**
 * When churn sessions open and close. The endpoint labels a session with the
 * churn that OPENED it; it closes, and its reward is paid, at the next churn.
 *
 * That next churn is taken from the network's churn list: the endpoint leaves
 * out sessions where a node had no activity, so its next newer row can be a
 * later churn. Without the list, the rows themselves are the best guess.
 *
 * @param {object} [churns] vanaheimex bonds/<address>/churns response
 * @param {object[]} [networkChurns] all churns, { height, date (ns) }
 */
function churnTimeline(churns, networkChurns) {
  const byHeight = new Map()
  const add = (c) => {
    const height = Number(c?.height)
    const date = churnDateMs(c?.date)
    if (height > 0 && date) byHeight.set(height, { height, date })
  }
  const nodes = churns?.nodes ?? []
  nodes.forEach((n) => (n.churns ?? []).forEach(add))
  nodes.forEach((n) => add(n.pending))
  ;(networkChurns ?? []).forEach(add)
  const list = [...byHeight.values()].sort((a, b) => a.height - b.height)

  // The churn that opened the pending session: given by the endpoint, else the
  // network's latest, as long as it is newer than every completed session.
  const pendingHeight = Math.max(
    0,
    ...nodes.map((n) => Number(n.pending?.height) || 0)
  )
  const newestRow = Math.max(
    0,
    ...nodes.flatMap((n) => (n.churns ?? []).map((c) => Number(c.height)))
  )
  const latest = list[list.length - 1]
  let current = null
  if (pendingHeight) {
    current = byHeight.get(pendingHeight) ?? {
      height: pendingHeight,
      date: null,
    }
  } else if (networkChurns?.length && latest?.height > newestRow) {
    current = latest
  }

  return {
    current,
    closeOf: (height) => list.find((c) => c.height > height) ?? null,
  }
}

function amounts(c) {
  const reward = num(c?.rewardE8)
  const operatorFee = num(c?.operatorFeeE8)
  const cost = num(c?.costE8)
  // Bond the protocol gave back (a wrong slash). The API keeps it out of both
  // the deposits and the reward; it makes up for a cost, often an older churn's.
  const refund = num(c?.refundE8)
  return {
    reward,
    operatorFee,
    cost,
    refund,
    earned: reward + operatorFee,
    net: reward + operatorFee - cost + refund,
  }
}

function addAmounts(a, b) {
  return {
    reward: a.reward + b.reward,
    operatorFee: a.operatorFee + b.operatorFee,
    cost: a.cost + b.cost,
    refund: a.refund + b.refund,
    earned: a.earned + b.earned,
    net: a.net + b.net,
  }
}

// Days the endpoint looks back; only used when it has no completed churn.
export const BOND_WINDOW_DAYS = 365

/**
 * The period the data covers: the oldest churn returned until now, so it
 * follows whatever range the endpoint serves.
 * @param {object[]} churnRows combined churns, newest first
 */
function dataWindow(churnRows, now) {
  const oldest = churnRows[churnRows.length - 1]
  const known = oldest?.date != null && now > oldest.date
  const from = known ? oldest.date : now - BOND_WINDOW_DAYS * 86400000
  return {
    days: Math.max(1, Math.round((now - from) / 86400000)),
    from,
    to: now,
    churns: churnRows.length,
    fromHeight: oldest?.height ?? null,
  }
}

const zero = () => ({
  reward: 0,
  operatorFee: 0,
  cost: 0,
  refund: 0,
  earned: 0,
  net: 0,
})

// Costs less refunds, for totals. Not below 0: a refund in the window can be
// for a slash from before it.
const netCost = (a) => Math.max(0, a.cost - a.refund)

/**
 * @param {object} params
 * @param {string} params.address
 * @param {object} [params.churns] vanaheimex bonds/<address>/churns response
 * @param {object[]} [params.nodes] THORNode /nodes
 * @param {object[]} [params.networkChurns] all network churns
 */
/**
 * Bond yield settings of one THORNode bond provider (set by a BONDYIELD memo).
 * `bps` is the share of each reward paid out at a churn; the rest is rebonded.
 * `payout_target` is a THORChain address or a THORName; without one the
 * payout goes to the provider. Operator fees are paid out whatever the rate.
 */
export function providerYield(provider) {
  const rate = Math.min(1, Math.max(0, Number(provider?.bps ?? 0) / 10000))
  const raw = rate > 0 ? String(provider?.payout_target ?? '').trim() : ''
  const target = raw || null
  return {
    rate,
    target,
    // THORNames have no thor1 prefix
    targetIsName: !!target && !/^(thor|sthor|tthor)1[0-9a-z]+$/.test(target),
    // paid somewhere other than the provider's own address
    toOther: !!target && target !== provider?.bond_address,
  }
}

export function buildBondSummary({
  address,
  churns,
  nodes,
  networkChurns,
  now = Date.now(),
}) {
  const churnNodes = churns?.nodes ?? []
  const timeline = churnTimeline(churns, networkChurns)
  const byNode = new Map(churnNodes.map((n) => [n.address, n]))

  // Nodes this address is a bond provider (incl. whitelisted, 0 bond) or operator of.
  const rows = []
  const seen = new Set()
  let operatorCount = 0
  let providerCount = 0

  for (const node of nodes ?? []) {
    const provider = node?.bond_providers?.providers?.find(
      (p) => p.bond_address === address
    )
    const isOperator = node?.node_operator_address === address
    if (!provider && !isOperator) continue
    // whitelisted without a bond (never bonded, or took it all out) is no role
    if (num(provider?.bond) > 0) providerCount++
    if (isOperator) operatorCount++
    seen.add(node.node_address)
    const py = providerYield(provider)
    rows.push(
      makeRow({
        nodeAddress: node.node_address,
        bond: provider ? num(provider.bond) : 0,
        totalBond: num(node.total_bond),
        fee: Number(node?.bond_providers?.node_operator_fee ?? 0) / 10000,
        operator: node.node_operator_address,
        isOperator,
        isProvider: !!provider,
        // share of each reward paid to the wallet at a churn (bond yield)
        yieldRate: py.rate,
        payoutTarget: py.toOther ? py.target : null,
        churnNode: byNode.get(node.node_address),
        timeline,
        address,
      })
    )
  }

  // Nodes with earnings history that no longer list this address (left/unbonded).
  for (const cn of churnNodes) {
    if (seen.has(cn.address)) continue
    rows.push(
      makeRow({
        nodeAddress: cn.address,
        bond: 0,
        totalBond: 0,
        fee: null,
        operator: null,
        isOperator: false,
        isProvider: false,
        churnNode: cn,
        timeline,
        address,
      })
    )
  }

  rows.sort((a, b) => b.bond - a.bond || b.earned - a.earned)
  // Without the THORNode list no bond is known: don't write every node off.
  if (!nodes?.length) rows.forEach((r) => (r.current = true))

  // Combine churns of all nodes by churn height.
  const byHeight = new Map()
  let pending = zero()
  let hasPending = false
  for (const cn of churnNodes) {
    for (const c of cn.churns ?? []) {
      const h = Number(c.height)
      const prev = byHeight.get(h) ?? {
        height: h,
        date: churnDateMs(c.date),
        ...zero(),
      }
      byHeight.set(h, { ...prev, ...addAmounts(prev, amounts(c)) })
    }
    if (cn.pending) {
      hasPending = true
      pending = addAmounts(pending, amounts(cn.pending))
    }
  }
  const churnRows = [...byHeight.values()].sort((a, b) => b.height - a.height)
  const earned = churnRows.reduce((acc, c) => addAmounts(acc, c), zero())
  // the churn that closed the last session and opened the pending one; null
  // when unknown (the newest row is the churn before it)
  const lastChurn = timeline.current

  const bonded = rows.reduce((s, r) => s + r.bond, 0)

  return {
    bonded,
    bondedNodes: rows.filter((r) => r.bond > 0).length,
    earned,
    pending: hasPending ? { ...pending, since: lastChurn?.date ?? null } : null,
    roles: { operator: operatorCount, provider: providerCount },
    lastChurn,
    nodes: rows,
    churns: churnRows,
    window: dataWindow(churnRows, now),
  }
}

function makeRow({
  nodeAddress,
  bond,
  totalBond,
  fee,
  operator,
  isOperator,
  isProvider,
  yieldRate = 0,
  payoutTarget = null,
  churnNode,
  timeline,
  address,
}) {
  const history = churnNode?.churns ?? []
  const earned = history.reduce((s, c) => s + amounts(c).earned, 0)
  const last = history.reduce(
    (best, c) => (!best || Number(c.height) > Number(best.height) ? c : best),
    null
  )
  return {
    node: nodeAddress,
    bond,
    share: totalBond > 0 ? bond / totalBond : 0,
    totalBond,
    fee,
    operator,
    operatorIsYou: !!operator && operator === address,
    isOperator,
    isProvider,
    yieldRate,
    payoutTarget,
    // Still taking part: has a bond here, or operates a node others bond to.
    // Other nodes are not listed, but their past earnings stay in the totals.
    current: bond > 0 || (isOperator && totalBond > 0),
    hasHistory: history.length > 0,
    earned,
    pendingNet: churnNode?.pending ? amounts(churnNode.pending).net : null,
    pendingEarned: churnNode?.pending ? amounts(churnNode.pending).earned : 0,
    // the churn that last paid this node out
    lastChurn: last ? timeline.closeOf(Number(last.height)) : null,
  }
}

// ---------------------------------------------------------------------------
// Bond portfolio page (/bond/<address>)
// ---------------------------------------------------------------------------

// A churn whose cost eats at least this share of its earnings is flagged.
export const HIGH_COST_SHARE = 0.5

const flows = (c) => {
  const payout = num(c?.payoutE8)
  return {
    bond: num(c?.bondE8),
    nodeBond: num(c?.nodeBondE8),
    paid: num(c?.paidE8),
    returned: num(c?.returnedE8),
    // Bond yield: the part of the reward sent to the wallet instead of the bond
    payout,
    payoutRate: Number(c?.payoutBps ?? 0) / 10000,
    // THORChain always sends the operator fee to the operator's wallet
    toWallet: payout + num(c?.operatorFeeE8),
    // Not below 0: payouts are exact, the reward is the API's estimate
    compounded: Math.max(0, num(c?.rewardE8) - payout),
  }
}

const FLOW_KEYS = [
  'bond',
  'paid',
  'returned',
  'payout',
  'toWallet',
  'compounded',
]
const addFlows = (a, b) =>
  Object.fromEntries(FLOW_KEYS.map((k) => [k, a[k] + b[k]]))
const zeroFlows = () => Object.fromEntries(FLOW_KEYS.map((k) => [k, 0]))

/** Where completed churns' earnings went, plus what the next churn pays out. */
function walletTotals(history, pending) {
  const sum = (k) => history.reduce((s, c) => s + c[k], 0)
  return {
    payout: sum('payout'),
    operatorFee: sum('operatorFee'),
    total: sum('toWallet'),
    compounded: sum('compounded'),
    next: pending?.nextWallet ?? null,
  }
}

// Rewards (almost) entirely paid out; nodes can have different rates
const FULL_PAYOUT = 0.995

const share = (part, whole) => (whole > 0 ? part / whole : 0)

// Rewards below this (RUNE) show as 0.00: nothing worth calling compounded
const DUST = 0.005

// Only an operator fee was earned. It always goes to the operator's wallet, so
// nothing was added to the bond.
const isFeeOnly = (c) => c.reward < DUST && c.operatorFee >= DUST

/**
 * Status of one combined churn row.
 * - bond moved: bond was returned (unbond / leave / move between nodes)
 * - high cost: cost took >= HIGH_COST_SHARE of the churn's earnings
 * - paid-out: rewards went to the wallet (bond yield), all or in part
 * - refunded: the protocol gave bond back (a wrong slash)
 * - operator-fee: no reward, only an operator fee (paid to the wallet)
 * - no-reward: nothing earned, so the nodes were most likely on standby
 * - compounded: rewards were added to bond (optionally with a top-up)
 * `refund` is set on any completed churn that had one, whatever its kind.
 */
export function churnStatus(c) {
  if (c.pending) {
    return { kind: 'pending', costShare: share(c.cost, c.earned) }
  }
  const refund = c.refund >= DUST ? { refund: c.refund } : {}
  if (c.returned > 0) {
    return { kind: 'moved', paid: c.paid, returned: c.returned, ...refund }
  }
  if (c.earned > 0 && c.cost / c.earned >= HIGH_COST_SHARE) {
    return { kind: 'high-cost', costShare: share(c.cost, c.earned), ...refund }
  }
  if (c.payout > 0) {
    const all = c.payout + c.compounded
    return {
      kind: 'paid-out',
      full: c.payout / all >= FULL_PAYOUT,
      payout: c.payout,
      compounded: c.compounded,
      ...refund,
    }
  }
  if (refund.refund) return { kind: 'refunded', toppedUp: c.paid, ...refund }
  if (!(c.earned > 0)) return { kind: 'no-reward', toppedUp: c.paid }
  if (isFeeOnly(c)) return { kind: 'operator-fee', operatorFee: c.operatorFee }
  return { kind: 'compounded', toppedUp: c.paid }
}

/**
 * Status of one node's churn row (Bond by node, expanded).
 * - pending: the in-progress churn
 * - unbonded: bond was returned
 * - high-cost: cost took >= HIGH_COST_SHARE of the churn's earnings
 * - paid-out / part-paid-out: the reward went to the wallet (bond yield)
 * - refunded: the protocol gave bond back (a wrong slash)
 * - operator-fee: no reward, only an operator fee (paid to the wallet)
 * - compounded: earned a reward
 * - bonded: no reward, but bond was added
 * - no-reward: nothing earned and nothing added; an active node always earns,
 *   so it was most likely on standby (out of the churn)
 */
export function nodeChurnStatus(c) {
  if (c.pending) return 'pending'
  if (c.returned > 0) return 'unbonded'
  if (c.earned > 0) {
    if (c.cost / c.earned >= HIGH_COST_SHARE) return 'high-cost'
    if (c.payout > 0) {
      return c.payoutRate >= FULL_PAYOUT ? 'paid-out' : 'part-paid-out'
    }
  }
  if (c.refund >= DUST) return 'refunded'
  if (c.earned > 0) {
    return isFeeOnly(c) ? 'operator-fee' : 'compounded'
  }
  return c.paid > 0 ? 'bonded' : 'no-reward'
}

function roleOf(row) {
  if (!row.hasHistory || !row.earned) {
    if (row.isOperator || row.isProvider) {
      return row.hasHistory || row.bond > 0 ? 'No rewards yet' : 'Whitelisted'
    }
  }
  if (row.isOperator && row.bond > 0) return 'Operator + provider'
  if (row.isOperator) return 'Operator'
  if (row.isProvider) return 'Provider'
  return 'Left node'
}

/**
 * Everything the bond portfolio page needs.
 * @param {object} params
 * @param {string} params.address
 * @param {object} [params.churns] vanaheimex bonds/<address>/churns response
 * @param {object[]} [params.nodes] THORNode /nodes
 * @param {object[]} [params.networkChurns] all network churns
 * @param {number} [params.now] ms timestamp, for the window range
 */
export function buildBondPortfolio({
  address,
  churns,
  nodes,
  networkChurns,
  now = Date.now(),
}) {
  const summary = buildBondSummary({
    address,
    churns,
    nodes,
    networkChurns,
    now,
  })
  const timeline = churnTimeline(churns, networkChurns)
  const churnNodes = new Map((churns?.nodes ?? []).map((n) => [n.address, n]))

  // Per-node detail, for nodes that have earnings history or a bond.
  const nodeRows = summary.nodes
    .filter((r) => r.hasHistory || r.bond > 0)
    .map((r) => {
      const cn = churnNodes.get(r.node)
      const history = (cn?.churns ?? [])
        .map((c) => ({
          height: Number(c.height),
          date: churnDateMs(c.date),
          endDate: timeline.closeOf(Number(c.height))?.date ?? null,
          ...amounts(c),
          ...flows(c),
        }))
        .sort((a, b) => b.height - a.height)
        .map((c) => ({ ...c, status: nodeChurnStatus(c) }))
      const totals = history.reduce((acc, c) => addAmounts(acc, c), zero())
      const pending = cn?.pending
        ? {
            pending: true,
            ...amounts(cn.pending),
            ...flows(cn.pending),
            since: summary.lastChurn?.date ?? null,
            // what the next churn sends to the wallet at today's yield rate
            nextWallet:
              num(cn.pending.rewardE8) * r.yieldRate +
              num(cn.pending.operatorFeeE8),
            status: 'pending',
          }
        : null
      // node totals count the pending churn as earned
      const withPending = pending ? addAmounts(totals, pending) : totals
      const row = {
        ...r,
        churns: history,
        pending,
        completed: {
          earned: totals.earned,
          cost: netCost(totals),
          net: totals.net,
        },
        earned: withPending.earned,
        cost: netCost(withPending),
        net: withPending.net,
      }
      return { ...row, role: roleOf(row) }
    })
  const bondTotal = nodeRows.reduce((s, r) => s + r.bond, 0)
  nodeRows.forEach((r) => {
    r.portfolioShare = share(r.bond, bondTotal)
  })

  // Combined churn rows (all nodes) with bond totals and flows.
  const byHeight = new Map()
  for (const r of nodeRows) {
    for (const c of r.churns) {
      const prev = byHeight.get(c.height) ?? {
        height: c.height,
        date: c.date,
        nodes: 0,
        ...zero(),
        ...zeroFlows(),
      }
      byHeight.set(c.height, {
        ...prev,
        ...addAmounts(prev, c),
        nodes: prev.nodes + 1,
        ...addFlows(prev, c),
      })
    }
  }
  // endDate = the churn that closed the session and paid it out; null when it
  // isn't known (newest session, no network churn list)
  const sortedChurns = [...byHeight.values()].sort(
    (a, b) => b.height - a.height
  )
  const history = sortedChurns.map((c) => {
    const close = timeline.closeOf(c.height)
    return {
      ...c,
      status: churnStatus(c),
      endHeight: close?.height ?? null,
      endDate: close?.date ?? null,
      duration: close && c.date != null ? close.date - c.date : null,
    }
  })

  let pending = null
  const pendingNodes = nodeRows.filter((r) => r.pending)
  if (pendingNodes.length) {
    const p = pendingNodes.reduce(
      (acc, r) => ({
        ...addAmounts(acc, r.pending),
        ...addFlows(acc, r.pending),
        nextWallet: acc.nextWallet + r.pending.nextWallet,
      }),
      { ...zero(), ...zeroFlows(), nextWallet: 0 }
    )
    // Node carrying most of the pending cost, and how it did last churn.
    const top = pendingNodes.reduce((best, r) =>
      r.pending.cost > best.pending.cost ? r : best
    )
    const topLast = top.churns[0]
    pending = {
      ...p,
      pending: true,
      sinceHeight: summary.lastChurn?.height ?? null,
      since: summary.lastChurn?.date ?? null,
      costShare: share(p.cost, p.earned),
      topCost:
        top.pending.cost > 0
          ? {
              node: top.node,
              cost: top.pending.cost,
              lastChurnCostShare: topLast
                ? share(topLast.cost, topLast.earned)
                : null,
            }
          : null,
    }
    pending.status = churnStatus(pending)
  }

  const completed = summary.earned
  // headline totals count the pending churn as earned
  const earned = pending ? addAmounts(completed, pending) : completed
  // Averages run over the time spent bonding, not the time since. Null when
  // there is no completed churn: the pending period's start is unknown.
  const bondedTime = history.length ? timeBonded(nodeRows, now) : null
  const spanDays = bondedTime?.days ?? null
  const operatorFees = [
    ...new Set(
      summary.nodes
        .filter((r) => r.isOperator && r.fee != null)
        .map((r) => r.fee)
    ),
  ].sort((a, b) => a - b)

  return {
    address,
    roles: summary.roles,
    bonded: summary.bonded,
    bondedNodes: summary.bondedNodes,
    operatorFees,
    earned: { ...earned, includesPending: !!pending },
    completed,
    costs: {
      // after refunds
      paid: netCost(earned),
      refund: earned.refund,
      shareOfEarnings: share(netCost(earned), earned.earned),
      // completed churns only: the "usual" cost share
      completedShare: share(netCost(completed), completed.earned),
    },
    monthly: {
      net: spanDays ? (earned.net * 30) / spanDays : null,
      spanDays,
    },
    bondedTime,
    bondFlow: history.reduce(
      (acc, c) => ({
        in: acc.in + c.paid,
        out: acc.out + c.returned,
        net: acc.net + c.paid - c.returned,
      }),
      { in: 0, out: 0, net: 0 }
    ),
    wallet: walletTotals(history, pending),
    // pays rewards to the wallet now, or did within the window
    hasYield:
      summary.nodes.some((r) => r.current && r.yieldRate > 0) ||
      history.some((c) => c.payout > 0),
    window: dataWindow(history, now),
    lastChurn: summary.lastChurn,
    pending,
    nodes: nodeRows,
    history,
  }
}

/**
 * Bars for the earnings chart, oldest first, pending last.
 * @param {object} portfolio buildBondPortfolio result
 * @param {string|null} node restrict to one node, or null for all
 */
export function earningsSeries(portfolio, node = null) {
  const src = node
    ? portfolio.nodes.filter((r) => r.node === node)
    : portfolio.nodes
  const byHeight = new Map()
  for (const r of src) {
    for (const c of r.churns) {
      const prev = byHeight.get(c.height) ?? {
        height: c.height,
        date: c.date,
        ...zero(),
      }
      byHeight.set(c.height, { ...prev, ...addAmounts(prev, c) })
    }
  }
  const ends = new Map(portfolio.history.map((c) => [c.height, c.endDate]))
  const bars = [...byHeight.values()]
    .sort((a, b) => a.height - b.height)
    .map((b) => ({ ...b, endDate: ends.get(b.height) ?? null }))
  const pend = src.filter((r) => r.pending)
  if (pend.length) {
    bars.push({
      pending: true,
      height: null,
      date: null,
      ...pend.reduce((acc, r) => addAmounts(acc, r.pending), zero()),
    })
  }
  // running net (earned - cost) for the cumulative line, oldest first
  let running = 0
  return bars.map((b) => {
    running += b.net
    return { ...b, cumulative: running }
  })
}

/**
 * Which bars get a value label when there isn't room for all of them: the
 * largest first, skipping any closer than `gap` bars to one already labelled,
 * and those too small (under 10% of the largest) to be worth the clutter.
 * @param {number[]} values one per bar
 * @param {number} gap bars between two labels; 1 = every bar fits
 * @returns {Set<number>} indexes to label
 */
export function labelledBars(values, gap) {
  const all = values.map((v, i) => ({ v, i }))
  if (gap <= 1) return new Set(all.map((b) => b.i))
  const min = Math.max(0, ...values) * 0.1
  const picked = []
  for (const { v, i } of all.sort((a, b) => b.v - a.v)) {
    if (v <= 0 || v < min) break
    if (picked.every((p) => Math.abs(p - i) >= gap)) picked.push(i)
  }
  return new Set(picked)
}

/**
 * RUNE USD price on the day of `ms`, from Midgard history/rune intervals
 * ({ startTime, endTime, runePriceUSD }, times in seconds). Falls back to the
 * nearest day when `ms` is outside the range; null with no data.
 */
export function runePriceAt(intervals, ms) {
  if (!intervals?.length || ms == null) return null
  const sec = ms / 1000
  let best = null
  let bestGap = Infinity
  for (const iv of intervals) {
    const start = Number(iv.startTime)
    const end = Number(iv.endTime)
    const price = Number(iv.runePriceUSD)
    if (!(price > 0)) continue
    if (sec >= start && sec < end) return price
    const gap = sec < start ? start - sec : sec - end
    if (gap < bestGap) {
      bestGap = gap
      best = price
    }
  }
  return best
}

/**
 * Bond that worked during a churn period. `bond` is taken after the payout:
 * the reward is in it, less what went to the wallet. A pending churn's bond is
 * live, without its reward.
 */
function workingBond(c) {
  return c.pending ? c.bond : Math.max(0, c.bond - c.reward + (c.payout ?? 0))
}

// Own capital (RUNE) that counts as a bond. Below it a node's return can't be
// read from the address's own reward: too few base units left after rounding.
const MIN_CAPITAL = 0.01

/**
 * Time the address had a bond in, or earned from, at least one node.
 *
 * Churns with neither are left out, at the end (everything unbonded) or in
 * between (left and came back). Standby with a bond counts: it was locked up.
 * The endpoint only has the bond at the end of a churn, so the one in which
 * everything was unbonded is left out whole, unless it earned something.
 *
 * @param {object[]} nodeRows buildBondPortfolio node rows
 * @param {number} now ms timestamp
 * @returns {{ since: number, until: number|null, days: number,
 *   ranges: number[][] }|null}
 *   `until` is null while it is still going on; `ranges` don't overlap
 */
function timeBonded(nodeRows, now) {
  const ranges = []
  for (const row of nodeRows) {
    const periods = [...row.churns].sort((a, b) => a.date - b.date)
    if (row.pending) periods.push({ ...row.pending, date: row.pending.since })
    periods.forEach((c, i) => {
      if (c.date == null) return
      if (!(workingBond(c) >= MIN_CAPITAL || c.earned > 0)) return
      // sessions without activity are not listed, but a bond left in the node
      // was still there until the next listed one
      const next = periods[i + 1]?.date ?? now
      const end = c.bond >= MIN_CAPITAL ? next : (c.endDate ?? next)
      if (end > c.date) ranges.push([c.date, end])
    })
  }
  if (!ranges.length) return null
  // nodes overlap: count each moment once
  ranges.sort((a, b) => a[0] - b[0])
  const merged = []
  for (const [from, to] of ranges) {
    const last = merged[merged.length - 1]
    if (last && from <= last[1]) last[1] = Math.max(last[1], to)
    else merged.push([from, to])
  }
  const until = merged[merged.length - 1][1]
  return {
    since: merged[0][0],
    until: until >= now ? null : until,
    days: merged.reduce((s, [from, to]) => s + to - from, 0) / DAY,
    ranges: merged,
  }
}

const DAY = 86400000
const overlap = (a0, a1, b0, b1) =>
  Math.max(0, Math.min(a1, b1) - Math.max(a0, b0))

/**
 * Earnings per calendar month (UTC), newest first, from the churn history.
 *
 * A churn rarely fits one month, so its amounts are spread evenly over the time
 * it ran and each month gets the share for its days. The pending churn runs
 * until now. The months add up to the portfolio's totals.
 *
 * The running month also gets `projected`, its net at the month's end: the net
 * so far, plus the days left at what the bonded days of the month earned a day.
 * Costs and refunds are one-offs, so they are not projected. Null when there is
 * no bond any more, and for months that are over.
 *
 * `churns` lists those the address was bonded in, newest first. Their `bonded`
 * time can be less than `bondedDays`: the endpoint leaves out churns without
 * activity, though the bond was still there.
 *
 * status:
 * - projected: the running month, still bonding
 * - current: the running month, bond already gone
 * - empty: no bond and no earnings
 * - partial: the data starts within this month
 * - complete
 *
 * @param {object} portfolio buildBondPortfolio result, in RUNE or USD
 */
export function monthlyEarnings(portfolio) {
  const now = portfolio.window.to
  // newest first, so the row before is the next churn
  const periods = portfolio.history.map((c, i, all) => ({
    c,
    from: c.date,
    to: c.endDate ?? all[i - 1]?.date ?? portfolio.pending?.since ?? now,
  }))
  if (!periods.length) return []
  if (portfolio.pending) {
    const { pending } = portfolio
    periods.unshift({ c: pending, from: pending.since ?? now, to: now })
  }
  const first = Math.min(...periods.map((p) => p.from))
  const ranges = portfolio.bondedTime?.ranges ?? []
  const bondedMs = (from, to) =>
    ranges.reduce((s, [a, b]) => s + overlap(a, b, from, to), 0)
  const bonding = !!portfolio.bondedTime && portfolio.bondedTime.until == null

  const months = []
  const d = new Date(first)
  let start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)
  while (start <= now) {
    const m = new Date(start)
    const end = Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1)
    let sum = zero()
    const churns = []
    for (const { c, from, to } of periods) {
      // a churn without a duration goes to the month it is in
      const part =
        to > from
          ? overlap(from, to, start, end) / (to - from)
          : Number(from >= start && from < end)
      if (!part) continue
      const bonded = bondedMs(Math.max(from, start), Math.min(to, end))
      if (bonded) {
        churns.push({
          height: c.pending ? null : c.height,
          pending: !!c.pending,
          from,
          to,
          // whole churn, and its bonded time within this month
          duration: to - from,
          bonded,
        })
      }
      sum = addAmounts(sum, {
        reward: c.reward * part,
        operatorFee: c.operatorFee * part,
        cost: c.cost * part,
        refund: c.refund * part,
        earned: c.earned * part,
        net: c.net * part,
      })
    }
    const bondedDays = bondedMs(start, end) / DAY
    const running = now < end
    const projected =
      running && bonding && bondedDays > 0
        ? sum.net + (sum.earned / bondedDays) * ((end - now) / DAY)
        : null
    let status = 'complete'
    if (projected != null) status = 'projected'
    else if (!bondedDays && sum.earned < DUST && sum.cost < DUST) {
      status = 'empty'
    } else if (running) status = 'current'
    else if (first > start) status = 'partial'
    months.push({
      start,
      end,
      // where the data starts, for a partial month
      from: Math.max(first, start),
      days: (end - start) / DAY,
      bondedDays,
      churns,
      ...sum,
      projected,
      status,
    })
    start = end
  }
  return months.reverse()
}

/**
 * Simple (not compounded) APR over the window, on a time-weighted average bond.
 *
 * Capital in each churn period = that row's combined bond minus the reward
 * added to it: the endpoint's bondE8 is the bond after the payout, and the
 * period's reward was not working capital during the period.
 * The pending churn uses its live bond. Each level counts for the time until
 * the next row (the last one until `now`), so bond added or removed mid-window
 * only weighs for the days it was actually bonded. Time without any bond is
 * left out of the average bond and the period (see timeBonded).
 *
 * Earnings include the pending churn, like the page's other totals.
 * Returns null when there is no completed churn (no start time) or no capital.
 */
export function bondApr(portfolio, now = Date.now()) {
  const rows = [...(portfolio?.history ?? [])].sort((a, b) => a.date - b.date)
  if (!rows.length || rows[0].date == null || !(now > rows[0].date)) return null
  const points = rows.map((c) => ({
    t: c.date,
    capital: workingBond(c),
  }))
  // pending capital applies from the churn that opened it to now; when that
  // is unknown, from the last churn row
  if (portfolio.pending?.since) {
    points.push({
      t: portfolio.pending.since,
      capital: portfolio.pending.bond,
    })
  } else if (portfolio.pending) {
    points[points.length - 1] = {
      ...points[points.length - 1],
      capital: portfolio.pending.bond,
    }
  }
  let weighted = 0
  for (let i = 0; i < points.length; i++) {
    const end = i + 1 < points.length ? points[i + 1].t : now
    weighted += points[i].capital * Math.max(0, end - points[i].t)
  }
  const bonded = portfolio.bondedTime
  const spanMs = bonded ? bonded.days * 86400000 : now - points[0].t
  const avgBond = weighted / spanMs
  if (!(avgBond > 0)) return null
  const years = spanMs / (365 * 86400000)
  const e = portfolio.earned
  const rate = (v) => v / avgBond / years
  return {
    net: rate(e.net),
    gross: rate(e.earned),
    rewardsOnly: rate(e.reward),
    avgBond,
    since: bonded?.since ?? points[0].t,
    until: bonded?.until ?? null,
    spanDays: spanMs / 86400000,
  }
}

/**
 * Node APR: node award / node bond, simple (not compounded), over the node's
 * history in the window. Same meaning as the APR on the nodes pages: the whole
 * award, no operator fee or slash taken off.
 *
 * The endpoint has no node award, so the award per RUNE bonded is rebuilt per
 * churn period from what the address got: its reward per RUNE of own capital
 * (the same for every bonder) plus the operator fee spread over the node bond.
 * No fee rate is needed: THORNode only has today's, and operators change it.
 * The node bond is the one of that churn (today's if the API has none).
 *
 * Estimated with today's fee rate (`estimated`):
 * - an operator with (almost) nothing bonded: award = operator fee / fee rate
 * - a node the address only provides bond to: the fee goes to someone else, so
 *   it is added back as reward / (1 - fee rate)
 *
 * Leading periods without rewards (node not active yet) are skipped; standby
 * later on counts, it is time the bond did not earn. Time a provider had no
 * bond in the node is left out: what the node earned then can't be seen.
 *
 * @param {object} row buildBondPortfolio node row
 * @param {number} now ms timestamp
 */
export function nodeApr(row, now = Date.now()) {
  const { fee, totalBond } = row ?? {}
  if (!(totalBond > 0) || fee == null) return null
  // at a 100% fee a provider gets nothing, so the award can't be worked out
  if (!row.isOperator && fee >= 1) return null
  const periods = [...(row.churns ?? [])].sort((a, b) => a.date - b.date)
  const first = periods.findIndex((c) => c.earned > 0)
  const since = periods[first]?.date
  if (since == null || !(now > since)) return null
  const used = periods.slice(first)
  if (row.pending) used.push({ ...row.pending, date: row.pending.since })

  let perRune = 0
  let ms = 0
  let estimated = false
  used.forEach((c, i) => {
    const capital = workingBond(c)
    const nodeBond = c.nodeBond || totalBond
    const bonded = capital >= MIN_CAPITAL
    if (bonded && row.isOperator) {
      perRune += c.reward / capital + c.operatorFee / nodeBond
    } else if (bonded) {
      perRune += c.reward / (1 - fee) / capital
      if (c.reward > 0 && fee > 0) estimated = true
    } else if (row.isOperator && fee > 0) {
      perRune += c.operatorFee / fee / nodeBond
      if (c.operatorFee > 0) estimated = true
    } else {
      return // nothing to tell what the node earned
    }
    // Until the next listed period: sessions without activity are not listed,
    // but a bond left in the node was still there. (A pending churn whose start
    // is unknown is covered by the period before it.)
    if (c.date == null) return
    const next = used[i + 1]?.date ?? now
    const stays = row.isOperator || c.bond >= MIN_CAPITAL
    ms += (stays ? next : (c.endDate ?? next)) - c.date
  })
  const spanDays = ms / 86400000
  if (!(spanDays > 0)) return null
  return { apr: (perRune * 365) / spanDays, since, spanDays, estimated }
}

/**
 * Node APR across the nodes an address operates, weighted by each node's
 * current total bond (bigger nodes count for more). Per-node figures included.
 * @param {object} portfolio buildBondPortfolio result
 * @param {number} now ms timestamp
 */
export function operatorNodeApr(portfolio, now = Date.now()) {
  const nodes = (portfolio?.nodes ?? [])
    .filter((r) => r.isOperator)
    .map((r) => {
      const a = nodeApr(r, now)
      return a && { node: r.node, totalBond: r.totalBond, ...a }
    })
    .filter(Boolean)
    .sort((a, b) => b.totalBond - a.totalBond)
  if (!nodes.length) return null
  const weight = nodes.reduce((s, n) => s + n.totalBond, 0)
  return {
    apr: nodes.reduce((s, n) => s + n.apr * n.totalBond, 0) / weight,
    nodes,
    // the longest node period: from the first earning churn until now
    since: Math.min(...nodes.map((n) => n.since)),
    spanDays: Math.max(...nodes.map((n) => n.spanDays)),
    estimated: nodes.some((n) => n.estimated),
  }
}

const AMOUNT_KEYS = [
  'reward',
  'operatorFee',
  'cost',
  'refund',
  'earned',
  'net',
  'bond',
  'paid',
  'returned',
  'toppedUp',
  'nodeBond',
  'payout',
  'toWallet',
  'compounded',
  'nextWallet',
]

function scaleAmounts(o, price) {
  const out = { ...o }
  for (const k of AMOUNT_KEYS) {
    if (typeof out[k] === 'number') out[k] *= price
  }
  return out
}

/** RUNE price a churn is valued at: its payout day's, or today's if pending. */
function churnPrice(c, price, intervals) {
  return c.pending
    ? price
    : (runePriceAt(intervals, c.endDate ?? c.date) ?? price)
}

/**
 * Average RUNE price behind the net earnings: each churn's price weighted by
 * its net, so net in RUNE x this = net in USD (monthly earning included).
 *
 * Churns with a negative net can push that ratio outside the prices it is made
 * of, where it is no average any more: null then, and without any net.
 *
 * @param {object} portfolio buildBondPortfolio result, in RUNE
 * @param {number} price today's RUNE price
 * @param {object[]} intervals Midgard history/rune intervals
 */
export function avgEarningPrice(portfolio, price, intervals) {
  const rows = [...portfolio.history, portfolio.pending]
    .filter((c) => c?.net)
    .map((c) => ({ net: c.net, price: churnPrice(c, price, intervals) }))
  const net = rows.reduce((s, r) => s + r.net, 0)
  if (!net) return null
  const avg = rows.reduce((s, r) => s + r.net * r.price, 0) / net
  const prices = rows.map((r) => r.price)
  const slack = 1e-9 // float rounding when all prices are the same
  return avg >= Math.min(...prices) - slack &&
    avg <= Math.max(...prices) + slack
    ? avg
    : null
}

/**
 * The same portfolio with every RUNE amount in USD.
 *
 * A past churn is valued on the day it was paid out (the churn that closed
 * it); the current bond and the pending churn at today's price. Totals are the
 * sum of their churns, so they match the tables. Percentages are left as they
 * are in RUNE: they describe the bond, not the RUNE price. For the same reason
 * APRs must be computed from the RUNE portfolio, not from this one.
 *
 * @param {object} portfolio buildBondPortfolio result
 * @param {number} price today's RUNE price
 * @param {object[]} intervals Midgard history/rune intervals, see runePriceAt
 */
export function portfolioInUsd(portfolio, price, intervals) {
  const inUsd = (c) => {
    if (!c) return c
    const p = churnPrice(c, price, intervals)
    const out = scaleAmounts(c, p)
    // combined rows carry amounts in their status too
    if (c.status && typeof c.status === 'object') {
      out.status = scaleAmounts(c.status, p)
    }
    return out
  }
  const sum = (rows) => rows.reduce((acc, c) => addAmounts(acc, c), zero())

  const nodes = portfolio.nodes.map((n) => {
    const churns = n.churns.map(inUsd)
    const pending = inUsd(n.pending)
    const done = sum(churns)
    const all = pending ? addAmounts(done, pending) : done
    return {
      ...n,
      bond: n.bond * price,
      totalBond: n.totalBond * price,
      churns,
      pending,
      completed: { earned: done.earned, cost: netCost(done), net: done.net },
      earned: all.earned,
      cost: netCost(all),
      net: all.net,
    }
  })
  const history = portfolio.history.map(inUsd)
  const pending = inUsd(portfolio.pending)
  if (pending?.topCost) {
    pending.topCost = scaleAmounts(pending.topCost, price)
  }
  const completed = sum(history)
  const earned = pending ? addAmounts(completed, pending) : completed
  const flow = (k) => history.reduce((s, c) => s + c[k], 0)
  const { spanDays } = portfolio.monthly
  return {
    ...portfolio,
    bonded: portfolio.bonded * price,
    earned: { ...portfolio.earned, ...earned },
    completed,
    costs: {
      ...portfolio.costs,
      paid: netCost(earned),
      refund: earned.refund,
    },
    monthly: {
      net: spanDays ? (earned.net * 30) / spanDays : null,
      spanDays,
    },
    bondFlow: {
      in: flow('paid'),
      out: flow('returned'),
      net: flow('paid') - flow('returned'),
    },
    wallet: walletTotals(history, pending),
    pending,
    nodes,
    history,
  }
}
