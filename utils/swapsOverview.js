// Logic behind /swaps, kept out of the .vue files so it can be tested.
// Amounts from Midgard are in 1e8 units, USD volumes in cents.
import { changeOf } from './poolHistory.js'
import { swapVolumes } from './insightsOverview.js'

const E8 = 1e8
// A day below this share of the median day gets a note in the chart
const QUIET_SHARE = 0.02
// Shorter lists are easy to read whole, so nothing is grouped in them
const GROUP_FROM = 50
const GROUP_MIN = 3
const GROUP_BLOCKS = 2
const GROUP_SPREAD = 0.15
// The summary only names what at least half of the swaps have in common
const COMMON_SHARE = 0.5

const sum = (list, pick) => list.reduce((total, it) => total + pick(it), 0)

/**
 * Midgard swap intervals as chart points. The caller leaves out the interval
 * still running.
 */
export function swapPoints(intervals) {
  return (intervals ?? []).map((it) => {
    const price = +it.runePriceUSD || 0
    const types = swapVolumes(it, price)
    const fees = +it.totalFees / E8 || 0
    return {
      time: +it.startTime * 1000,
      types,
      volume: sum(Object.values(types), (v) => v),
      swaps: +it.totalCount || 0,
      fees,
      feesUSD: fees * price,
    }
  })
}

/**
 * Totals of `points` against `before`, the same number of points just before
 * them. Changes are null when `before` is shorter, as the comparison would be
 * with less time.
 */
export function swapTotals(points, before = [], recent = 7) {
  if (!points.length) return null
  const volume = sum(points, (p) => p.volume)
  const swaps = sum(points, (p) => p.swaps)
  const comparable = before.length === points.length
  const volumeBefore = comparable ? sum(before, (p) => p.volume) : null
  const last = points.slice(-recent)
  const types = {}
  for (const type of Object.keys(points[0].types)) {
    const value = sum(points, (p) => p.types[type])
    types[type] = { value, share: volume > 0 ? value / volume : null }
  }
  return {
    volume,
    volumeBefore,
    volumeChange: comparable ? changeOf(volume, volumeBefore) : null,
    swaps,
    swapsChange: comparable
      ? changeOf(
          swaps,
          sum(before, (p) => p.swaps)
        )
      : null,
    average: volume / points.length,
    recentAverage: sum(last, (p) => p.volume) / last.length,
    fees: sum(points, (p) => p.fees),
    feesUSD: sum(points, (p) => p.feesUSD),
    busiest: points.reduce((a, b) => (b.volume > a.volume ? b : a)),
    types,
  }
}

/**
 * Days without data or with almost no volume, adjacent ones as one note:
 * [{ from, to, empty }], with positions in `points`.
 */
export function quietDays(points) {
  const volumes = points.map((p) => p.volume).sort((a, b) => a - b)
  const median = volumes[Math.floor(volumes.length / 2)] ?? 0
  const notes = []
  points.forEach((p, i) => {
    const empty = !p.volume && !p.swaps
    if (!empty && p.volume >= median * QUIET_SHARE) return
    const last = notes[notes.length - 1]
    if (last && last.to === i - 1 && last.empty === empty) last.to = i
    else notes.push({ from: i, to: i, empty })
  })
  return notes
}

// How many sub-swaps were tried and how many went through. A listed swap that
// isn't split is one that went through.
function subSwaps(stream) {
  if (!(+stream?.quantity > 1)) return { tried: 1, done: 1 }
  const tried = +stream.count || 0
  const failed = stream.failedSwaps?.length ?? 0
  return { tried, done: Math.max(0, tried - failed) }
}

/** The sub-swaps of several rows together. */
export function addSubSwaps(rows) {
  return {
    tried: sum(rows, (r) => r.subSwaps.tried),
    done: sum(rows, (r) => r.subSwaps.done),
  }
}

/**
 * Share of the tried sub-swaps that went through, in % with one decimal; null
 * before the first one. Only all of them give 100, and only none give 0.
 */
export function successPercent({ tried, done }) {
  if (!tried) return null
  if (done === tried || !done) return done ? 100 : 0
  const percent = Math.round((done / tried) * 1000) / 10
  return Math.min(99.9, Math.max(0.1, percent))
}

// Where a swap will pay out: "=:ASSET:ADDRESS/REFUND:...". A THORName there is
// left out, as it isn't an address.
function memoAddress(memo) {
  const address = String(memo ?? '')
    .split(':')[2]
    ?.split('/')[0]
  return address?.length > 24 ? [address] : []
}

/**
 * One of the largest swaps, from its Midgard action. While it streams, Midgard
 * gives the part swapped so far as its input, so the deposit is shown instead;
 * a finished swap shows what was swapped, with any refund on its own.
 */
