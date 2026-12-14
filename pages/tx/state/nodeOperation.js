/**
 * Node operator txs that change one setting on a node: setVersion,
 * setIPAddress and toggleMaintenance. They are plain THORChain messages with
 * no memo, coins or outbound, and THORNode's tx endpoints don't know them, so
 * Midgard's action is the only source.
 *
 * Per type: `value` reads the new setting from the action's own metadata,
 * `current` reads the same setting from a THORNode node object.
 */
const onOff = (flag) => (flag == null ? '' : flag ? 'On' : 'Off')

const OPERATIONS = {
  setVersion: {
    label: 'Set Version',
    setting: 'Version',
    value: (meta) => meta.version || '',
    current: (node) => node.version || '',
  },
  setIPAddress: {
    label: 'Set IP Address',
    setting: 'IP address',
    value: (meta) => meta.ipAddress || '',
    current: (node) => node.ip_address || '',
  },
  toggleMaintenance: {
    label: 'Maintenance',
    setting: 'Maintenance mode',
    value: (meta) => onOff(meta.maintenance ?? false),
    current: (node) => onOff(node.maintenance),
  },
}

/** @returns {object|null} null when no action is a node operation. */
export function resolveNodeOperation(rawActions) {
  const action = rawActions?.find((a) => OPERATIONS[a.type])
  const meta = action?.metadata?.[action.type]
  if (!meta) return null

  const { label, setting, value } = OPERATIONS[action.type]
  const signer = action.in?.[0]?.address || ''
  return {
    type: action.type,
    label,
    setting,
    value: value(meta),
    nodeAddress: meta.nodeAddress || signer,
    height: Number(action.height) || null,
    date: action.date ?? null,
    pending: action.status === 'pending',
  }
}

/** The node's setting now, '' when the node (or the field) is unknown. */
export function currentNodeSetting(type, node) {
  return node ? (OPERATIONS[type]?.current(node) ?? '') : ''
}
