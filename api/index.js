import axiosRetry from 'axios-retry'
import {
  getTxs,
  getTx,
  getAddress,
  getPoolStats,
  getPoolTxs,
  volumeHistory,
  swapHistory,
  getTVLHistory,
  earningsHistory,
  getRunePoolHistory,
  earnings,
  getPoolVolume,
  getLastTvl,
  getLatestBlocks,
  getRevThorname,
  getNetwork,
  getPoolDepth,
  getEarningHistory,
  getMemberDetails,
  getSaverDetails,
  earningLastDay,
  getBorrowerDetails,
  getMidgardActions,
  getSwapsHistory,
  getStats,
  getPools,
  getDebugBlock,
  getRuneHistory,
  getNetworkChurns,
} from './midgard.api'
import {
  getRunePoolProviders,
  getMimir,
  getDenom,
  getStakers,
  getOutboundFees,
  getCodes,
  getBalance,
  getLastBlockHeight,
  getNativeTx,
  getThorNetwork,
  getInboundAddresses,
  getMimirVotes,
  getLpPositions,
  getPoolDetail,
  getAssets,
  getThorPools,
  getSupplyRune,
  getSupply,
  getThorSupply,
  getRPCLastBlockHeight,
  getYggdrasil,
  getAsgard,
  getAddresses,
  getOutbound,
  getBlockChainVersion,
  getThorchainTx,
  getNode,
  getThornodeDetailTx,
  getThornodeArchiveTx,
  getRegisteredMemo,
  getTxArchiveStatus,
  getUserLpPosition,
  getPol,
  getBorrowers,
  getConstants,
  getStreamingSwap,
  getAllStreamingSwaps,
  getTxStages,
  getTxStatus,
  getScheduled,
  getThorname,
  getDerivedPoolDetail,
  getTradeAsset,
  getTradeAssets,
  getRunePool,
  getThorVersion,
  getTSSMetrics,
  getSecuredAssets,
  getTCYStaker,
  getOraclePrices,
  getSwapQueue,
  getStreamingTxStatus,
  getLimitSwapsQueue,
  getUpgradeProposals,
} from './thornode.api'
import {
  getContractSmartQuery,
  getWasmCodes,
  getWasmCodeContracts,
  getWasmContract,
} from './cosmwasm.api'
import { getTendermintLatestBlocks } from './tendermint.api'
import {
  getDashboardData,
  getDashboardPlots,
  getExraNodesInfo,
  getTCY,
  getChainsHeight,
  getHolders,
  getServerTx,
  getPoolsHistory,
  getOldPoolsHistory,
  getRunePoolsInfo,
  getOldRunePools,
  getOldRunePoolProvidersInfo,
  getRunePoolProvidersInfo,
  getBorrowersInfo,
  getSwapsWeekly,
  getStatsDaily,
  getFeesRewardsMonthly,
  getAffiliateSwapsMonthly,
  getAffiliateSwapsWeekly,
  getNodeOverview,
  getActions,
  getActionsNoCancel,
  getCoinMarketInfo,
  getNodesInfo,
  getTopSwaps,
  getEarnings,
  getPOLReserveDeploy,
  getNodes,
  getNetworkAllocation,
  getReserveHistory,
  getVotes,
  getTopSwapsWeekly,
  getTopSwapsMonthly,
  getBurnedBlocks,
  getAffiliateSwapsDaily,
  getAffiliateHistory,
  getAffiliateStats,
  getTcyInfo,
  getTcyPayouts,
  getTcyStaking,
  getDenoms,
  getContracts,
  search,
  getSwapsByThorname,
  getBalanceHistory,
  getTCYDistribution,
  getContractsLabel,
  getRUJIStats,
  getNodeInfo,
  getChains,
  getChainsWeekly,
  getChainsMonthly,
  getPoolCounterparts,
  getReveneuPaidToTc,
  getStreamingSwaps,
} from './middleware.api'
import {
  getChurnHistory,
  getFlipTVL,
  getRunePrice,
  getDailySwap,
} from './insights.api'
import {
  getTHORLastBlock,
  getBlockHeight,
  getQuote,
  getChurn,
  getBondChurns,
  getOutboundsDetail,
  getBlockDurations,
} from './infra'
import endpoints from './endpoints'
export var $axiosInstace

// interceptor to catch errors
const errorInterceptor = (error) => {
  const requestUrl = error?.config?.url || ''

  if (
    error?.response?.status === 404 &&
    requestUrl.includes('api/contractsLabel')
  ) {
    return Promise.resolve({
      data: [],
      status: 200,
      statusText: 'OK',
      headers: error.response.headers || {},
      config: error.config,
      request: error.request,
    })
  }

  // check if it's a server error
  if (!error.response) {
    console.warn('Network/Server error')
    return Promise.reject(error)
  }

  // all the other error responses
  switch (error.response.status) {
    case 400:
      console.error(error.response.status, error.message)
      console.warn('Nothing to display', 'Data Not Found')
      break

    case 401: // authentication error, logout the user
      console.warn('Please login again', 'Session Expired')
      break

    case 429: // too many requests
      console.warn('Too many requests, Try again')
      break

    case 501: // Wrong request
      console.warn('Wrong Request')
      break

    case 503: // Wrong request
      console.warn('Service Unavailable')
      break

    default:
      console.error(error.response.status, error.message)
      console.error('Server Error')
  }
  return Promise.reject(error)
}

