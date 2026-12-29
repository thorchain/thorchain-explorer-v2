// Where system income goes, from Midgard's /history/earnings. Kept out of the
// .vue file so it can be tested.

// In the order the flow diagram draws them, which keeps its bands from
// crossing. `pool` is the pseudo pool Midgard reports the allocation under.
export const RECIPIENTS = [
  {
    key: 'pol',
    name: 'POL reserve',
    color: '#a78bfa',
    pool: 'pol_reserve_reward',
    setting: 'POLReserveSystemIncomeBps',
  },
  {
    key: 'tcy',
    name: 'TCY stakers',
    color: '#fbbf24',
    pool: 'tcy_stake_reward',
    setting: 'TCYStakeSystemIncomeBps',
  },
  {
    key: 'dev',
    name: 'Dev fund',
    color: '#f87171',
    pool: 'dev_fund_reward',
    setting: 'DevFundSystemIncomeBps',
  },
  {
    key: 'marketing',
    name: 'Marketing fund',
    color: '#22d3ee',
    pool: 'marketing_fund_reward',
    setting: 'MarketingFundSystemIncomeBps',
  },
  {
    key: 'burn',
    name: 'Burned',
    color: '#fb923c',
    pool: 'income_burn',
    setting: 'SystemIncomeBurnRateBps',
  },
  { key: 'nodes', name: 'Nodes (bonders)', color: '#60a5fa' },
  { key: 'lps', name: 'Liquidity providers', color: '#2cbe8c' },
]
export const ALLOCATIONS = RECIPIENTS.filter((r) => r.pool)
export const PENDULUM_SIDES = RECIPIENTS.filter((r) => !r.pool)

const sum = (list, pick) => list.reduce((a, x) => a + pick(x), 0)

/** One entry per interval, in USD at that interval's RUNE price. */
export function earningsHistory(intervals) {
  return (intervals ?? []).map((i) => {
    const usd = (v) => ((+v || 0) / 1e8) * (+i.runePriceUSD || 0)
    const day = {
      start: +i.startTime * 1e3,
      end: +i.endTime * 1e3,
      nodeCount: +i.avgNodeCount || 0,
      fees: usd(i.liquidityFees),
      blockRewards: usd(i.blockRewards),
      nodes: usd(i.bondingEarnings),
    }
    for (const { key, pool } of ALLOCATIONS) {
      day[key] = usd(i.pools?.find((p) => p.pool === pool)?.earnings)
    }
    // Midgard counts the allocations as liquidity earnings
    day.lps = usd(i.liquidityEarnings) - sum(ALLOCATIONS, (r) => day[r.key])
    day.total = sum(RECIPIENTS, (r) => day[r.key])
    return day
  })
}

/** Totals over the history, with each recipient's share of the income. */
export function earningsTotals(history) {
  const total = sum(history, (d) => d.total)
  if (!history.length || !total) return null
  const recipients = RECIPIENTS.map((r) => {
    const value = sum(history, (d) => d[r.key])
    return { ...r, value, share: value / total }
  })
  const group = (list) => {
    const keys = list.map((r) => r.key)
    const items = recipients.filter((r) => keys.includes(r.key))
    const value = sum(items, (r) => r.value)
    return { value, share: value / total, items }
  }
  const days = (history[history.length - 1].end - history[0].start) / 86_400_000
  const counted = history.filter((d) => d.nodeCount)
  const nodeCount = counted.length
    ? sum(counted, (d) => d.nodeCount) / counted.length
    : 0
  const of = (key) => recipients.find((r) => r.key === key).value
  return {
    total,
    days,
    fees: sum(history, (d) => d.fees),
    blockRewards: sum(history, (d) => d.blockRewards),
    recipients,
    allocations: group(ALLOCATIONS),
    pendulum: group(PENDULUM_SIDES),
    nodes: of('nodes'),
    lps: of('lps'),
    perNodeDay: nodeCount ? of('nodes') / nodeCount / days : null,
    lpsDay: of('lps') / days,
  }
}

// Keeps labels at least `gap` apart and inside 0–height
function spread(centres, gap, height) {
  const y = [...centres]
  for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i], y[i - 1] + gap)
  let limit = height - gap / 2
  for (let i = y.length - 1; i >= 0 && y[i] > limit; i--) {
    y[i] = limit
    limit -= gap
  }
  return y
}

const band = (x0, a, x1, b) => {
  const mid = (x0 + x1) / 2
  return (
    `M${x0},${a.y} C${mid},${a.y} ${mid},${b.y} ${x1},${b.y} ` +
    `L${x1},${b.y + b.h} C${mid},${b.y + b.h} ${mid},${a.y + a.h} ${x0},${a.y + a.h} Z`
  )
}

/** Geometry of the flow diagram: income → two groups → recipients. */
export function flowLayout(
  totals,
  { width = 1000, height = 330, bar = 14, groupGap = 24, gap = 10 } = {}
) {
  const { allocations, pendulum } = totals
  const xs = [0, (width - bar) / 2, width - bar]

  // Stacks values from the top, scaled so they and their gaps fill the height
  const stack = (values, space) => {
    const clean = values.map((v) => Math.max(0, v))
    const scale =
      (height - space * (clean.length - 1)) / (sum(clean, (v) => v) || 1)
    let y = 0
    return clean.map((v) => {
      const box = { y, h: v * scale }
      y += box.h + space
      return box
    })
  }
  // Splits one box into touching parts
  const split = (box, values) => {
    const clean = values.map((v) => Math.max(0, v))
    const total = sum(clean, (v) => v) || 1
    let y = box.y
    return clean.map((v) => {
      const part = { y, h: (box.h * v) / total }
      y += part.h
      return part
    })
  }

  const groups = [allocations, pendulum]
  const values = groups.map((g) => g.value)
  const source = { y: 0, h: height }
  const middle = stack(values, groupGap)
  const items = groups.flatMap((g) => g.items)
  const right = stack(
    items.map((r) => r.value),
    gap
  )
  const fromSource = split(source, values)
  const fromMiddle = groups.flatMap((g, i) =>
    split(
      middle[i],
      g.items.map((r) => r.value)
    )
  )
  const labels = spread(
    right.map((b) => b.y + b.h / 2),
    22,
    height
  )
  return {
    width,
    height,
    bar,
    source: { x: xs[0], ...source },
    groups: middle.map((b, i) => ({
      x: xs[1],
      ...b,
      path: band(xs[0] + bar, fromSource[i], xs[1], b),
    })),
    recipients: items.map((r, i) => ({
      ...r,
      x: xs[2],
      ...right[i],
      label: labels[i],
      path: band(xs[1] + bar, fromMiddle[i], xs[2], right[i]),
    })),
  }
}
