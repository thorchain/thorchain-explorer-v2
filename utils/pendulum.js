// Incentive pendulum maths, kept out of the .vue file so it can be tested.
// Mirrors THORNode's getPoolShare (x/thorchain/manager_network_current.go).

const MAX_BPS = 10_000

// A THORNode setting: Mimir when it is voted in, otherwise the constant.
// A negative Mimir value means "not set". Null while it isn't known.
export function networkSetting(name, mimir, constants) {
  if (!mimir) return null
  const voted = mimir[name.toUpperCase()]
  if (voted !== undefined && +voted >= 0) {
    return { name, value: +voted, source: 'Mimir' }
  }
  const value = constants?.int_64_values?.[name]
  return value === undefined ? null : { name, value: +value, source: 'default' }
}

// Bond of the active nodes, in RUNE.
// - total: everything bonded
// - security: the lowest ⅔ of nodes (getEffectiveSecurityBond)
// - effective: all nodes, each capped at the bond of the node at the ⅔ mark
//   (getTotalEffectiveBond)
export function activeBond(nodes) {
  const bonds = (nodes ?? [])
    .filter((n) => n.status === 'Active')
    .map((n) => +n.total_bond / 1e8)
    .sort((a, b) => a - b)
  if (!bonds.length) return null
  const last =
    Math.floor((bonds.length * 2) / 3) - (bonds.length % 3 === 0 ? 1 : 0)
  const sum = (list) => list.reduce((a, b) => a + b, 0)
  return {
    total: sum(bonds),
    security: sum(bonds.slice(0, last + 1)),
    effective: sum(bonds.map((b) => Math.min(b, bonds[last]))),
  }
}

const STATES = {
  stopped: {
    name: 'Pool rewards stopped',
    tone: 'bad',
    why: (s) =>
      `The bond is at or below ${s}, so LPs earn nothing until bond grows.`,
  },
  under: {
    name: 'Underbonded',
    tone: 'warn',
    why: (s) =>
      `Bond is low against ${s}, so rewards swing to nodes to pull in more bond.`,
  },
  balanced: {
    name: 'Balanced',
    tone: 'good',
    why: () =>
      'Bond and liquidity are close to balance, so rewards split roughly evenly.',
  },
  over: {
    name: 'Overbonded',
    tone: 'info',
    why: () =>
      'There is more bond than needed, so rewards swing to LPs to attract liquidity.',
  },
}

function stateOf(ratio, node) {
  if (ratio <= 1) return 'stopped'
  if (node > 0.55) return 'under'
  return node >= 0.45 ? 'balanced' : 'over'
}

/**
 * How rewards split between nodes and LPs. Amounts are in RUNE, shares are 0–1.
 * securityBond: bond of the lowest ⅔ of nodes; effectiveBond: capped total.
 */
export function pendulum({
  securityBond,
  effectiveBond,
  pooled,
  vaults,
  useEffectiveSecurity,
  useVaultAssets,
  assetsBps = MAX_BPS,
}) {
  const securing = useEffectiveSecurity ? securityBond : effectiveBond
  const secured = ((useVaultAssets ? vaults : pooled) * assetsBps) / MAX_BPS
  if (!(securing > 0) || !(secured > 0)) return null

  const nodeFactor = useEffectiveSecurity ? effectiveBond / securityBond : 1
  const poolFactor = useVaultAssets ? Math.min(1, pooled / vaults) : 1
  const ratio = securing / secured

  const baseNode = Math.min(1, secured / securing)
  const basePool = 1 - baseNode
  const nodeWeight = baseNode * nodeFactor
  const poolWeight = basePool * poolFactor
  const pool = poolWeight / (poolWeight + nodeWeight)
  const node = 1 - pool

  // node share at a ratio r = k / (k + r − 1), so 50/50 sits at 1 + k
  const k = nodeFactor / poolFactor
  const balance = 1 + k
  const key = stateOf(ratio, node)

  return {
    securing,
    secured,
    nodeFactor,
    poolFactor,
    baseNode,
    basePool,
    nodeWeight,
    poolWeight,
    node,
    pool,
    ratio,
    k,
    balance,
    // the securing bond that would balance today's liquidity, and the reverse
    bondAtBalance: secured * balance,
    securedAtBalance: securing / balance,
    state: { key, ...STATES[key] },
  }
}

export const nodeShareAt = (ratio, k) => (ratio <= 1 ? 1 : k / (k + ratio - 1))

// Marks under the spectrum, placed by the nodes' share (0 = all to nodes).
export function spectrumMarks({ k, balance }) {
  const mark = (ratio) => {
    const node = nodeShareAt(ratio, k)
    return { ratio, node, x: 1 - node }
  }
  const middle = { ...mark(balance), balance: true }
  return [
    // a mark too close to the balance point would print over its label
    ...[1, 1.5, 2, 5, 10]
      .map(mark)
      .filter((m) => m.ratio === 1 || Math.abs(m.x - middle.x) > 0.08),
    middle,
  ].sort((a, b) => a.x - b.x)
}

/**
 * Room for deposits before atTVLCap refuses them. With TVLCapBasisPoints unset
 * the cap is the bond of the lowest ⅔ of nodes.
 */
export function depositCapacity({ totalBond, securityBond, vaults, capBps }) {
  const cap = capBps > 0 ? (totalBond * capBps) / MAX_BPS : securityBond
  if (!(cap > 0) || !(vaults >= 0)) return null
  const used = vaults / cap
  return {
    cap,
    used,
    room: Math.max(0, cap - vaults),
    tone: used >= 1 ? 'bad' : used >= 0.9 ? 'warn' : 'good',
  }
}
