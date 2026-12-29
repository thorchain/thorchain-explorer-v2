import endpoints from './endpoints'
import { $axiosInstace } from './index'
import { withActionTypes } from '~/utils/actionTypes'

export function getDashboardData() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/dashboardData'
  )
}

export function getDashboardPlots() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/dashboardPlots'
  )
}

export function getExraNodesInfo() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/extraNodesInfo'
  )
}
export function getTCY(address) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + `tcy/distribution/${address}`
  )
}

export function getChainsHeight() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/chainsHeight'
  )
}

export function getHolders(asset = 'THOR.RUNE', limit = 2000) {
  const baseUrl = endpoints[process.env.NETWORK].SERVER_URL + 'holders'
  return $axiosInstace.get(baseUrl, {
    params: { asset, limit },
  })
}

export function getPoolsHistory(period = '') {
  if (period === 'day') {
    period = ''
  }
  if (period === '7d') {
    period = 'Week'
  }
  if (period === '30d') {
    period = 'Month'
  }
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/historyPools' + period
  )
}

export function getOldPoolsHistory(period = '') {
  if (period === 'day') {
    period = ''
  }
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/oldHistoryPools' + period
  )
}

export function getServerTx(txid) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + `tx/${txid}`
  )
}

export function getRunePoolsInfo() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/runePools'
  )
}

export function getOldRunePools() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/oldRunePool'
  )
}

export function getOldRunePoolProvidersInfo() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/oldRunePoolProviders'
  )
}

export function getRunePoolProvidersInfo() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/runePoolProviders'
  )
}

export function getBorrowersInfo() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/borrowers'
  )
}

export function getSwapsWeekly() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/swapsWeekly'
  )
}

export function getStatsDaily() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/statsDaily'
  )
}

export function getFeesRewardsMonthly() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/feesRewardsMonthly'
  )
}

export function getAffiliateSwapsMonthly() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/monthlyLeaderboard'
  )
}

export function getAffiliateSwapsWeekly() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/weeklyLeaderboard'
  )
}

export function getAffiliateSwapsDaily() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/dailyLeaderboard'
  )
}

export function getNodeOverview() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/nodeOverview'
  )
}

let fetchDataCancel = null

export function getActions(params) {
  if (fetchDataCancel) {
    fetchDataCancel.cancel('cancel')
  }

  fetchDataCancel = $axiosInstace.CancelToken.source()

  return $axiosInstace
    .get(endpoints[process.env.NETWORK].SERVER_URL + 'actions', {
      params,
      cancelToken: fetchDataCancel.token,
    })
    .then(withActionTypes)
}

export function getActionsNoCancel(params) {
  return $axiosInstace
    .get(endpoints[process.env.NETWORK].SERVER_URL + 'actions', {
      params,
      timeout: 30000,
    })
    .then(withActionTypes)
}

export function getCoinMarketInfo() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/coinmarketCap'
  )
}

export function getNodesInfo() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/nodesInfo'
  )
}

export function getTopSwaps() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/swaps'
  )
}

export function getTopSwapsWeekly() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/swapsTopWeekly'
  )
}

export function getTopSwapsMonthly() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/swapsTopMonthly'
  )
}

export function getEarnings() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/rawEarnings'
  )
}

export function getPOLReserveDeploy() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/polReserveDeploy'
  )
}

export function getNodes() {
  return $axiosInstace.get(endpoints[process.env.NETWORK].SERVER_URL + 'nodes')
}

export function getNetworkAllocation() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/networkAllocation'
  )
}

export function getReserveHistory() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/reserve'
  )
}

export function getVotes(period = '30d') {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'votes',
    {
      params: {
        period,
      },
    }
  )
}

export function getNodeInfo(nodeAddress) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + `nodeInfo/${nodeAddress}`
  )
}

export function getBurnedBlocks() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/burned'
  )
}

export function getAffiliateHistory(params) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'affiliate',
    {
      params,
    }
  )
}

export function getTcyInfo(params) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/tcyInfo',
    {
      params,
    }
  )
}

// Payout rounds of the last 30 days, oldest first
export function getTcyPayouts() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/tcyPayouts'
  )
}

// TCY staked and unstaked per day, last 30 days
export function getTcyStaking() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/tcyStaking'
  )
}

export function getDenoms() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/denoms'
  )
}

export function getContracts() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/contracts'
  )
}

export function getBalanceHistory(address, interval = 'day', count = 30) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + `history/balance/${address}`,
    {
      params: {
        interval,
        count,
      },
    }
  )
}

export function search(query) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + `search?filter=${query}`
  )
}

export function getSwapsByThorname(thorname, period = '30d') {
  const params = {
    period,
  }

  if (thorname) {
    params.thorname = thorname
  }

  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'swaps',
    {
      params,
    }
  )
}

export function getAffiliateStats(params) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'affiliate/stats',
    {
      params,
    }
  )
}

export function getTCYDistribution(address) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + `tcy/distribution/${address}`
  )
}

export function getContractsLabel() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/contractsLabel'
  )
}

export function getRUJIStats() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/rujiStats'
  )
}

export function getChains() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/chains'
  )
}

export function getChainsWeekly() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/chainsWeekly'
  )
}

export function getChainsMonthly() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/chainsMonthly'
  )
}

// Pool-to-pool swap volume over `period` (e.g. '7d', '30d'; server default
// is 30d). `in*` is counterpart -> this pool, `out*` this pool -> counterpart.
export function getPoolCounterparts(pool, period = '30d') {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL +
      `pool/${encodeURIComponent(pool)}/counterparts`,
    { params: { period } }
  )
}

export function getReveneuPaidToTc() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/reveneuePaidToTc'
  )
}

// The dashboard's streaming/limit list comes from the middleware rather than
// thornode's `swaps/streaming`: it decorates every entry with the inbound
// `memo`, which is the only reliable way to tell a resting limit order from a
// genuine streaming swap (and to read the affiliate off it).
export function getStreamingSwaps() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/streamingSwaps'
  )
}
