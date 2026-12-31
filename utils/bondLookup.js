// Bond tracker lookup page (/bond): what was typed, who bonds where, the churn
// state, and the "Recently viewed" list kept in this browser.

const E8 = 1e8
const BECH32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'

// ---- Input ----------------------------------------------------------------

function polymod(values) {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
  let chk = 1
  for (const v of values) {
    const top = chk >>> 25
    chk = ((chk & 0x1ffffff) << 5) ^ v
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= GEN[i]
  }
  return chk >>> 0
}

function checksumOk(address) {
  const split = address.lastIndexOf('1')
  const codes = [...address.slice(0, split)].map((c) => c.charCodeAt(0))
  const data = [...address.slice(split + 1)].map((c) => BECH32.indexOf(c))
  if (data.includes(-1)) return false
  return (
    polymod([
      ...codes.map((c) => c >> 5),
      0,
      ...codes.map((c) => c & 31),
      ...data,
    ]) === 1
  )
}

// address prefix per network: thor1…, sthor1…, cthor1…
const PREFIXES = { mainnet: 'thor', stagenet: 'sthor', chainnet: 'cthor' }
export const addressPrefix = (network) =>
  (PREFIXES[network] ?? PREFIXES.mainnet) + '1'

// data part: 38 characters for a wallet, 58 for a smart contract
const WALLET = 38
const CONTRACT = 58

export function isContractAddress(address) {
  return (address?.length ?? 0) - address?.indexOf('1') - 1 === CONTRACT
}

/**
 * Sort out what was typed.
 * type: 'empty' | 'address' | 'name' | 'invalid'; `value` is trimmed and lower
 * case. `reason` is 'checksum' for an address of the right length with a typo.
 */
export function parseLookup(input, network = 'mainnet') {
  const value = (input ?? '').trim().toLowerCase()
  if (!value) return { type: 'empty', value }

  const prefix = addressPrefix(network)
  if (value.startsWith(prefix)) {
    const length = value.length - prefix.length
    if (length !== WALLET && length !== CONTRACT)
      return { type: 'invalid', value, reason: 'format' }
    return checksumOk(value)
      ? { type: 'address', value }
      : { type: 'invalid', value, reason: 'checksum' }
  }
  // THORNode's rule for names
  if (/^[a-z0-9+_-]{1,30}$/.test(value)) return { type: 'name', value }
  return { type: 'invalid', value, reason: 'format' }
}

export function thorAlias(thorname) {
  return thorname?.aliases?.find((a) => a.chain === 'THOR')?.address ?? null
}

// THORNode answers an unknown name with an error status, so only its message
// tells that apart from the node being unreachable.
export function isUnknownName(error) {
  return /THORName doesn't exist/i.test(error?.response?.data?.message ?? '')
}

// ---- Bonds ----------------------------------------------------------------

const providersOf = (node) => node?.bond_providers?.providers ?? []

export function isNodeAddress(nodes, address) {
  return (nodes ?? []).some((n) => n.node_address === address)
}

/**
 * The nodes one address bonds to or operates, or null when there are none.
 * `nodes` counts those with a bond; an operator without any bond of its own
 * gets the nodes it runs.
 */
export function addressBonds(nodes, address) {
  let bond = 0
  let bonded = 0
  let operated = 0
  let listed = false
  for (const n of nodes ?? []) {
    const provider = providersOf(n).find((p) => p.bond_address === address)
    if (provider) {
      listed = true
      bond += Number(provider.bond) / E8
      if (Number(provider.bond) > 0) bonded++
    }
    if (address && n.node_operator_address === address) {
      listed = true
      operated++
    }
  }
  return listed ? { bond, nodes: bonded || operated } : null
}

/** Network-wide figures and the largest providers. */
export function bondOverview(nodes, top = 6) {
  if (!nodes?.length) return null
  const byProvider = new Map()
  let totalBond = 0
  let active = 0
  let standby = 0
  for (const n of nodes) {
    if (n.status === 'Active') {
      active++
      totalBond += Number(n.total_bond) / E8
    } else if (n.status === 'Standby') standby++
    for (const p of providersOf(n)) {
      const bond = Number(p.bond) / E8
      if (!(bond > 0)) continue
      const row = byProvider.get(p.bond_address) ?? {
        address: p.bond_address,
        contract: isContractAddress(p.bond_address),
        bond: 0,
        nodes: 0,
      }
      row.bond += bond
      row.nodes++
      byProvider.set(p.bond_address, row)
    }
  }
  return {
    totalBond,
    active,
    standby,
    providers: byProvider.size,
    largest: [...byProvider.values()]
      .sort((a, b) => b.bond - a.bond)
      .slice(0, top),
  }
}

