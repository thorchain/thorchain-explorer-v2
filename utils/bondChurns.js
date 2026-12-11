// Bond provider / node operator earnings for the address page Bond tab.
// Source: vanaheimex `bonds/<address>/churns` (last 90 days of churns per node,
// plus the in-progress churn as `pending`) merged with THORNode `nodes` for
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

function amounts(c) {
  const reward = num(c?.rewardE8)
  const operatorFee = num(c?.operatorFeeE8)
  const cost = num(c?.costE8)
  return {
    reward,
    operatorFee,
    cost,
    earned: reward + operatorFee,
    net: reward + operatorFee - cost,
  }
}

function addAmounts(a, b) {
  return {
    reward: a.reward + b.reward,
    operatorFee: a.operatorFee + b.operatorFee,
    cost: a.cost + b.cost,
    earned: a.earned + b.earned,
    net: a.net + b.net,
  }
}

const zero = () => ({ reward: 0, operatorFee: 0, cost: 0, earned: 0, net: 0 })

/**
 * @param {object} params
 * @param {string} params.address
 * @param {object} [params.churns] vanaheimex bonds/<address>/churns response
 * @param {object[]} [params.nodes] THORNode /nodes
 */
export function buildBondSummary({ address, churns, nodes }) {
  const churnNodes = churns?.nodes ?? []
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
    if (provider) providerCount++
    if (isOperator) operatorCount++
    seen.add(node.node_address)
    rows.push(
      makeRow({
        nodeAddress: node.node_address,
        bond: provider ? num(provider.bond) : 0,
        totalBond: num(node.total_bond),
        fee: Number(node?.bond_providers?.node_operator_fee ?? 0) / 10000,
        operator: node.node_operator_address,
        isOperator,
        isProvider: !!provider,
        churnNode: byNode.get(node.node_address),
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
        address,
      })
    )
  }

  rows.sort((a, b) => b.bond - a.bond || b.earned - a.earned)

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
  const lastChurn = churnRows[0]
    ? { height: churnRows[0].height, date: churnRows[0].date }
    : null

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
  churnNode,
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
    hasHistory: history.length > 0,
    earned,
    pendingNet: churnNode?.pending ? amounts(churnNode.pending).net : null,
    lastChurn: last
      ? { height: Number(last.height), date: churnDateMs(last.date) }
      : null,
  }
}

// ---------------------------------------------------------------------------
// Bond portfolio page (/bond/<address>)
// ---------------------------------------------------------------------------

export const BOND_WINDOW_DAYS = 90
// A churn whose cost eats at least this share of its earnings is flagged.
export const HIGH_COST_SHARE = 0.5

const flows = (c) => ({
  bond: num(c?.bondE8),
  paid: num(c?.paidE8),
  returned: num(c?.returnedE8),
})

const share = (part, whole) => (whole > 0 ? part / whole : 0)

/**
 * Status of one combined churn row.
 * - bond moved: bond was returned (unbond / leave / move between nodes)
 * - high cost: cost took >= HIGH_COST_SHARE of the churn's earnings
 * - compounded: rewards were added to bond (optionally with a top-up)
 */
export function churnStatus(c) {
  if (c.pending) {
    return { kind: 'pending', costShare: share(c.cost, c.earned) }
  }
  if (c.returned > 0) {
    return { kind: 'moved', paid: c.paid, returned: c.returned }
  }
  if (c.earned > 0 && c.cost / c.earned >= HIGH_COST_SHARE) {
    return { kind: 'high-cost', costShare: share(c.cost, c.earned) }
  }
  return { kind: 'compounded', toppedUp: c.paid }
}

/**
 * Status of one node's churn row (Bond by node, expanded).
 * - pending: the in-progress churn
 * - unbonded: bond was returned
 * - high-cost: cost took >= HIGH_COST_SHARE of the churn's earnings
 * - compounded: earned a reward
 * - bonded: no reward, but bond was added
 * - no-reward: nothing earned and nothing added
 */
export function nodeChurnStatus(c) {
  if (c.pending) return 'pending'
  if (c.returned > 0) return 'unbonded'
  if (c.earned > 0) {
    return c.cost / c.earned >= HIGH_COST_SHARE ? 'high-cost' : 'compounded'
  }
  return c.paid > 0 ? 'bonded' : 'no-reward'
}

