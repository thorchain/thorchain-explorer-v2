/**
 * Sub-swap counts for a streaming swap.
 *
 * THORNode's `count` goes up on every sub-swap attempt, including ones that
 * failed (e.g. emitted less than the price limit), so it is how far along the
 * stream is, not how many sub-swaps executed. Only /swap/streaming/{hash}
 * lists the failures (`failed_swaps`); tx/status and Midgard don't, so
 * `failed` is null when that response isn't available.
 *
 * @param {{ count?: number|string, quantity?: number|string, failedSwaps?: Array|null }} p
 */
export function resolveSubSwapCounts({ count, quantity, failedSwaps }) {
  const processed = Number(count) || 0
  const failed = Array.isArray(failedSwaps)
    ? Math.min(failedSwaps.length, processed)
    : null
  return {
    processed,
    quantity: Number(quantity) || 0,
    failed,
    executed: failed == null ? null : processed - failed,
  }
}

/**
 * Blocks between sub-swaps, from the first source that knows it.
 *
 * Until Midgard has recorded the stream its streamingSwapMeta is all zeros,
 * so an interval of 0 there means "unknown", not a rapid swap. The live
 * /swap/streaming response is likewise zeroed once the stream is over.
 *
 * @param {{ live?: object|null, status?: object|null, meta?: object|null, memoInterval?: number|string|null }} p
 */
export function resolveStreamInterval({ live, status, meta, memoInterval }) {
  const recorded = Number(meta?.depositedCoin?.amount) > 0
  return (
    (Number(live?.quantity) > 0 ? live.interval : null) ??
    status?.interval ??
    (recorded ? meta.interval : null) ??
    memoInterval ??
    meta?.interval
  )
}

/**
 * Blocks from the inbound to now, or null when either height is unknown.
 * The chain height is polled, so it can trail a new inbound: that reads as 0.
 */
export function elapsedBlocks(inboundHeight, currentHeight) {
  const from = Number(inboundHeight)
  const to = Number(currentHeight)
  if (!(from > 0) || !(to > 0)) return null
  return Math.max(to - from, 0)
}

/**
 * Timeline text for the streaming step, e.g.
 * "822 of 1000 sub-swaps processed — 57 executed, 765 failed, one every 60 secs (10 Blocks)."
 * The interval suffix is left off for a rapid swap (interval 0), which has no
 * fixed spacing between sub-swaps.
 */
export function describeSubSwapProgress(
  counts,
  { interval, intervalDisplay } = {}
) {
  let text = `${counts.processed} of ${counts.quantity} sub-swaps processed`
  if (counts.failed) {
    text += ` — ${counts.executed} executed, ${counts.failed} failed`
  }
  if (Number(interval) > 0 && intervalDisplay) {
    text += `, one every ${intervalDisplay}`
  }
  return `${text}.`
}