export function swapRow(action) {
  const meta = action.metadata?.swap ?? {}
  const stream = meta.streamingSwapMeta
  const input = action.in?.[0]
  const coin = input?.coins?.[0]
  const inAsset = coin?.asset ?? ''
  const count = +stream?.count || 0
  const quantity = +stream?.quantity || 0
  const streaming = quantity > 1 && count < quantity

  const outs = (action.out ?? []).filter((o) => !o.affiliate && o.coins?.[0])
  const isRefund = (o) => o.coins[0].asset === inAsset
  const payouts = outs.filter((o) => !isRefund(o))
  const amount = (list) => sum(list, (o) => +o.coins[0].amount)

  const swapped = +coin?.amount || 0
  const inAmount = streaming
    ? +stream.depositedCoin?.amount || swapped
    : swapped
  return {
    hash: input?.txID ?? '',
    height: +action.height,
    time: +action.date / 1e6,
    from: input?.address ?? '',
    to: payouts.length
      ? [...new Set(payouts.map((o) => o.address))]
      : memoAddress(meta.memo),
    inAsset,
    inAmount,
    deposited: +stream?.depositedCoin?.amount || swapped,
    outAsset:
      payouts[0]?.coins[0].asset ??
      stream?.outCoin?.asset ??
      action.pools?.[action.pools.length - 1] ??
      '',
    // payouts can start only after the last sub-swap
    outAmount: streaming ? null : amount(payouts) || null,
    refunded: streaming ? 0 : amount(outs.filter(isRefund)),
    streaming: streaming ? { count, quantity } : null,
    subSwaps: subSwaps(stream),
    rapid: quantity > 1 && +stream.interval === 0,
    affiliate: meta.affiliateAddress || '',
    value: ((+meta.inPriceUSD || 0) * inAmount) / E8,
  }
}

// The longest run of similar amounts, so that one odd swap doesn't keep the
// others from being grouped
function similar(rows) {
  const sorted = [...rows].sort((a, b) => a.deposited - b.deposited)
  for (let size = sorted.length; size >= GROUP_MIN; size--) {
    for (let i = 0; i + size <= sorted.length; i++) {
      const run = sorted.slice(i, i + size)
      const mean = sum(run, (r) => r.deposited) / size
      const near = (r) => Math.abs(r.deposited - mean) <= mean * GROUP_SPREAD
      if (near(run[0]) && near(run[size - 1])) return run
    }
  }
  return null
}

function groupOf(rows) {
  const members = [...rows].sort((a, b) => b.value - a.value)
  const heights = rows.map((r) => r.height)
  const finished = rows.every((r) => r.outAmount !== null)
  return {
    key: `group-${members[0].hash}`,
    members,
    inAsset: rows[0].inAsset,
    outAsset: rows[0].outAsset,
    inAmount: sum(rows, (r) => r.inAmount),
    outAmount: finished ? sum(rows, (r) => r.outAmount) : null,
    unfinished: rows.filter((r) => r.outAmount === null).length,
    fromHeight: Math.min(...heights),
    toHeight: Math.max(...heights),
    time: Math.min(...rows.map((r) => r.time)),
    value: sum(rows, (r) => r.value),
    subSwaps: addSubSwaps(rows),
  }
}

/**
 * Rows by value, with 3 or more near-identical swaps (same assets and
 * affiliate, at most 2 blocks apart, amounts within 15% of their average)
 * joined into one entry that has `members`. Only in lists of 50 or more.
 */
export function groupSwaps(rows) {
  const kinds = new Map()
  for (const row of rows.length >= GROUP_FROM ? rows : []) {
    const key = [row.inAsset, row.outAsset, row.affiliate].join('|')
    kinds.set(key, [...(kinds.get(key) ?? []), row])
  }

  const groups = []
  const grouped = new Set()
  for (const list of kinds.values()) {
    let left = [...list].sort((a, b) => a.height - b.height)
    while (left.length >= GROUP_MIN) {
      const first = left[0].height
      const near = left.filter((r) => r.height - first <= GROUP_BLOCKS)
      const run = similar(near)
      if (run) {
        groups.push(groupOf(run))
        run.forEach((r) => grouped.add(r))
        left = left.filter((r) => !grouped.has(r))
      } else {
        left = left.slice(1)
      }
    }
  }
  return [
    ...groups,
    ...rows.filter((r) => !grouped.has(r)).map((r) => ({ key: r.hash, ...r })),
  ].sort((a, b) => b.value - a.value)
}

/**
 * What at least half of the rows share: the most common affiliate and the most
 * common pair, each { key, count } or null. `name` turns the affiliate codes of
 * a row into what they are counted by; swaps without one don't count.
 */
export function commonTraits(rows, name = (codes) => codes) {
  const most = (keys) => {
    const counts = new Map()
    for (const key of keys) {
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    const [key, count] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? []
    return count >= rows.length * COMMON_SHARE ? { key, count } : null
  }
  const pair = most(rows.map((r) => `${r.inAsset}|${r.outAsset}`))
  return {
    affiliate: most(rows.map((r) => r.affiliate && name(r.affiliate))),
    pair: pair && {
      count: pair.count,
      assets: pair.key.split('|'),
    },
  }
}

/** "4m ago", "15h ago", "3d ago" */
export function shortAge(time, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - time) / 60000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  return hours < 48 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`
}

/** Rows of equal objects as CSV, with their keys as the header. */
export function csvOf(rows) {
  if (!rows.length) return ''
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))]
    .map((line) => line.map(cell).join(','))
    .join('\n')
}
