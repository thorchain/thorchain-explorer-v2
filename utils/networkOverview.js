// Logic behind the /network page, kept out of the .vue file so it can be tested.
import { isOperationalMimir, isVoteWithdrawal } from './mimir.js'

export const SECONDS_PER_BLOCK = 6
// THORNode's SigningTransactionPeriod: an outbound unsigned for longer is late.
export const LATE_AFTER_BLOCKS = 300

// THORNode constants, used when Mimir doesn't override them.
const DEFAULT_CHURN_INTERVAL = 43200
const DEFAULT_MIGRATE_ROUNDS = 5
const DEFAULT_MIGRATION_INTERVAL = 360

const MAX_RUNE = 500_000_000

const list = (items) =>
  items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

const chainOf = (asset) => asset.split('.')[0].toUpperCase()

// "10d 20h", "2h 4m", "5m"
export function shortDuration(seconds) {
  if (seconds === undefined || seconds === null || !(seconds >= 0)) return '-'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d) return h ? `${d}d ${h}h` : `${d}d`
  if (h) return m ? `${h}h ${m}m` : `${h}h`
  return m ? `${m}m` : '<1m'
}

export const blocksDuration = (blocks) =>
  shortDuration(blocks * SECONDS_PER_BLOCK)

// 1e8 base units as a plain decimal: never exponent notation (994 -> 0.00000994)
export function baseToDecimal(amount) {
  if (amount === undefined || amount === null || amount === '') return '-'
  const n = Number(amount)
  if (!Number.isFinite(n)) return '-'
  return (n / 1e8).toFixed(8).replace(/\.?0+$/, '')
}

// ---------------------------------------------------------------------------
// Chains
// ---------------------------------------------------------------------------

// Available pools of a chain whose LP deposits are paused one asset at a time.
export function pausedDepositAssets(chain, mimir, pools) {
  if (!mimir || !pools) return []
  return pools
    .filter(
      (p) =>
        chainOf(p.asset) === chain.toUpperCase() &&
        p.status?.toLowerCase() === 'available' &&
        +(
          mimir[`PAUSELPDEPOSIT-${p.asset.replace('.', '-').toUpperCase()}`] ??
          0
        ) > 0
    )
    .map((p) => p.asset)
}

const FUNCTIONS = ['scanning', 'trading', 'lp', 'signing']
const FUNCTION_NAMES = {
  scanning: 'scanning',
  trading: 'trading',
  lp: 'LP',
  signing: 'signing',
}

// Overall state of a chain. `halts` is a chainHalts() result.
export function chainState(halts, pausedAssets = []) {
  const withStatus = (status) =>
    FUNCTIONS.filter((f) => halts[f].status === status)
  const halted = withStatus('halted')

  if (halted.length === FUNCTIONS.length)
    return { label: 'Halted', tone: 'bad', rank: 0 }
  if (halted.some((f) => f !== 'lp'))
    return { label: 'Partly halted', tone: 'bad', rank: 1 }
  if (halted.length) return { label: 'LP paused', tone: 'warn', rank: 2 }
  if (withStatus('scheduled').length)
    return { label: 'Halt scheduled', tone: 'warn', rank: 3 }
  if (pausedAssets.length) return { label: 'LP limited', tone: 'warn', rank: 4 }
  if (withStatus('unknown').length)
    return { label: 'Unknown', tone: 'dim', rank: 5 }
  return { label: 'Operational', tone: 'good', rank: 6 }
}

// Uses the words of the table's status pills
function bannerTitle(full, halted, lpOnly) {
  const partly = halted - full
  if (full && partly) {
    return `${plural(full, 'chain')} halted, ${partly} partly halted`
  }
  if (full) return `${plural(full, 'chain')} halted`
  if (partly) return `${plural(partly, 'chain')} partly halted`
  return `LP limited on ${plural(lpOnly, 'chain')}`
}

// Effective bond over pooled RUNE: below 1 the pools hold more than the bond
// that secures them.
export function securityMargin(bond, pooled) {
  if (!(bond > 0) || !(pooled > 0)) return null
  const ratio = bond / pooled
  // judged as displayed, so 1.10 never reads as low
  const shown = Math.round(ratio * 100) / 100
  const tone = shown < 1 ? 'bad' : shown < 1.1 ? 'warn' : ''
  return { text: `${shown.toFixed(2)}×`, tone, word: tone && 'low' }
}

