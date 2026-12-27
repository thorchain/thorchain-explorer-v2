// Midgard renamed these action types (limit_swap -> limitSwap, ...). Not every
// Midgard we call has the new version yet, so responses are converted to the new
// names where they arrive and the app only knows the new ones.
const RENAMED = {
  limit_swap: 'limitSwap',
  tcy_claim: 'tcyClaim',
  tcy_stake: 'tcyStake',
  tcy_unstake: 'tcyUnstake',
}

export const actionType = (type) => RENAMED[type] ?? type

/** @param {string} types - comma separated, as in a query */
export function actionTypes(types) {
  return String(types ?? '')
    .split(',')
    .map((t) => actionType(t.trim()))
    .filter(Boolean)
}

function renameAction(action) {
  const type = actionType(action?.type)
  if (type === action?.type) return action
  // the metadata of an action is keyed by its type
  const metadata = Object.fromEntries(
    Object.entries(action.metadata ?? {}).map(([k, v]) => [actionType(k), v])
  )
  return { ...action, type, metadata }
}

/** For `.then()` on a request that returns Midgard actions. */
export function withActionTypes(response) {
  if (!Array.isArray(response?.data?.actions)) return response
  const actions = response.data.actions.map(renameAction)
  return { ...response, data: { ...response.data, actions } }
}
