// Rujira runs as CosmWasm contracts on THORChain, which nodes can halt through
// Mimir: everything (HALTWASMGLOBAL), everything from one deployer, one code
// (HALTWASMCS-<base32 checksum>) or one contract (HALTWASMCONTRACT-<last six
// characters of its address>).

// Contracts that have such a key. There is no lookup by address ending, so a
// contract missing here is shown by its ending.
const CONTRACT_NAMES = {
  '27DUYT': 'Ghost credit',
  JY3TQX: 'bRUNE',
  PTRU2G: 'bRUNE staking',
  YEVLEC: 'bRUNE/RUNE trading',
  D5A6R5: 'Liquidy swap router',
}
// Named above, but another app on the same chain
const OTHER_APPS = new Set(['D5A6R5'])

const CODE = 'HALTWASMCS-'
const CONTRACT = 'HALTWASMCONTRACT-'
const DEPLOYER = 'HALTWASMDEPLOYER-'

const isRujiraLabel = (label) => /ruji|levana|nami-index/i.test(label ?? '')

// Halts hold the block they start at (1 = effective immediately)
const isActive = (value, height) => +value > 0 && (!height || +value <= height)

const activeKeys = (mimir, prefix, height) =>
  Object.keys(mimir ?? {})
    .filter((k) => k.startsWith(prefix) && isActive(mimir[k], height))
    .sort()

// Hex checksum, as the wasm API spells it, from a HALTWASMCS key
export function codeChecksum(key) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const c of key.slice(CODE.length).toUpperCase()) {
    const i = alphabet.indexOf(c)
    if (i < 0) return undefined
    bits += i.toString(2).padStart(5, '0')
  }
  const bytes = bits.match(/.{8}/g) ?? []
  return bytes.map((b) => parseInt(b, 2).toString(16).padStart(2, '0')).join('')
}

export const haltedCodes = (mimir, height) =>
  activeKeys(mimir, CODE, height).map(codeChecksum).filter(Boolean)

// `codes` maps a halted checksum to { contracts, label }: how many contracts
// run that code and what the first is called. A halted code nothing runs on is
// a retired version and stops nothing.
export function rujiraStatus({ mimir, height, codes = {} }) {
  if (!mimir) return null

  const paused = []
  let others = 0
  let retired = 0
  let unchecked = 0

  for (const key of activeKeys(mimir, CONTRACT, height)) {
    const id = key.slice(CONTRACT.length)
    if (OTHER_APPS.has(id)) others++
    else paused.push(CONTRACT_NAMES[id] ?? `Contract …${id.toLowerCase()}`)
  }
  for (const checksum of haltedCodes(mimir, height)) {
    const code = codes[checksum]
    if (!code) unchecked++
    else if (!code.contracts) retired++
    else if (isRujiraLabel(code.label))
      paused.push(
        code.contracts > 1
          ? `${code.label} and ${code.contracts - 1} more`
          : code.label
      )
    else others++
  }
  for (const key of activeKeys(mimir, DEPLOYER, height)) {
    paused.push(
      `Deployer …${key.slice(DEPLOYER.length).slice(-6).toLowerCase()}`
    )
  }

  // Rujira trades secured assets, so these stop funds going in or out
  const secured = (action) =>
    activeKeys(mimir, `HALTSECURED${action}-`, height).map((k) =>
      k.slice(k.indexOf('-') + 1)
    )
  const allSecured = isActive(mimir.HALTSECUREDGLOBAL, height)
  const deposits = allSecured ? ['all chains'] : secured('DEPOSIT')
  const withdrawals = allSecured ? ['all chains'] : secured('WITHDRAW')

  const halted = isActive(mimir.HALTWASMGLOBAL, height)
  let label = 'Operational'
  let tone = 'good'
  if (halted) {
    label = 'Halted'
    tone = 'bad'
  } else if (paused.length || deposits.length || withdrawals.length) {
    label = 'Partly halted'
    tone = 'warn'
  } else if (unchecked) {
    label = 'Unknown'
    tone = 'dim'
  }
  return {
    label,
    tone,
    halted,
    paused,
    deposits,
    withdrawals,
    others,
    retired,
    unchecked,
  }
}