// Every external asset in the Asgard vaults, valued in RUNE by THORNode. It is
// more than the pools hold: trade and secured assets and the unswapped part of
// swaps in progress sit in the vaults too. Not part of the RUNE supply.
export function vaultAssets(thorNetwork, pooled) {
  const value = +thorNetwork?.vaults_liquidity_rune / 1e8
  if (!(value > 0)) return null
  return {
    value,
    timesPooled: pooled > 0 ? `${(value / pooled).toFixed(1)}×` : null,
  }
}

// What the vault assets back, in RUNE. The rest is what is left over (mostly
// queued outbounds), so one missing list makes it wrong.
// `total`: vaultAssets().value; `trade` and `secured`: [{ asset, depth }];
// `streams`: THORNode's streaming swaps
export function vaultBreakdown({ total, pools, trade, secured, streams }) {
  if (!(total > 0) || !pools?.length || !trade || !secured || !streams) {
    return null
  }
  const prices = Object.fromEntries(pools.map((p) => [p.asset, +p.assetPrice]))
  // BTC~BTC and BTC-BTC are priced by the BTC.BTC pool
  const worth = (list) =>
    list.reduce((sum, { asset, depth }) => {
      const price = prices[asset.replace(/[~-]/, '.')] || 0
      return sum + (depth / 1e8) * price
    }, 0)
  // Coins received but not swapped yet, and swapped but not paid out yet. Only
  // L1 assets: trade and secured ones are counted above, THOR.* is not in vaults
  const l1Worth = (asset, amount) =>
    /^(?!THOR\.)[A-Z0-9]+\./.test(asset)
      ? (amount / 1e8) * (prices[asset] || 0)
      : 0
  const streaming = streams.reduce(
    (sum, s) =>
      sum +
      l1Worth(s.source_asset, s.deposit - (s.in || 0)) +
      l1Worth(s.target_asset, s.out || 0),
    0
  )
  const parts = [
    {
      key: 'pools',
      name: 'Pool assets',
      // a pool holds equal value on both sides; THOR.* assets are not in vaults
      value: pools
        .filter((p) => !p.asset.startsWith('THOR.'))
        .reduce((sum, p) => sum + +p.runeDepth / 1e8, 0),
    },
    { key: 'trade', name: 'Backing trade assets', value: worth(trade) },
    { key: 'secured', name: 'Backing secured assets', value: worth(secured) },
    { key: 'streaming', name: 'Streaming swaps', value: streaming },
  ]
  parts.sort((a, b) => b.value - a.value)
  const rest = total - parts.reduce((sum, p) => sum + p.value, 0)
  if (!(rest >= 0)) return null
  parts.push({ key: 'rest', name: 'Outbounds and other', value: rest })
  return parts.map((p) => ({ ...p, share: p.value / total }))
}

// What is paused on each chain, in a line, and how many have nothing paused,
// scheduled or unknown. `chains`: [{ chain, halts }]
export function pausedSummary(chains, max = 3) {
  const paused = chains
    .map(({ chain, halts }) => {
      const fns = FUNCTIONS.filter((f) => halts[f].status === 'halted')
      const names =
        fns.length === FUNCTIONS.length
          ? 'fully'
          : list(fns.map((f) => FUNCTION_NAMES[f]))
      return { chain, count: fns.length, text: `${names} paused` }
    })
    .filter((c) => c.count)
  return {
    paused: paused.slice(0, max).map(({ chain, text }) => ({ chain, text })),
    more: Math.max(0, paused.length - max),
    available: chains.filter((c) =>
      FUNCTIONS.every((f) => c.halts[f].status === 'ok')
    ).length,
  }
}

