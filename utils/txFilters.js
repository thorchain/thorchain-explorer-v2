// Filters of the transactions page. The route query is the only state: these
// functions read it (tabs, chips) and build the next one.
import { actionTypes } from './actionTypes.js'

const PAGING = ['page', 'nextPageToken', 'prevPageToken']
const FILTERS = [
  'type',
  'asset',
  'address',
  'affiliate',
  'txid',
  'txType',
  'fromHeight',
  'toHeight',
  'height',
  'fromTimestamp',
  'timestamp',
]

const group = (key, label, subs) => ({
  key,
  label,
  subs,
  types: [...new Set(subs.flatMap((s) => s.types))],
})

export const TX_GROUPS = [
  group('swaps', 'Swaps', [
    { key: 'l1', label: 'L1', types: ['swap'], asset: 'native' },
    { key: 'trade', label: 'Trade', types: ['swap'], asset: 'trade' },
    { key: 'secure', label: 'Secure', types: ['secure'] },
    { key: 'limit', label: 'Limit', types: ['limitSwap'] },
  ]),
  group('liquidity', 'Liquidity', [
    { key: 'lp', label: 'LP / Savers', types: ['addLiquidity', 'withdraw'] },
    // Separate, because the API times out on the two types together
    {
      key: 'runepoolDeposit',
      label: 'RUNEPool deposit',
      types: ['runePoolDeposit'],
    },
    {
      key: 'runepoolWithdraw',
      label: 'RUNEPool withdraw',
      types: ['runePoolWithdraw'],
    },
  ]),
  group('transfers', 'Transfers', [
    { key: 'send', label: 'Send', types: ['send'] },
    { key: 'refund', label: 'Refund', types: ['refund'] },
    { key: 'switch', label: 'Switch', types: ['switch'] },
  ]),
  group('contract', 'Contract', [
    { key: 'contract', label: 'Contract', types: ['contract'] },
  ]),
  group('tcy', 'TCY', [
    {
      key: 'tcy',
      label: 'TCY',
      types: ['tcyClaim', 'tcyStake', 'tcyUnstake'],
    },
  ]),
]

// Every action type the API accepts
export const ACTION_TYPES = {
  swap: 'Swap',
  limitSwap: 'Limit swap',
  limitSwapMod: 'Limit swap change',
  secure: 'Secure',
  trade: 'Trade account',
  addLiquidity: 'Add liquidity',
  withdraw: 'Withdraw liquidity',
  runePoolDeposit: 'RUNEPool deposit',
  runePoolWithdraw: 'RUNEPool withdraw',
  donate: 'Donate',
  send: 'Send',
  refund: 'Refund',
  switch: 'Switch',
  contract: 'Contract',
  tcyClaim: 'TCY claim',
  tcyStake: 'TCY stake',
  tcyUnstake: 'TCY unstake',
  thorname: 'THORName',
  affiliateCollectorSettlement: 'Affiliate settlement',
  bond: 'Bond',
  unbond: 'Unbond',
  rebond: 'Rebond',
  bondYield: 'Bond yield',
  operatorRotate: 'Operator rotate',
  leave: 'Leave',
  mimir: 'Mimir',
  toggleMaintenance: 'Maintenance',
  setVersion: 'Set version',
  setIPAddress: 'Set IP address',
  reserve: 'Reserve',
}

export const TX_TYPES = {
  swap: 'Swap',
  limitOrder: 'Limit order',
  add: 'Add',
  withdraw: 'Withdraw',
  donate: 'Donate',
  outbound: 'Outbound',
  refund: 'Refund',
  switch: 'Switch',
  thorname: 'THORName',
  bond: 'Bond',
  unbond: 'Unbond',
  leave: 'Leave',
  loanOpen: 'Loan open',
  loanRepayment: 'Loan repayment',
  reserve: 'Reserve',
  migrate: 'Migrate',
  consolidate: 'Consolidate',
  ragnarok: 'Ragnarok',
  yggdrasilFund: 'Yggdrasil fund',
  yggdrasilReturn: 'Yggdrasil return',
  noOp: 'No-op',
  unknown: 'Unknown',
}

export const ASSET_KINDS = { native: 'Native', trade: 'Trade', synth: 'Synth' }

