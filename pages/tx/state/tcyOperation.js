/**
 * Resolves a TCY stake (memo `tcy+`), unstake (`tcy-:<bps>`) or claim
 * (`tcy:<thor address>`). None has a THORNode outbound: TCY only moves in or
 * out of the stake module, and claimed TCY is staked for the memo's address.
 *
 * - Midgard alone has the date and the unstaked and claimed amounts; THORNode
 *   records an unstake as 0 TCY and a claim as the dust that carried the memo.
 * - A claim has one Midgard action per asset claimed, so amounts are summed.
 *
 * @returns {object|null} null when the tx is something else, was rejected or
 *   refunded (failedOverview/refundOverview render those), or mixes in other
 *   actions. `amount` is null while it isn't known.
 */
const TYPES = ['tcyStake', 'tcyUnstake', 'tcyClaim']

export function resolveTcyOperation({
  rawActions,
  txMemo,
  thorTx,
  thorStatus,
}) {
  const type = txMemo?.type
  const actions = rawActions ?? []
  if (!TYPES.includes(type) || actions.some((a) => a.type !== type)) return null

  const isStake = type === 'tcyStake'
  const isClaim = type === 'tcyClaim'
  const action = actions[0]
  const inbound = thorTx?.tx?.tx ?? thorStatus?.tx

  const amounts = actions
    .map((a) => (isStake ? a.in : a.out)?.[0]?.coins?.[0]?.amount)
    .filter(Boolean)
  if (!action && isStake && inbound?.coins?.[0]?.amount) {
    amounts.push(inbound.coins[0].amount)
  }

  const staker =
    (isStake ? action?.in : action?.out)?.[0]?.address ||
    (isClaim ? txMemo.address : inbound?.from_address) ||
    ''
  if (!staker) return null

  return {
    type,
    staker,
    amounts,
    amount: amounts.length ? amounts.reduce((sum, a) => sum + +a, 0) : null,
    // Unstake only: the part of the stake withdrawn
    share: type === 'tcyUnstake' && +txMemo.bps ? +txMemo.bps / 1e4 : null,
    // Claim only: the address whose THORFi position was claimed
    claimer:
      (isClaim && (action?.in?.[0]?.address || inbound?.from_address)) || '',
    claimCoin: (isClaim && inbound?.coins?.[0]) || null,
    memo: action?.metadata?.tcy?.memo || inbound?.memo || '',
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