// The summary above the page, or null when nothing is paused.
// `chains`: [{ name, halts, pausedAssets }]
export function haltBanner(chains) {
  const haltedFns = (c) =>
    FUNCTIONS.filter((f) => c.halts[f].status === 'halted')
  const halted = chains.filter((c) => haltedFns(c).some((f) => f !== 'lp'))
  const lpOnly = chains.filter(
    (c) =>
      !halted.includes(c) && (haltedFns(c).length || c.pausedAssets.length > 0)
  )
  if (!halted.length && !lpOnly.length) return null

  const sentences = halted.slice(0, 3).map((c) => {
    const fns = haltedFns(c)
    if (fns.length === FUNCTIONS.length) return `${c.name} is fully halted.`
    const names = list(fns.map((f) => FUNCTION_NAMES[f]))
    return `${c.name} ${names} ${fns.length > 1 ? 'are' : 'is'} halted.`
  })
  if (halted.length > 3) {
    sentences.push(`${plural(halted.length - 3, 'more chain')} also halted.`)
  }

  const lpHalted = lpOnly.filter((c) => haltedFns(c).length)
  if (lpHalted.length) {
    sentences.push(
      `All LP actions are paused on ${plural(lpHalted.length, 'chain')}.`
    )
  }
  const limited = chains.filter(
    (c) => c.pausedAssets.length && c.halts.lp.status !== 'halted'
  ).length
  if (limited) {
    sentences.push(
      `LP deposits are paused for some assets on ${plural(limited, 'chain')}.`
    )
  }

  return {
    tone: halted.length ? 'bad' : 'warn',
    title: bannerTitle(
      halted.filter((c) => haltedFns(c).length === FUNCTIONS.length).length,
      halted.length,
      lpOnly.length
    ),
    text: sentences.join(' '),
  }
}

// ---------------------------------------------------------------------------
// Outbound queue
// ---------------------------------------------------------------------------

const isMigration = (o) => /^MIGRATE:/i.test(o.memo ?? '')

// A queue entry's `height` moves on every reschedule, so prefer the
// middleware's blocks_since_scheduled.
const blocksLate = (o, height) =>
  o.blocks_since_scheduled ??
  (height && o.height ? Math.max(0, height - o.height) : 0)

// `signing` maps a chain to its chainHalts().signing status. Payments on a chain
// that can't sign wait for the halt; only the other late ones are stuck.
export function outboundSummary({ outbound, scheduled, signing, height }) {
  if (!outbound) return null
  const payments = outbound.filter((o) => !isMigration(o))
  const pendingLater = (scheduled ?? []).filter((o) => !isMigration(o))

  const groups = {}
  let waiting = 0
  let stuck = 0
  let unknown = 0
  for (const o of payments) {
    const blocks = blocksLate(o, height)
    const status = signing[o.chain]
    let kind
    if (status === 'halted') {
      kind = 'waiting'
      waiting++
    } else if (blocks > LATE_AFTER_BLOCKS) {
      // a halt can't be ruled out until Mimir is known
      if (!status || status === 'unknown') {
        unknown++
        continue
      }
      kind = 'stuck'
      stuck++
    } else {
      continue
    }
    const key = `${kind}:${o.chain}`
    groups[key] = groups[key] ?? { key, kind, chain: o.chain, count: 0, blocks }
    groups[key].count++
    groups[key].blocks = Math.max(groups[key].blocks, blocks)
  }

  return {
    pending: scheduled ? payments.length + pendingLater.length : null,
    waiting,
    stuck,
    unknown,
    groups: Object.values(groups).sort(
      (a, b) => a.kind.localeCompare(b.kind) || b.blocks - a.blocks
    ),
    migrations: outbound.length - payments.length,
  }
}

// ---------------------------------------------------------------------------
// Churn and vault migration
// ---------------------------------------------------------------------------

export function churnState({ mimir, height, lastChurnHeight, migrating }) {
  if (migrating) return 'migrating'
  if (!mimir) return 'unknown'
  const halt = +(mimir.HALTCHURNING ?? 0)
  if (halt > 0 && (!height || halt <= height)) return 'paused'
  const interval = +(mimir.CHURNINTERVAL ?? DEFAULT_CHURN_INTERVAL)
  if (height && lastChurnHeight && height >= +lastChurnHeight + interval) {
    return 'keygen'
  }
  return 'waiting'
}

export const retiringVaults = (vaults) =>
  (vaults ?? []).filter((v) => v.status === 'RetiringVault')

