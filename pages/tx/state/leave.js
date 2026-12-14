/**
 * Resolves a node LEAVE tx (memo `LEAVE:<node address>`): the operator asks
 * for the node to be churned out. It moves no funds, so Midgard's action has
 * empty `coins`/`out` and carries only `metadata.leave.nodeAddress` (no memo).
 *
 * THORNode is the fallback for every field except the date, because a Midgard
 * that does not index `leave` yet returns no action at all for these txs.
 *
 * @returns {object|null} null when the tx is not a leave request, or THORChain
 *   rejected/refunded it (failedOverview/refundOverview render those).
 */
export function resolveLeaveTx({ rawActions, txMemo, thorTx, thorStatus }) {
  const actions = rawActions ?? []
  const action = actions.find((a) => a.type === 'leave')
  if (!action) {
    if (txMemo?.type !== 'leave') return null
    if (actions.some((a) => a.type === 'failed' || a.type === 'refund')) {
      return null
    }
  }

  const nodeAddress =
    action?.metadata?.leave?.nodeAddress || txMemo?.nodeAddress || ''
  if (!nodeAddress) return null

  const thorInbound = thorTx?.tx?.tx ?? thorStatus?.tx

  return {
    nodeAddress,
    requester: action?.in?.[0]?.address || thorInbound?.from_address || '',
    memo: thorInbound?.memo || `LEAVE:${nodeAddress}`,
    height:
      Number(
        action?.height || thorTx?.finalised_height || thorTx?.consensus_height
      ) || null,
    date: action?.date ?? null,
    pending: action
      ? action.status === 'pending'
      : !thorStatus?.stages?.inbound_finalised?.completed,
  }
}
