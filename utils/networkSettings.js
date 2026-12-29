// Every THORNode setting with the value in force: the constant it ships with,
// or the Mimir value the nodes voted over it.
import { checkOperationalKey, splitMimirKey } from './mimir.js'

const BLOCK_SECONDS = 6

// Units, from the comments in THORNode's constants. A setting that isn't
// covered here shows its plain number.
const names = (text) => new Set(text.trim().split(/\s+/))

const RUNE = names(`
  BONDSLASHBAN CLOUTLIMIT MAXIMUMLIQUIDITYRUNE MAXRUNESUPPLY MINIMUMBONDINRUNE
  MINRUNEFORTCYSTAKEDISTRIBUTION MINRUNEPOOLDEPTH MINTXOUTVOLUMETHRESHOLD
  NATIVETRANSACTIONFEE OUTBOUNDTRANSACTIONFEE PAUSEONSLASHTHRESHOLD
  POLMAXNETWORKDEPOSIT RUNEPOOLMAXRESERVEBACKSTOP STAGEDPOOLCOST
  TARGETOUTBOUNDFEESURPLUSRUNE TNSFEEPERBLOCK TNSREGISTERFEE TXOUTDELAYRATE
`)
const USD = names(`
  MINIMUML1OUTBOUNDFEEUSD NATIVEOUTBOUNDFEEUSD NATIVETRANSACTIONFEEUSD
  PERMITTEDSOLVENCYGAPUSD TNSFEEPERBLOCKUSD TNSREGISTERFEEUSD
`)
const BLOCKS = names(`
  CLOUTRESET DOUBLESIGNMAXAGE JAILTIMEKEYGEN JAILTIMEKEYGENBASE JAILTIMEKEYSIGN
  LOANREPAYMENTMATURITY MAXTRACKMISSINGBLOCK MAXTXOUTOFFSET
  MEMOLESSTXNREUSEDELAY MEMOLESSTXNTTL MISSINGOBSERVATIONHALFLIFE
  OBSERVATIONDELAYFLEXIBILITY PENDINGLIQUIDITYAGELIMIT POOLCYCLE
  SIGNINGTRANSACTIONPERIOD STREAMINGLIMITSWAPMAXAGE STREAMINGSWAPMAXLENGTH
  STREAMINGSWAPMAXLENGTHNATIVE SYNTHYIELDCYCLE TXOUTDELAYMAX
`)
const BPS = names(`
  DERIVEDMINDEPTH DYNAMICMAXANCHORTARGET LENDINGLEVER MAXANCHORSLIP MAXCR MINCR
  MAXSYNTHPERPOOLDEPTH MAXSYNTHSFORSAVERSYIELD NODEOPERATORFEE
  PERMITTEDSOLVENCYGAP POLBUFFER POLMAXPOOLMOVEMENT POLTARGETSYNTHPERPOOLDEPTH
  SLASHPENALTY SLIPMINBPSMAX STREAMINGSWAPMINBPFEE TNSFEEONSALE
`)
const SWITCHES = names(`
  ALLOWWIDEBLAME MANUALSWAPSTOSYNTHDISABLED PENDULUMUSEEFFECTIVESECURITY
  PENDULUMUSEVAULTASSETS STABLERESERVEORACLEPRICING STRICTBONDLIQUIDITYRATIO
  EVMDISABLECONTRACTWHITELIST SOLDURABLENONCE DISABLETSSSIGNERFILTERING
`)

function kindOf(key) {
  // 1 turns these off, whatever their name says
  if (key === 'MINTSYNTHS' || key === 'BURNSYNTHS') return 'reversed'
  if (key === 'NODEPAUSECHAINGLOBAL') return 'until'
  if (key === 'SCHEDULEDMIGRATION' || key.startsWith('ALLOWNOVAULT-'))
    return 'height'
  if (key === 'MINTCYFORTCYSTAKEDISTRIBUTION') return 'tcy'
  if (RUNE.has(key)) return 'rune'
  if (USD.has(key)) return 'usd'
  if (BLOCKS.has(key) || /(BLOCKS|INTERVAL)$/.test(key)) return 'blocks'
  if (BPS.has(key) || /(BPS|BASISPOINTS|BASISPTS)(-|$)/.test(key)) return 'bps'
  if (key === 'BLOCKTIMEMS') return 'ms'
  if (/SECONDS$/.test(key)) return 'seconds'
  if (key === 'VAULTDEFICITGASHALTMAXGASMULTIPLIER') return 'number'
  if (/HALT|^PAUSE|^STOPSOLVENCY|SWAPPAUSE$/.test(key)) return 'halt'
  if (
    SWITCHES.has(key) ||
    /ENABLED$|^ENABLE/.test(key) ||
    /^(POL|TORANCHOR|EVMALLOWANCECHECK)-/.test(key)
  )
    return 'switch'
  return 'number'
}

