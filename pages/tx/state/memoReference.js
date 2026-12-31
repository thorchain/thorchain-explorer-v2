// "Memoless" deposits carry `r:<number>`, a reference to a memo registered on
// THORChain beforehand. THORNode only swaps in the real memo once the inbound
// is finalised, so until then the page has to look it up itself.

/**
 * @returns {{asset: string, reference: string}|null} what to look up, or null
 *   when the tx carries an ordinary memo
 */
export function findMemoReference({ thorTx, thorStatus }) {
  const tx = [thorTx?.tx?.tx, thorStatus?.tx].find((t) => t?.memo)
  const reference = tx?.memo.trim().match(/^r:(\d+)$/i)?.[1]
  const asset = tx?.coins?.[0]?.asset
  return reference && asset ? { asset, reference } : null
}

/**
 * The registered memo, or null when the registration can't be this tx's:
 * reference numbers are reused, so it may be newer than the tx, or already
 * spent by another one.
 */
export function resolveReferencedMemo(registration, { thorTx, thorStatus }) {
  if (!registration?.memo) return null

  const seenAt = Number(
    thorTx?.consensus_height ||
      thorStatus?.stages?.inbound_confirmation_counted?.counting_start_height
  )
  if (seenAt && Number(registration.height) > seenAt) return null

  const hash = (thorTx?.tx?.tx?.id || thorStatus?.tx?.id)?.toUpperCase()
  const usedBy = registration.used_by_txs ?? []
  if (usedBy.length && !usedBy.some((id) => id.toUpperCase() === hash)) {
    return null
  }
  return registration.memo
}

/** Copies of both THORNode responses with the inbound memo replaced. */
export function withInboundMemo({ thorTx, thorStatus }, memo) {
  return {
    thorTx: thorTx?.tx?.tx
      ? { ...thorTx, tx: { ...thorTx.tx, tx: { ...thorTx.tx.tx, memo } } }
      : thorTx,
    thorStatus: thorStatus?.tx
      ? { ...thorStatus, tx: { ...thorStatus.tx, memo } }
      : thorStatus,
  }
}