// Progress of a running migration. `before` is /vaults/asgard one block before
// the vaults started retiring, the only record of what they had to move.
export function migrationProgress({
  vaults,
  before,
  mimir,
  height,
  priceByAsset,
}) {
  const retiring = retiringVaults(vaults)
  if (!retiring.length) return null
  const since = Math.max(...retiring.map((v) => +v.status_since))

  const rounds = +(mimir?.CHURNMIGRATEROUNDS ?? DEFAULT_MIGRATE_ROUNDS)
  const interval = +(mimir?.FUNDMIGRATIONINTERVAL ?? DEFAULT_MIGRATION_INTERVAL)
  const elapsed = Math.max(0, (height || since) - since)

  // A vault turns inactive once empty, so follow everything that was active
  // before the churn instead of only what is still retiring.
  const old = (before ?? []).filter((v) => v.status === 'ActiveVault')
  const oldKeys = new Set(old.map((v) => v.pub_key))

  // Assets of one chain are only comparable by value; without a pool price an
  // asset can't be weighed and is left out.
  const valueByChain = (vs) => {
    const totals = {}
    for (const v of vs) {
      for (const { asset, amount } of v.coins ?? []) {
        const value = +amount * +(priceByAsset[asset] ?? 0)
        if (value > 0) {
          const chain = chainOf(asset)
          totals[chain] = (totals[chain] ?? 0) + value
        }
      }
    }
    return totals
  }
  const start = valueByChain(old)
  const now = valueByChain(vaults.filter((v) => oldKeys.has(v.pub_key)))
  const moved = (from, to) =>
    Math.min(100, Math.max(0, Math.floor((1 - to / from) * 100)))
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0)

  return {
    since,
    rounds,
    interval,
    round: Math.min(rounds, Math.floor(elapsed / interval) + 1),
    blocksToNext: interval - (elapsed % interval),
    // THORNode keeps retrying what is left after the last planned round
    retrying: Math.floor(elapsed / interval) + 1 > rounds,
    retiring: retiring.map((v) => v.pub_key),
    fresh: vaults
      .filter((v) => v.status === 'ActiveVault' && +v.status_since >= since)
      .map((v) => v.pub_key),
    chains: Object.keys(start)
      .map((chain) => ({ chain, pct: moved(start[chain], now[chain] ?? 0) }))
      .sort((a, b) => b.pct - a.pct || a.chain.localeCompare(b.chain)),
    pct: sum(start) > 0 ? moved(sum(start), sum(now)) : null,
  }
}

// ---------------------------------------------------------------------------
// Recent changes
// ---------------------------------------------------------------------------

const CHAIN_HALTS = [
  [/^HALTSIGNING([A-Z]+)$/, (c) => `${c} outbound signing`],
  [/^SOLVENCYHALT([A-Z]+)CHAIN$/, (c) => `${c} chain (solvency)`],
  [/^HALT([A-Z]+)TRADING$/, (c) => `${c} trading`],
  [/^HALT([A-Z]+)CHAIN$/, (c) => `${c} chain`],
]
const GLOBAL_HALTS = {
  HALTTRADING: 'All trading',
  HALTSIGNING: 'All outbound signing',
  HALTCHAINGLOBAL: 'All chains',
  HALTCHURNING: 'Churning',
}

// What setting a Mimir key means. Keys without a plain reading keep their name.
export function describeMimirChange(key, value) {
  const on = +value > 0
  const tone = on ? 'bad' : 'good'
  // values above 1 are the block the halt starts at
  const from = +value > 1 ? ` from block ${(+value).toLocaleString('en')}` : ''

  let subject = GLOBAL_HALTS[key]
  for (const [pattern, name] of CHAIN_HALTS) {
    const match = !subject && key.match(pattern)
    if (match) subject = name(match[1])
  }
  if (subject) {
    return { title: `${subject} ${on ? 'halted' : 'resumed'}${from}`, tone }
  }

  const deposit = key.match(/^PAUSELPDEPOSIT-([A-Z]+)-([^-]+)/)
  if (deposit) subject = `${deposit[1]}.${deposit[2]} LP deposits`
  const lp = key.match(/^PAUSELP([A-Z]*)$/)
  if (lp) subject = lp[1] ? `${lp[1]} LP actions` : 'All LP actions'
  if (subject) {
    return { title: `${subject} ${on ? 'paused' : 'resumed'}${from}`, tone }
  }

  return { title: `${key} set to ${value}`, tone: 'info' }
}

// Midgard's `mimir` actions are single node votes, not changes. Votes for the
// same value in a row are one decision, and it is dropped when it can't have
// taken effect:
// - the newest decision on a key has to match the value in force;
// - older ones are only kept for operational keys, where a few votes are
//   enough. Other keys need 2/3 of the nodes, so one vote says nothing.
export function recentMimirChanges(actions, mimir, limit = 5) {
  if (!actions || !mimir) return null
  const newestByKey = {}
  const changes = []

  for (const a of [...actions].sort((x, y) => +y.height - +x.height)) {
    const { key: rawKey, value } = a.metadata?.mimir ?? {}
    if (!rawKey || a.status !== 'success' || isVoteWithdrawal(value)) continue
    const key = rawKey.toUpperCase()
    const newer = newestByKey[key]
    if (newer?.value === value) continue

    const inForce = +(mimir[key] ?? 0) === +value
    const show = newer ? newer.shown && isOperationalMimir(key) : inForce
    newestByKey[key] = { value, shown: show }
    if (!show) continue

    changes.push({
      key,
      value,
      height: +a.height,
      // nanoseconds
      time: Math.floor(+a.date / 1e6),
      txID: a.in?.[0]?.txID,
      ...describeMimirChange(key, value),
    })
  }
  return changes.slice(0, limit)
}