export const AREAS = [
  { key: 'halts', label: 'Halts and pauses' },
  { key: 'outbound', label: 'Outbounds and signing' },
  { key: 'swaps', label: 'Swaps' },
  { key: 'pools', label: 'Pools and liquidity' },
  { key: 'pol', label: 'POL and RUNEPool' },
  { key: 'nodes', label: 'Nodes and churn' },
  { key: 'slashing', label: 'Slashing and observing' },
  { key: 'income', label: 'Fees and income' },
  { key: 'tcy', label: 'TCY' },
  { key: 'synths', label: 'Synths and lending' },
  { key: 'secured', label: 'Trade and secured assets' },
  { key: 'contracts', label: 'Contracts' },
  { key: 'names', label: 'THORNames and memoless' },
  { key: 'adr', label: 'ADR votes' },
  { key: 'other', label: 'Other' },
]

// First match wins, so the order matters
const AREA_RULES = [
  ['adr', /^ADR\d/],
  [
    'halts',
    /^(HALT|PAUSE(?!ON)|STOPSOLVENCY|SOLVENCYHALT|NODEPAUSE|TCY.*HALT)/,
  ],
  ['halts', /HALT(DEPOSIT|WITHDRAW)$|SWAPPAUSE$/],
  ['pol', /^(POL|RUNEPOOL|STABLERESERVE)/],
  ['tcy', /TCY/],
  ['contracts', /WASM|EVM|EIP712|ETHSECP/],
  ['swaps', /DYNAMICFEE/],
  ['synths', /SYNTH|SAVERS|LOAN|LENDING|^M(IN|AX)CR$/],
  ['secured', /TRADEACCOUNT|SECUREDASSET|ENABLESWITCH/],
  ['names', /^TNS|THORNAME|MEMOLESS/],
  [
    'slashing',
    /SLASH|JAIL|MISS(?!ION)|OBSERV|DOUBLESIGN|BADVALIDATOR|BLAME|ATTESTATION/,
  ],
  [
    'outbound',
    /OUTBOUND(?!FEE)|TXOUT|SIGN(?!IFICANT)|UTXO|CONFIRMATION|CONFMULTIPLIER|SOLVENCY|RESCHEDULE|SOLANCHOR|SOLDURABLE|VAULTDEFICIT/,
  ],
  ['nodes', /CHURN|NODE|BOND|VALIDATOR|VAULT|KEYGEN|ASGARD|MIGRAT|BFT|VERSION/],
  [
    'income',
    /FEE(USD|S|PERBLOCK|MULTIPLIER|SURPLUS)|TRANSACTIONFEE|OUTBOUNDFEE|INCOME|EMISSION|RESERVE|RUNESUPPLY|FUNDADDRESS|PENDULUM|REVSHARE/,
  ],
  ['swaps', /SWAP|SLIP|ANCHOR|CLOUT|AFFILIATE|DERIVED|PRICEFEED/],
  ['pools', /POOL|LIQUIDITY|LUVI|TVL|RAGNAROK/],
]

const areaOf = (key) =>
  AREA_RULES.find(([, pattern]) => pattern.test(key))?.[0] ?? 'other'

const plain = (n, digits = 8) =>
  n.toLocaleString('en-US', { maximumFractionDigits: digits })

// The two largest units: 1d 6h, 20m, 45s
export function shortDuration(seconds) {
  const units = [
    ['y', 31536000],
    ['d', 86400],
    ['h', 3600],
    ['m', 60],
    ['s', 1],
  ]
  let rest = Math.round(seconds)
  const parts = []
  for (const [unit, size] of units) {
    const n = Math.floor(rest / size)
    rest -= n * size
    if (n) parts.push(`${n}${unit}`)
    if (parts.length === 2 || (parts.length && !n)) break
  }
  return parts.join(' ') || '0s'
}

// `{ text, note, alert, quiet }`: `alert` for a halt in force, `quiet` for off
// and zero. `height` is the current block, unknown at first.
export function describeSetting(key, value, height) {
  const n = Number(value)
  if (typeof value === 'boolean') {
    return value ? { text: 'On' } : { text: 'Off', quiet: true }
  }
  if (value === '' || value === null || Number.isNaN(n)) {
    return { text: String(value ?? '') }
  }
  const kind = kindOf(key.toUpperCase())
  const block = (v) => plain(v)

  // negative means unset, or no limit
  if (n < 0) return { text: 'Not set', quiet: true }
  switch (kind) {
    case 'halt':
      if (n === 0) return { text: 'Off', quiet: true }
      if (n === 1) return { text: 'On', alert: true }
      if (height && n > height) return { text: `From block ${block(n)}` }
      return { text: 'On', note: `since block ${block(n)}`, alert: true }
    case 'until':
      if (n === 0) return { text: 'Off', quiet: true }
      if (!height) return { text: `Until block ${block(n)}` }
      return n >= height
        ? { text: 'On', note: `until block ${block(n)}`, alert: true }
        : { text: 'Off', note: `ended at block ${block(n)}`, quiet: true }
    case 'reversed':
      return n > 0 ? { text: 'Disabled', alert: true } : { text: 'Enabled' }
    case 'switch':
      if (n === 0) return { text: 'Off', quiet: true }
      return { text: n === 1 ? 'On' : plain(n) }
    case 'height':
      return n > 1
        ? { text: `Block ${block(n)}` }
        : { text: plain(n), quiet: !n }
  }
  if (n === 0) return { text: '0', quiet: true }
  switch (kind) {
    case 'rune':
      return { text: `${plain(n / 1e8)} RUNE` }
    case 'tcy':
      return { text: `${plain(n / 1e8)} TCY` }
    case 'usd':
      return { text: `$${plain(n / 1e8)}` }
    case 'bps':
      return { text: `${plain(n / 100)}%` }
    case 'blocks':
      return {
        text: `${plain(n)} ${n === 1 ? 'block' : 'blocks'}`,
        note: `~${shortDuration(n * BLOCK_SECONDS)}`,
      }
    case 'ms':
      return { text: `${plain(n)} ms` }
    case 'seconds':
      return { text: `${plain(n)} s` }
  }
  return { text: plain(n) }
}