const sameTypes = (a, b) =>
  a.length === b.length && a.every((type) => b.includes(type))

const without = (query, keys) =>
  Object.fromEntries(Object.entries(query).filter(([k]) => !keys.includes(k)))

const list = (value) =>
  String(value ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)

/** The query without any filter or paging, e.g. to start a new set. */
export const clearFilters = (query) => without(query, [...FILTERS, ...PAGING])

/**
 * @returns {{ group: string|null, sub: string|null }} `sub` is 'all' for the
 *   whole group; null values mean no tab or chip matches the types.
 */
export function activeTab(query) {
  const types = actionTypes(query.type)
  if (!types.length) return { group: 'all', sub: null }
  const tab = TX_GROUPS.find((g) => types.every((t) => g.types.includes(t)))
  if (!tab) return { group: null, sub: null }
  if (tab.subs.length > 1 && sameTypes(types, tab.types)) {
    return { group: tab.key, sub: 'all' }
  }
  const sub = tab.subs.find(
    (s) => sameTypes(types, s.types) && (!s.asset || s.asset === query.asset)
  )
  return { group: tab.key, sub: sub?.key ?? null }
}

const findSub = ({ group: key, sub }) =>
  TX_GROUPS.find((g) => g.key === key)?.subs.find((s) => s.key === sub)

export function selectTab(query, groupKey, subKey = 'all') {
  const next = without(query, [...PAGING, 'type', 'txid'])
  // L1 and Trade set the asset, so leaving them takes it away again
  const previous = findSub(activeTab(query))
  if (previous?.asset) delete next.asset
  const tab = TX_GROUPS.find((g) => g.key === groupKey)
  if (!tab) return next
  const sub = tab.subs.find((s) => s.key === subKey)
  next.type = (sub ?? tab).types.join(',')
  if (sub?.asset) next.asset = sub.asset
  return next
}

export function setAsset(query, asset) {
  const next = without(query, [...PAGING, 'asset'])
  return asset ? { ...next, asset } : next
}

// One-click filters above the transactions of an address
export const QUICK_FILTERS = [
  { key: 'all', label: 'All', types: [] },
  { key: 'swap', label: 'Swaps', types: ['swap'] },
  { key: 'lp', label: 'LP', types: ['addLiquidity', 'withdraw'] },
  { key: 'bond', label: 'Bond', types: ['bond', 'unbond'] },
  { key: 'send', label: 'Transfers', types: ['send'] },
  { key: 'trade', label: 'Trade', types: ['swap'], asset: 'trade' },
  { key: 'limit', label: 'Limit', types: ['limitSwap'] },
]

/** @returns {string|null} null when the types match none of them */
export function activeQuickFilter(query) {
  const types = actionTypes(query.type)
  const matches = QUICK_FILTERS.filter(
    (f) => sameTypes(types, f.types) && (!f.asset || f.asset === query.asset)
  )
  return (matches.find((f) => f.asset) ?? matches[0])?.key ?? null
}

export function selectQuickFilter(query, key) {
  const next = without(query, [...PAGING, 'type'])
  // Trade sets the asset, so leaving it takes it away again
  if (activeQuickFilter(query) === 'trade') delete next.asset
  const { types, asset } = QUICK_FILTERS.find((f) => f.key === key)
  if (types.length) next.type = types.join(',')
  if (asset) next.asset = asset
  return next
}

export const DATE_PRESETS = [
  { days: 0, label: 'Today' },
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
  { days: 365, label: 'Last 365 days' },
]

/** Start of the day `days` ago, in local time as in the date pickers. */
export function daysAgo(days, now = Date.now()) {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  return date.setDate(date.getDate() - days)
}

/** @param {number|null} [from], [to] - starts of days in ms, `to` included */
export function setDates(query, from, to) {
  // Dates and blocks are two ways to give one range
  const next = without(query, [
    ...PAGING,
    'fromHeight',
    'toHeight',
    'height',
    'fromTimestamp',
    'timestamp',
  ])
  if (from) next.fromTimestamp = String(from / 1000)
  if (to) next.timestamp = String(daysAgo(-1, to) / 1000 - 1)
  return next
}