// ---------------------------------------------------------------------------
// Economy
// ---------------------------------------------------------------------------

// Where the 500M RUNE sit. Null until every figure is known: "free" is what is
// left over, so one missing figure would make it wrong.
export function supplyBreakdown(network, allocation) {
  const pooled = +network?.totalPooledRune / 1e8
  const bonded = +network?.bondMetrics?.totalActiveBond / 1e8
  const reserve = +network?.totalReserve / 1e8
  const cexs = +allocation?.totalCexs / 1e8
  const supply = +allocation?.runeSupply / 1e8
  if (![pooled, bonded, reserve, cexs, supply].every(Number.isFinite)) {
    return null
  }
  return [
    {
      key: 'free',
      name: 'Free',
      value: supply - pooled - bonded - reserve - cexs,
    },
    { key: 'burnt', name: 'Burnt / killed', value: MAX_RUNE - supply },
    { key: 'bonded', name: 'Bonded', value: bonded },
    { key: 'pooled', name: 'Pooled', value: pooled },
    { key: 'cexs', name: 'CEXs', value: cexs },
    { key: 'reserve', name: 'Reserve', value: reserve },
  ]
    .map((s) => ({ ...s, share: s.value / MAX_RUNE }))
    .sort((a, b) => b.value - a.value)
}

// Daily reserve flows in RUNE. Earnings report emissions as negative block
// rewards; they are joined on the day, and null when that day is missing.
export function reserveDays(reserve, earnings) {
  const rewards = {}
  for (const i of earnings?.intervals ?? []) {
    rewards[i.startTime] = +i.blockRewards
  }
  return (reserve?.intervals ?? []).map((i) => {
    const outboundFee = +i.gasFeeOutbound / 1e8
    const networkFee = +i.networkFee / 1e8
    const reimbursement = +i.gasReimbursement / 1e8
    const reward = rewards[i.startTime]
    return {
      time: ((+i.startTime + +i.endTime) / 2) * 1e3,
      outboundFee,
      networkFee,
      reimbursement: -reimbursement,
      emission: Number.isFinite(reward) ? -reward / 1e8 : null,
      net: outboundFee + networkFee - reimbursement,
    }
  })
}

// ---------------------------------------------------------------------------
// Block time
// ---------------------------------------------------------------------------

const BLOCK_BUCKET_MS = 600_000

// The last day of blocks, reduced to 10-minute buckets and the slowest few.
// `data`: { startHeight, startTime (ns), durations: [seconds] }. The start is
// the block before the first duration, so heights and times are counted from it.
export function blockTimes(data, slowestCount = 4) {
  let height = +data?.startHeight
  let time = +data?.startTime / 1e6
  if (!(height > 0) || !(time > 0) || !data.durations?.length) return null
  const blocks = data.durations.map((duration) => {
    height += 1
    time += duration * 1e3
    return { height, time, seconds: +duration }
  })

  const sum = (list) => list.reduce((total, b) => total + b.seconds, 0)
  const slower = (a, b) => (b.seconds > a.seconds ? b : a)
  const byBucket = new Map()
  for (const b of blocks) {
    const start = Math.floor(b.time / BLOCK_BUCKET_MS) * BLOCK_BUCKET_MS
    if (!byBucket.has(start)) byBucket.set(start, [])
    byBucket.get(start).push(b)
  }
  return {
    count: blocks.length,
    from: blocks[0].height,
    to: blocks[blocks.length - 1].height,
    average: sum(blocks) / blocks.length,
    over10: blocks.filter((b) => b.seconds >= 10).length,
    over30: blocks.filter((b) => b.seconds >= 30).length,
    slowest: [...blocks]
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, slowestCount),
    buckets: [...byBucket].map(([start, list]) => ({
      start,
      end: start + BLOCK_BUCKET_MS,
      count: list.length,
      average: sum(list) / list.length,
      slowest: list.reduce(slower),
    })),
  }
}
