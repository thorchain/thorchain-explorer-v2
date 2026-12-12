// Mirrors THORNode's halt checks (x/thorchain/keeper/v1/keeper_halt.go, the LP
// handlers and bifrost's CheckSigningHalt). A chain halt stops scanning,
// trading and LP actions, but signing only has its own HALTSIGNING keys.

export const HALT_FIELDS = [
  { label: 'Scanning', field: 'scanning' },
  { label: 'Trading', field: 'trading' },
  { label: 'LP', field: 'lp' },
  { label: 'Signing', field: 'signing' },
]

const OK = { status: 'ok', reason: '' }

const halted = (reason) => ({ status: 'halted', reason })

// `Halt` keys hold the block they start at (1 = effective immediately).
// Without a known height a set key is assumed to be active.
const checkHaltKey = (mimir, key, height) => {
  const value = +(mimir[key] ?? 0)
  if (!(value > 0)) return OK
  if (height && value > height) {
    return {
      status: 'scheduled',
      reason: `${key} starts at block ${value}`,
      startsAt: value,
    }
  }
  return halted(value > 1 ? `${key} since block ${value}` : key)
}

// NodePauseChainGlobal is the opposite: it is active *until* its block, so it
// can't be judged without a height.
const checkNodePause = (mimir, height) => {
  const value = +(mimir.NODEPAUSECHAINGLOBAL ?? 0)
  return height && value >= height
    ? halted(`NODEPAUSECHAINGLOBAL until block ${value}`)
    : OK
}

// An active halt wins, then the earliest scheduled one.
const worst = (checks) =>
  checks.find((c) => c.status === 'halted') ??
  checks
    .filter((c) => c.status === 'scheduled')
    .sort((a, b) => a.startsAt - b.startsAt)[0] ??
  checks.find((c) => c.status === 'unknown') ??
  OK

// `inbound` is a THORNode /inbound_addresses entry. Its flags are THORNode's
// own verdict on trading and LP: they also cover ragnarok, and are all that is
// left when mimir could not be loaded.
export function chainHalts(inbound, mimir, height) {
  const chain = inbound.chain.toUpperCase()
  const currentHeight = +height || 0

  const flags = {
    trading: inbound.global_trading_paused || inbound.chain_trading_paused,
    lp: inbound.chain_lp_actions_paused,
  }
  const flagCheck = (flag) =>
    flag ? halted('Reported as paused by THORNode') : OK

  if (!mimir) {
    const unknown = { status: 'unknown', reason: 'Mimir is unavailable' }
    return {
      scanning: unknown,
      trading: flagCheck(flags.trading),
      lp: flagCheck(flags.lp),
      signing: unknown,
    }
  }

  const check = (key) => checkHaltKey(mimir, key, currentHeight)
  const chainChecks = [
    check('HALTCHAINGLOBAL'),
    checkNodePause(mimir, currentHeight),
    check(`HALT${chain}CHAIN`),
    check(`SOLVENCYHALT${chain}CHAIN`),
  ]

  return {
    scanning: worst(chainChecks),
    trading: worst([
      ...chainChecks,
      check('HALTTRADING'),
      check(`HALT${chain}TRADING`),
      flagCheck(flags.trading),
    ]),
    lp: worst([
      ...chainChecks,
      check('PAUSELP'),
      check(`PAUSELP${chain}`),
      flagCheck(flags.lp),
    ]),
    signing: worst([check('HALTSIGNING'), check(`HALTSIGNING${chain}`)]),
  }
}

// Overall status from a list of chainHalts() results.
export function networkHaltStatus(chains) {
  const has = (status, fields) =>
    chains.some((c) => fields.some((f) => c[f].status === status))

  if (has('halted', ['scanning', 'trading', 'signing'])) return 'Degraded'
  // LP pauses don't stop the chain from operating: they only limit it
  if (has('halted', ['lp'])) return 'Limited'
  if (has('unknown', ['scanning', 'signing'])) return 'Unknown'
  return 'All Operational'
}