/** What the date button shows; no label without dates. */
export function activeDates(query, now = Date.now()) {
  const preset =
    query.fromTimestamp &&
    !query.timestamp &&
    DATE_PRESETS.find(
      (p) => daysAgo(p.days, now) / 1000 === +query.fromTimestamp
    )
  if (preset) return preset
  const dates = appliedFilters(query).find((f) => f.name === 'Dates')
  return { days: null, label: dates?.value ?? '' }
}

function typeLabel(query) {
  const active = activeTab(query)
  const tab = TX_GROUPS.find((g) => g.key === active.group)
  if (tab && active.sub) {
    if (active.sub === 'all' || tab.subs.length === 1) return tab.label
    return `${tab.label} › ${findSub(active).label}`
  }
  const labels = actionTypes(query.type).map((t) => ACTION_TYPES[t] ?? t)
  return labels.length > 2 ? `${labels.length} types` : labels.join(', ')
}

const shorten = (value) =>
  value.length > 16 ? `${value.slice(0, 6)}…${value.slice(-6)}` : value

const names = (value, labels = {}) =>
  list(value)
    .map((v) => labels[v] ?? shorten(v))
    .join(', ')

function range(from, to, format) {
  if (from && to) return `${format(from)} – ${format(to)}`
  return from ? `from ${format(from)}` : `up to ${format(to)}`
}

/** One entry per applied filter: `keys` are the query keys it covers. */
export function appliedFilters(query) {
  const block = (v) => Number(v).toLocaleString('en-US')
  const day = (v) =>
    new Date(v * 1000).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  const toHeight = query.toHeight ?? query.height
  const has = (...keys) => keys.some((k) => query[k])
  return [
    has('type') && { name: 'Type', value: typeLabel(query), keys: ['type'] },
    has('asset') && {
      name: 'Asset',
      value: names(query.asset, ASSET_KINDS),
      keys: ['asset'],
    },
    has('txid') && {
      name: 'Tx hash',
      value: names(query.txid),
      keys: ['txid'],
    },
    has('address') && {
      name: 'Address',
      value: names(query.address),
      keys: ['address'],
    },
    has('affiliate') && {
      name: 'Affiliate',
      value: names(query.affiliate),
      keys: ['affiliate'],
    },
    has('txType') && {
      name: 'Tx type',
      value: names(query.txType, TX_TYPES),
      keys: ['txType'],
    },
    has('fromHeight', 'toHeight', 'height') && {
      name: 'Blocks',
      value: range(query.fromHeight, toHeight, block),
      keys: ['fromHeight', 'toHeight', 'height'],
    },
    has('fromTimestamp', 'timestamp') && {
      name: 'Dates',
      value: range(query.fromTimestamp, query.timestamp, day),
      keys: ['fromTimestamp', 'timestamp'],
    },
  ].filter(Boolean)
}

export const removeFilter = (query, filter) =>
  without(query, [...PAGING, ...filter.keys])

/** Adds what was typed in the search box to the filters. */
export function searchFilter(query, text) {
  const value = text.trim()
  if (!value) return query
  // A hash names one transaction, which other filters could only hide
  if (/^(0x)?[0-9a-f]{64}$/i.test(value)) {
    const txid = value.replace(/^0x/i, '').toUpperCase()
    return { ...clearFilters(query), txid }
  }
  const next = without(query, [...PAGING, 'txid'])
  if (/^[a-z0-9]+[./~-][a-z0-9.-]+$/i.test(value)) {
    return { ...next, asset: value }
  }
  // Affiliates are THORNames, much shorter than an address of any chain
  if (value.length >= 25) return { ...next, address: value }
  return { ...next, affiliate: value }
}

/** The part of the route query the actions API takes. */
export function actionsParams(query) {
  const params = {}
  for (const key of [...FILTERS, 'nextPageToken', 'prevPageToken']) {
    if (query[key]) params[key] = query[key]
  }
  if (params.type) params.type = actionTypes(params.type).join(',')
  // The API has no toHeight: `height` is the upper bound, itself not included
  if (params.toHeight) {
    params.height = Number(params.toHeight) + 1
    delete params.toHeight
  }
  return params
}
