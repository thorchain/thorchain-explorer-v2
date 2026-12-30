import endpoints from './endpoints'

// axios instance
import { getInfraEarnings } from './infra'
import { $axiosInstace } from './index'
import { withActionTypes } from '~/utils/actionTypes'

const _cache = {}

export function withCache(key, fn, ttl = 60_000) {
  const entry = _cache[key]
  const now = Date.now()

  if (entry) {
    if (entry.promise) return entry.promise
    if (now - entry.ts < ttl) return Promise.resolve(entry.data)
  }

  const promise = fn()
    .then((res) => {
      _cache[key] = { data: res, ts: Date.now(), promise: null }
      return res
    })
    .catch((err) => {
      _cache[key] = null
      throw err
    })

  _cache[key] = { ...(entry || {}), promise }
  return promise
}

export function getStats() {
  return withCache('stats', () =>
    $axiosInstace.get(`https://vanaheimex.com/stats`)
  )
}

export function getMidgardActions(params) {
  return $axiosInstace.get('actions', { params }).then(withActionTypes)
}

export function getTxs(offset = 0, limit = 10, OtherParams = undefined) {
  const params = {
    offset,
    limit,
    ...OtherParams,
  }

  return $axiosInstace.get('actions', { params }).then(withActionTypes)
}

export function getTx(txid, limit = 10) {
  const params = {
    offset: 0,
    limit,
    txid,
  }

  return $axiosInstace.get('actions', { params }).then(withActionTypes)
}

export function getAddress(address, offset = 0, limit = 10) {
  const params = {
    offset,
    limit,
    address,
  }

  return $axiosInstace.get('actions', { params }).then(withActionTypes)
}

export function getPoolTxs(poolName, offset = 0, limit = 10) {
  const params = {
    offset,
    limit,
    asset: poolName,
  }

  return $axiosInstace.get('actions', { params }).then(withActionTypes)
}

export function getPools(period) {
  return withCache('pools', () =>
    $axiosInstace.get(`https://vanaheimex.com/pools?period=${period ?? '180d'}`)
  )
}

export function getPoolStats(poolName, period = 'all') {
  return $axiosInstace.get(`pool/${poolName}/stats?period=${period}`)
}

export function getPoolDepth(
  poolName,
  count = 30,
  from = undefined,
  interval = 'day'
) {
  return $axiosInstace.get(
    `history/depths/${poolName}?interval=${interval}&count=${count}` +
      (from ? `&from=${from}` : '')
  )
}

export function volumeHistory() {
  return $axiosInstace.get('history/liquidity_changes?interval=day&count=30')
}

export function swapHistory(count = 30) {
  return $axiosInstace.get(`history/swaps?interval=day&count=${count}`)
}

export function getSwapsHistory(params) {
  return $axiosInstace.get(`history/swaps`, {
    params,
  })
}

export function getTVLHistory(count = 90, interval = 'day') {
  return $axiosInstace.get(`history/tvl?interval=${interval}&count=${count}`)
}

export function getLastTvl() {
  return $axiosInstace.get('history/tvl')
}

export function earningsHistory() {
  return $axiosInstace.get('history/earnings?interval=day&count=30')
}
// Months before the first deposit come back as 0
export function getRunePoolHistory(months = 60) {
  return $axiosInstace.get(`history/runepool?interval=month&count=${months}`)
}
export function earnings(interval, count) {
  return $axiosInstace.get(
    `history/earnings?interval=${interval}&count=${count}`
  )
}

// every network churn ({ height, date }), newest first
export function getNetworkChurns() {
  return withCache('networkChurns', () => $axiosInstace.get('churns'), 600_000)
}

// daily RUNE USD price, used to value past churns at their own date
export function getRuneHistory(count = 92) {
  return withCache(
    `runeHistory:${count}`,
    () => $axiosInstace.get(`history/rune?interval=day&count=${count}`),
    600_000
  )
}

export function getEarningHistory(count = 30) {
  if (process.env.NETWORK === 'mainnet') {
    return getInfraEarnings({
      interval: 'day',
      count,
    })
  }
  return $axiosInstace.get(`history/earnings?interval=day&count=${count || 60}`)
}

export function earningLastDay() {
  return $axiosInstace.get('history/earnings?interval=day&count=2')
}

export function getPoolVolume(poolName) {
  return $axiosInstace.get(
    `history/liquidity_changes?pool=${poolName}&interval=day&count=30`
  )
}

export function getNetwork() {
  return $axiosInstace.get('https://vanaheimex.com/network').catch((error) => {
    console.warn('vanaheimex network endpoint failed, using Thornode fallback')

    return $axiosInstace
      .get(endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/network')
      .then((res) => ({
        ...res,
        data: normalizeThorNetwork(res.data),
      }))
      .catch(() => {
        throw error
      })
  })
}

function normalizeThorNetwork(data = {}) {
  return {
    ...data,
    totalReserve: data.totalReserve ?? data.total_reserve ?? 0,
    totalPooledRune:
      data.totalPooledRune ??
      data.available_pools_rune ??
      data.vaults_liquidity_rune ??
      0,
    bondRewardRune: data.bondRewardRune ?? data.bond_reward_rune ?? 0,
    totalBondUnits: data.totalBondUnits ?? data.total_bond_units ?? 0,
    activeNodeCount: data.activeNodeCount ?? 0,
    standbyNodeCount: data.standbyNodeCount ?? 0,
    bondingAPY: data.bondingAPY ?? 0,
    liquidityAPY: data.liquidityAPY ?? 0,
    poolShareFactor: data.poolShareFactor ?? 0,
    bondMetrics: data.bondMetrics ?? {
      totalActiveBond: data.effective_security_bond ?? 0,
      totalStandbyBond: 0,
    },
  }
}

export function getDebugBlock(blockParam) {
  return $axiosInstace.get(`debug/block/${blockParam}`)
}

export async function getLatestBlocks(latestBlock, count = 10) {
  if (!latestBlock) {
    return
  }

  const axiosUrls = [...Array(latestBlock + 1).keys()]
    .slice(-1 * count)
    .map((b) => `debug/block/${b}`)

  const res = await Promise.all(
    axiosUrls.map((url) => $axiosInstace.get(url))
  ).then((data) => {
    const datum = []
    for (const d of data) {
      datum.push(d.data)
    }
    return datum
  })
  return res
}

export function getRevThorname(address) {
  return $axiosInstace.get(`thorname/rlookup/${address}`)
}

export function getMemberDetails(address) {
  return $axiosInstace.get(`member/${address}`)
}

export function getSaverDetails(address) {
  return $axiosInstace.get(`saver/${address}`)
}

export function getBorrowerDetails(address) {
  return $axiosInstace.get(`borrower/${address}`)
}
