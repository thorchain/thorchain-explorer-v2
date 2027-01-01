/**
 * A swap that filled only part of its deposit: some sub-swaps were skipped,
 * and the input they would have used was refunded.
 *
 * Everything comes from Midgard's `streamingSwapMeta`. `failedSwaps` holds the
 * skipped sub-swaps as indices counted from 0; positions returned here count
 * from 1, the way they are shown. Old transactions have no `failedSwaps`, so
 * `segments` and the counts are null then and the share is taken from the
 * amounts.
 */

// "Common" = at least this many skips within the next 5% of the sub-swaps.
const CLUSTER_SKIPS = 5
const CLUSTER_WINDOW = 0.05
// How far the last stretch's share of the skips has to exceed its share of
// the sub-swaps before it is worth a sentence.
const TAIL_EXCESS = 0.25
// A last stretch is at most half of the swap, and has skips near its end.
const TAIL_MAX = 0.5
const TAIL_END = 0.9

const positive = (v) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Runs of the same state, in order: [{ from, to, skipped }], 1-based. */
export function subSwapSegments(skippedIndices, quantity) {
  const skipped = new Set(skippedIndices)
  const segments = []
  for (let i = 0; i < quantity; i++) {
    const last = segments[segments.length - 1]
    if (last && last.skipped === skipped.has(i)) last.to = i + 1
    else segments.push({ from: i + 1, to: i + 1, skipped: skipped.has(i) })
  }
  return segments
}

/**
 * Where the skips fall: the sub-swap from which they became common, and the
 * final stretch that holds most of them. Each is null when there is no such
 * pattern.
 */
export function skipPattern(skippedIndices, quantity) {
  const idx = [...skippedIndices].sort((a, b) => a - b)
  const windowSize = Math.max(
    CLUSTER_SKIPS,
    Math.ceil(quantity * CLUSTER_WINDOW)
  )
  const start = idx.findIndex(
    (v, i) =>
      idx[i + CLUSTER_SKIPS - 1] !== undefined &&
      idx[i + CLUSTER_SKIPS - 1] - v < windowSize
  )
  if (start < 0) return { commonFrom: null, tail: null }

  let tail = null
  let best = TAIL_EXCESS
  const reachesEnd = idx[idx.length - 1] >= quantity * TAIL_END
  idx.forEach((v, i) => {
    const count = idx.length - i
    const length = quantity - v
    const excess = count / idx.length - length / quantity
    if (reachesEnd && length <= quantity * TAIL_MAX && excess > best) {
      best = excess
      tail = { count, length }
    }
  })
  return { commonFrom: idx[start] + 1, tail }
}

/** A share in % with one decimal, never rounded up to 100 or down to 0. */
export function partialPercent(part, whole) {
  if (!(whole > 0)) return null
  return Math.min(99.9, Math.max(0.1, Math.round((part / whole) * 1000) / 10))
}

/**
 * @param {object} p
 * @param {object} [p.meta] Midgard streamingSwapMeta
 * @param {number|string} p.deposited input sent, base units
 * @param {number|string} p.refunded input refunded, base units
 * @param {number|string} [p.limit] the memo's limit, base units (may be "1e8")
 * @param {number|string} [p.startHeight] height the swap started at
 */
export function resolvePartialFill({
  meta,
  deposited,
  refunded,
  limit,
  startHeight,
}) {
  const total = positive(deposited) ?? 0
  const quantity = positive(meta?.quantity)
  const filledAmount =
    positive(meta?.inCoin?.amount) ??
    Math.max(total - (positive(refunded) ?? 0), 0)
  const outAmount = positive(meta?.outCoin?.amount)

  const indices = Array.isArray(meta?.failedSwaps)
    ? [...new Set(meta.failedSwaps.map(Number))]
    : []
  const known =
    !!quantity &&
    indices.length > 0 &&
    indices.every((i) => Number.isInteger(i) && i >= 0 && i < quantity)
  const skipped = known ? indices.length : null
  const filled = known ? quantity - skipped : null

  const limitAmount = positive(limit)
  const limitRate = limitAmount && total ? limitAmount / total : null
  const filledRate = outAmount && filledAmount ? outAmount / filledAmount : null

  const reasons = meta?.failedSwapReasons ?? []
  const lastHeight = positive(meta?.lastHeight)
  const start = positive(startHeight)

  return {
    quantity,
    filled,
    skipped,
    filledAmount,
    outAmount,
    outEstimation: positive(meta?.outEstimation),
    percent: known
      ? partialPercent(filled, quantity)
      : partialPercent(filledAmount, total),
    refundPercent: partialPercent(positive(refunded) ?? 0, total),
    segments: known ? subSwapSegments(indices, quantity) : null,
    pattern: known
      ? skipPattern(indices, quantity)
      : { commonFrom: null, tail: null },
    atPriceLimit:
      reasons.length > 0 && reasons.every((r) => /price limit/i.test(r)),
    firstReason: reasons[0] ?? null,
    limitAmount,
    limitRate,
    filledRate,
    rateVsLimit:
      limitRate && filledRate ? (filledRate / limitRate - 1) * 100 : null,
    lastHeight,
    blocks: start && lastHeight > start ? lastHeight - start : null,
  }
}

/**
 * Midgard's networkFees, told apart by what they paid for: the refund's fee is
 * in the input asset, the payout's in another. Several payouts in one asset are
 * one entry with a count. The vault's own gas is not added: it is what the
 * network spent out of these same fees.
 *
 * @returns {{ payout: Array, refund: Array }} entries of { asset, amount, count }
 */
export function splitNetworkFees(networkFees, inputAsset) {
  const input = String(inputAsset ?? '').toUpperCase()
  const byAsset = new Map()
  for (const fee of networkFees ?? []) {
    const amount = positive(fee?.amount)
    if (!amount) continue
    const entry = byAsset.get(fee.asset) ?? {
      asset: fee.asset,
      amount: 0,
      count: 0,
    }
    entry.amount += amount
    entry.count++
    byAsset.set(fee.asset, entry)
  }
  const fees = [...byAsset.values()]
  const isRefund = (f) => String(f.asset).toUpperCase() === input
  return {
    payout: fees.filter((f) => !isRefund(f)),
    refund: fees.filter(isRefund),
  }
}