function roleOf(row) {
  if (!row.hasHistory || !row.earned) {
    if (row.isOperator || row.isProvider) {
      return row.hasHistory || row.bond > 0 ? 'No rewards yet' : 'Whitelisted'
    }
  }
  if (row.isOperator && row.isProvider) return 'Operator + provider'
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
 * @param {number} [params.now] ms timestamp, for the window range
 */
export function buildBondPortfolio({
  address,
  churns,
  nodes,
  now = Date.now(),
}) {
  const summary = buildBondSummary({ address, churns, nodes })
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
          cost: totals.cost,
          net: totals.net,
        },
        earned: withPending.earned,
        cost: withPending.cost,
        net: withPending.net,
        lastNets: history.slice(0, 3).map((c) => c.net),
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
        bond: 0,
        paid: 0,
        returned: 0,
      }
      byHeight.set(c.height, {
        ...prev,
        ...addAmounts(prev, c),
        nodes: prev.nodes + 1,
        bond: prev.bond + c.bond,
        paid: prev.paid + c.paid,
        returned: prev.returned + c.returned,
      })
    }
  }
  // duration = time since the previous churn in the list (null for the oldest)
  const sortedChurns = [...byHeight.values()].sort(
    (a, b) => b.height - a.height
  )
  const history = sortedChurns.map((c, i) => {
    const prev = sortedChurns[i + 1]
    return {
      ...c,
      status: churnStatus(c),
      duration:
        prev?.date != null && c.date != null ? c.date - prev.date : null,
    }
  })

  let pending = null
  const pendingNodes = nodeRows.filter((r) => r.pending)
  if (pendingNodes.length) {
    const p = pendingNodes.reduce(
      (acc, r) => ({
        ...addAmounts(acc, r.pending),
        bond: acc.bond + r.pending.bond,
        paid: acc.paid + r.pending.paid,
        returned: acc.returned + r.pending.returned,
      }),
      { ...zero(), bond: 0, paid: 0, returned: 0 }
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
  // average over the time the data covers: oldest churn in the window -> now
  const oldest = history.length ? history[history.length - 1].date : null
  // null when there is no completed churn: the pending period's start is unknown
  const spanDays =
    oldest != null && now > oldest ? (now - oldest) / 86400000 : null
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
    whitelisted: summary.nodes.filter((r) => r.isProvider && !r.bond).length,
    operatorFees,
    earned: { ...earned, includesPending: !!pending },
    completed,
    costs: {
      paid: earned.cost,
      shareOfEarnings: share(earned.cost, earned.earned),
      // completed churns only: the "usual" cost share
      completedShare: share(completed.cost, completed.earned),
    },
    monthly: {
      net: spanDays ? (earned.net * 30) / spanDays : null,
      spanDays,
    },
    bondFlow: history.reduce(
      (acc, c) => ({
        in: acc.in + c.paid,
        out: acc.out + c.returned,
        net: acc.net + c.paid - c.returned,
      }),
      { in: 0, out: 0, net: 0 }
    ),
    window: {
      days: BOND_WINDOW_DAYS,
      from: now - BOND_WINDOW_DAYS * 86400000,
      to: now,
      churns: history.length,
      fromHeight: history.length ? history[history.length - 1].height : null,
    },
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
  const bars = [...byHeight.values()].sort((a, b) => a.height - b.height)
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
 * Simple (not compounded) APR over the window, on a time-weighted average bond.
 *
 * Capital in each churn period = that row's combined bond minus its reward:
 * the endpoint's bondE8 already adds the period's reward, which was not
 * working capital during the period (and is sometimes paid to the wallet).
 * The pending churn uses its live bond. Each level counts for the time until
 * the next row (the last one until `now`), so bond added or removed mid-window
 * only weighs for the days it was actually bonded.
 *
 * Earnings include the pending churn, like the page's other totals.
 * Returns null when there is no completed churn (no start time) or no capital.
 */
export function bondApr(portfolio, now = Date.now()) {
  const rows = [...(portfolio?.history ?? [])].sort((a, b) => a.date - b.date)
  if (!rows.length || rows[0].date == null || !(now > rows[0].date)) return null
  const points = rows.map((c) => ({
    t: c.date,
    capital: Math.max(0, c.bond - c.reward),
  }))
  // pending capital applies from the last churn row to now
  if (portfolio.pending) {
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
  const spanMs = now - points[0].t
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
    spanDays: spanMs / 86400000,
  }
}

/**
 * Node APR: what one RUNE bonded to the node earned for its bond provider
 * (after the operator fee and costs), simple (not compounded) over the node's
 * history in the window.
 *
 * Every bonder of a node earns the same per RUNE, so this comes straight from
 * the address's own share: (reward - cost) / own capital, per churn period. It
 * works even for an operator with a few RUNE in the node, and needs no fee
 * rate (operators change fees; the THORNode one is only today's).
 *
 * Before the fee: the operator fee actually paid is fee x node award, so
 * opFee / node bond adds the fee share back; node bond is today's total bond,
 * so that figure is approximate. Non-operators fall back to today's fee.
 *
 * Where the address had (almost) nothing bonded, the node award is backed out
 * of the operator fee and today's fee and bond (`estimated`).
 * Leading periods without rewards (node not active yet) are skipped; standby
 * later on counts, it is time the bond did not earn.
 *
 * @param {object} row buildBondPortfolio node row
 * @param {number} now ms timestamp
 */
export function nodeApr(row, now = Date.now()) {
  const fee = row?.fee
  const periods = [...(row?.churns ?? [])]
    .sort((a, b) => a.date - b.date)
    .map((c) => ({ ...c, capital: Math.max(0, c.bond - c.reward) }))
  if (row?.pending) {
    const p = row.pending
    periods.push({ ...p, capital: Math.max(0, p.bond - p.reward) })
  }
  const first = periods.findIndex((c) => c.reward > 0 || c.operatorFee > 0)
  if (first < 0 || periods[first].date == null) return null
  const used = periods.slice(first)
  const start = used[0].date
  if (!(now > start)) return null

  let provider = 0 // after fee and costs
  let cost = 0
  let feeShare = 0 // operator fee per RUNE bonded
  let estimated = false
  for (const c of used) {
    const award = c.operatorFee > 0 && fee > 0 ? c.operatorFee / fee : null
    if (c.capital >= 1) {
      provider += (c.reward - c.cost) / c.capital
      cost += c.cost / c.capital
      if (c.operatorFee > 0 && row.totalBond > 0) {
        feeShare += c.operatorFee / row.totalBond
      } else if (fee > 0 && fee < 1) {
        feeShare += (c.reward / (1 - fee) / c.capital) * fee
      }
    } else if (award != null && row.totalBond > 0) {
      provider += (award * (1 - fee)) / row.totalBond
      feeShare += c.operatorFee / row.totalBond
      estimated = true
    } else if (c.reward > 0 || c.operatorFee > 0) {
      return null
    }
  }
  const years = (now - start) / (365 * 86400000)
  return {
    // what a bond provider kept per RUNE: after the operator fee and costs
    net: provider / years,
    // before costs (slashes hit every bonder in proportion)
    beforeCosts: (provider + cost) / years,
    // what the node earned per RUNE, before the operator fee (approximate)
    beforeFee: (provider + cost + feeShare) / years,
    fee,
    since: start,
    spanDays: (now - start) / 86400000,
    estimated,
  }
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
    .map((r) => ({
      node: r.node,
      totalBond: r.totalBond,
      apr: nodeApr(r, now),
    }))
    .filter((n) => n.apr)
    .sort((a, b) => b.totalBond - a.totalBond)
  if (!nodes.length) return null
  const weight = nodes.reduce((s, n) => s + n.totalBond, 0)
  const avg = (k) =>
    weight > 0
      ? nodes.reduce((s, n) => s + n.apr[k] * n.totalBond, 0) / weight
      : nodes.reduce((s, n) => s + n.apr[k], 0) / nodes.length
  return {
    net: avg('net'),
    beforeCosts: avg('beforeCosts'),
    beforeFee: avg('beforeFee'),
    nodeBond: weight,
    nodes,
    estimated: nodes.some((n) => n.apr.estimated),
  }
}