const same = (a, b) => String(Number(a)) === String(Number(b)) || a === b

// One row per key: { key, area, value, fallback, voted, changed }. `fallback`
// is undefined for a setting that only exists in Mimir.
export function networkSettings(constants, mimir) {
  const defaults = {
    ...constants?.int_64_values,
    ...constants?.bool_values,
    ...constants?.string_values,
  }
  const rows = Object.entries(defaults).map(([key, fallback]) => {
    const vote = mimir?.[key.toUpperCase()]
    // a negative vote hands the setting back to its default
    const voted = vote !== undefined && Number(vote) >= 0
    const value = voted ? vote : fallback
    return {
      key,
      area: areaOf(key.toUpperCase()),
      value,
      fallback,
      voted,
      changed: voted && !same(value, Number(fallback)),
    }
  })
  const known = new Set(Object.keys(defaults).map((k) => k.toUpperCase()))
  for (const [key, value] of Object.entries(mimir ?? {})) {
    if (known.has(key)) continue
    rows.push({
      key,
      area: areaOf(key),
      value,
      fallback: undefined,
      voted: true,
      changed: false,
      // THORNode never reads it, so it does nothing: usually a typo
      wrong: !!checkOperationalKey(key),
    })
  }
  return rows
}

export const SHOWS = {
  all: () => true,
  changed: (row) => row.changed,
  mimir: (row) => row.voted && row.fallback === undefined,
}

export function filterSettings(rows, { show = 'all', area, search } = {}) {
  const term = (search ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '')
  return rows.filter(
    (row) =>
      (SHOWS[show] ?? SHOWS.all)(row) &&
      (!area || row.area === area) &&
      (!term || row.key.toLowerCase().includes(term))
  )
}

const memberLabel = (member) =>
  member
    .replace(/^THORPUB1\w*(\w{4})-(\w+)$/, '$2 vault …$1')
    .replace(/-(0X\w+|TR7\w+)$/, '')
    .replace(/^([A-Z]+)-([A-Z]+)$/, '$1.$2')
    .replace(/^(\w{6})\w{20,}$/, '$1…')

// Areas in order, each with its settings by name. Keys that repeat per chain,
// pool or vault become one entry with `members`.
export function groupSettings(rows) {
  return AREAS.map((area) => {
    const entries = {}
    for (const row of rows) {
      if (row.area !== area.key) continue
      const split =
        row.fallback === undefined && !row.wrong ? splitMimirKey(row.key) : null
      const id = split?.family ?? row.key
      entries[id] ??= { id, members: [] }
      entries[id].members.push(
        split ? { ...row, label: memberLabel(split.member) } : row
      )
    }
    const list = Object.values(entries).map((e) =>
      e.members.length > 1
        ? e
        : // on its own, a key keeps its full name
          { ...e.members[0], id: e.members[0].key, label: undefined }
    )
    list.sort((a, b) => a.id.localeCompare(b.id, 'en', { sensitivity: 'base' }))
    return { ...area, entries: list }
  }).filter((area) => area.entries.length)
}

// What a repeated setting is set to, halts in force first:
// [{ text: '1 On', alert: true }, { text: '12 Off', quiet: true }]
export function memberSummary(members, height) {
  const counts = {}
  for (const { key, value } of members) {
    const { text, alert, quiet } = describeSetting(key, value, height)
    counts[text] ??= { text, alert, quiet, count: 0 }
    counts[text].count++
  }
  const list = Object.values(counts)
  if (list.length === 1) return [{ ...list[0], text: `All ${list[0].text}` }]
  // "1 2 · 1 3" can't be read; only words can be counted
  if (list.some((c) => /^\W*\d/.test(c.text))) {
    return [{ text: `${list.length} different values` }]
  }
  return list
    .sort((a, b) => !!b.alert - !!a.alert || b.count - a.count)
    .map((c) => ({ ...c, text: `${c.count} ${c.text}` }))
}