// Interceptor for responses
const responseInterceptor = (response) => {
  switch (response.status) {
    case 200:
      // yay!
      break
    // any other cases
    default:
    // default case
  }

  return response
}

export default function ({ $axios }, inject) {
  axiosRetry($axios, {
    retries: 3,
    retryDelay: axiosRetry.exponentialDelay,
    retryCondition: (error) => {
      const status = error.response ? error.response.status : null
      if (error.message === 'Network Error') {
        return true
      }
      return status === 504 || status === 429
    },
  })
  $axios.interceptors.response.use(responseInterceptor, errorInterceptor)
  if (process.env.NETWORK === 'mainnet' && !process.client) {
    $axios.defaults.headers.common.Referer = 'https://thorchain.net/'
  }

  // defining the inner Vue axios instace to the outer scope
  $axios.defaults.baseURL = endpoints[process.env.NETWORK].MIDGARD_BASE_URL
  $axiosInstace = $axios

  const api = {
    getBlockHeight,
    getRunePoolProviders,
    getStats,
    getDebugBlock,
    getTxs,
    getConstants,
    getMimir,
    getDenom,
    getStakers,
    getOutboundFees,
    getCodes,
    getTx,
    getAddress,
    getPoolStats,
    getPools,
    getEarningHistory,
    getPoolTxs,
    getBalance,
    getLastBlockHeight,
    getNativeTx,
    getThorNetwork,
    getInboundAddresses,
    getContractSmartQuery,
    getWasmCodes,
    getWasmCodeContracts,
    getWasmContract,
    getMimirVotes,
    getLpPositions,
    getPoolDetail,
    getAssets,
    getThorPools,
    volumeHistory,
    swapHistory,
    getTVLHistory,
    earningsHistory,
    getRunePoolHistory,
    earnings,
    getPoolVolume,
    getSupplyRune,
    getSupply,
    getThorSupply,
    getRPCLastBlockHeight,
    getLastTvl,
    getYggdrasil,
    getAsgard,
    getLatestBlocks,
    getTendermintLatestBlocks,
    getAddresses,
    getRevThorname,
    getOutbound,
    getBlockChainVersion,
    getThorchainTx,
    getDashboardData,
    getDashboardPlots,
    getNodes,
    getUpgradeProposals,
    getExraNodesInfo,
    getTCY,
    getChurnHistory,
    getFlipTVL,
    getNetwork,
    getChurn,
    getBondChurns,
    getRuneHistory,
    getNetworkChurns,
    getNode,
    getRunePrice,
    getDailySwap,
    getPoolDepth,
    getThorname,
    getMemberDetails,
    getSaverDetails,
    getThornodeDetailTx,
    getThornodeArchiveTx,
    getRegisteredMemo,
    getTxArchiveStatus,
    getChainsHeight,
    getHolders,
    getStreamingTxStatus,
    getLimitSwapsQueue,
    getUserLpPosition,
    getPol,
    getBorrowers,
    getStreamingSwap,
    getAllStreamingSwaps,
    getTxStages,
    getTxStatus,
    getServerTx,
    earningLastDay,
    getStreamingSwaps,
    getSwapQueue,
    getPoolsHistory,
    getOldPoolsHistory,
    getScheduled,
    getBorrowerDetails,
    getDerivedPoolDetail,
    getTradeAsset,
    getTradeAssets,
    getRunePool,
    getRunePoolsInfo,
    getOldRunePools,
    getOldRunePoolProvidersInfo,
    getRunePoolProvidersInfo,
    getBorrowersInfo,
    getTHORLastBlock,
    getOutboundsDetail,
    getBlockDurations,
    getSwapsWeekly,
    getStatsDaily,
    getFeesRewardsMonthly,
    getAffiliateSwapsMonthly,
    getAffiliateSwapsWeekly,
    getAffiliateSwapsDaily,
    getNodeOverview,
    getActions,
    getActionsNoCancel,
    getMidgardActions,
    getThorVersion,
    getCoinMarketInfo,
    getNodesInfo,
    getQuote,
    getTopSwaps,
    getEarnings,
    getPOLReserveDeploy,
    getNetworkAllocation,
    getTSSMetrics,
    getSwapsHistory,
    getReserveHistory,
    getVotes,
    getTopSwapsWeekly,
    getTopSwapsMonthly,
    getBurnedBlocks,
    getSecuredAssets,
    getAffiliateHistory,
    getAffiliateStats,
    getTCYDistribution,
    getTCYStaker,
    getOraclePrices,
    getTcyInfo,
    getTcyPayouts,
    getTcyStaking,
    getDenoms,
    getContracts,
    search,
    getSwapsByThorname,
    getBalanceHistory,
    getContractsLabel,
    getRUJIStats,
    getNodeInfo,
    getChains,
    getChainsWeekly,
    getChainsMonthly,
    getPoolCounterparts,
    getReveneuPaidToTc,
  }

  inject('api', api)
}