// ---- Churn ----------------------------------------------------------------

const BLOCK_MS = 6000

/**
 * @param {object} mimir THORNode mimir
 * @param {object[]} churns Midgard churns, { height, date (ns) }
 * @param {number} height current block
 * @returns {{ state: 'paused'|'overdue'|'scheduled', since, nextMs }|null}
 *   since: time of the last churn (ms); nextMs: time left until the next one
 */
export function churnStatus({ mimir, churns, height, blockMs = BLOCK_MS }) {
  if (!mimir) return null
  const last = (churns ?? []).reduce(
    (a, c) => (Number(c.height) > Number(a?.height ?? 0) ? c : a),
    null
  )
  const since = last ? Number(last.date) / 1e6 : null
  if (Number(mimir.HALTCHURNING) > 0)
    return { state: 'paused', since, nextMs: null }

  const interval = Number(mimir.CHURNINTERVAL) || 43200
  if (!last || !height) return null
  const left = Number(last.height) + interval - height
  return left > 0
    ? { state: 'scheduled', since, nextMs: left * blockMs }
    : { state: 'overdue', since, nextMs: null }
}

// ---- Formatting -----------------------------------------------------------

/** 5648687 -> "5.65M", 120000 -> "120K", 950 -> "950" */
export function compactRune(v) {
  if (v == null || !Number.isFinite(v)) return '—'
  // 999,950 and up would round to "1,000K"
  if (v >= 999950) return `${(v / 1e6).toFixed(2)}M`
  if (v >= 1000) return `${+(v / 1e3).toFixed(1)}K`
  return `${Math.round(v)}`
}

/** "14d 12h", "5h 20m", "12m" */
export function spanLabel(ms) {
  const m = Math.max(0, Math.floor(ms / 60000))
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  if (d) return h ? `${d}d ${h}h` : `${d}d`
  if (h) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`
  return `${m}m`
}

/** "just now", "2 min ago", "3 hours ago", "yesterday", "3 days ago" */
export function viewedLabel(at, now = Date.now()) {
  const min = Math.floor((now - at) / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const h = Math.floor(min / 60)
  if (h < 24) return h === 1 ? '1 hour ago' : `${h} hours ago`
  const d = Math.floor(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

// ---- Recently viewed ------------------------------------------------------

export const RECENT_KEY = 'bondRecent'
export const RECENT_MAX = 6

const store = (storage) =>
  storage ?? (typeof window === 'undefined' ? null : window.localStorage)

// Storage can be blocked or hold anything: every failure is an empty list.
export function readRecent(storage) {
  try {
    const list = JSON.parse(store(storage)?.getItem(RECENT_KEY) ?? '[]')
    if (!Array.isArray(list)) return []
    return list
      .filter(
        (r) =>
          r &&
          typeof r.q === 'string' &&
          typeof r.address === 'string' &&
          Number.isFinite(r.viewedAt)
      )
      .slice(0, RECENT_MAX)
  } catch {
    return []
  }
}

function writeRecent(list, storage) {
  try {
    if (list.length) store(storage)?.setItem(RECENT_KEY, JSON.stringify(list))
    else store(storage)?.removeItem(RECENT_KEY)
  } catch {
    // private mode or storage full: the list just isn't kept
  }
  return list
}

/**
 * Put an address first in the list. Without `q` (the portfolio page only knows
 * the address), a THORName it was looked up by is kept.
 */
export function rememberBond({ q, address, bond, nodes }, storage) {
  const list = readRecent(storage)
  const known = list.find((r) => r.address === address)
  return writeRecent(
    [
      {
        q: q ?? known?.q ?? address,
        address,
        bondRune: bond,
        nodes,
        viewedAt: Date.now(),
      },
      ...list.filter((r) => r.address !== address),
    ].slice(0, RECENT_MAX),
    storage
  )
}

export function forgetBond(address, storage) {
  return writeRecent(
    readRecent(storage).filter((r) => r.address !== address),
    storage
  )
}

export function clearRecent(storage) {
  return writeRecent([], storage)
}
