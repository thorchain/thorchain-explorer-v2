import endpoints from './endpoints'
import { withCache } from './midgard.api'
// axios instance
import { $axiosInstace } from './index'

export function getMimir() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/mimir'
  )
}
export function getDenom() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
    'cosmos/bank/v1beta1/denoms_metadata'
  )
}
export function getStakers() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/tcy_stakers'
  )
}
export function getOutboundFees() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + '/thorchain/outbound_fees'
  )
}
export function getCodes() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + '/thorchain/codes'
  )
}
export function getRunePoolProviders() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/rune_providers'
  )
}

export function getBalance(address) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `bank/balances/${address}`
  )
}

export function getLastBlockHeight() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/lastblock'
  )
}

export function getBlockChainVersion() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/version'
  )
}

export function getRPCLastBlockHeight() {
  const path = 'cosmos/base/tendermint/v1beta1/blocks/latest'
  return $axiosInstace.get(endpoints[process.env.NETWORK].THORNODE_URL + path)
}

export function getNativeTx(txID) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
    `cosmos/tx/v1beta1/txs/${txID}`
  )
}

export function getThornodeDetailTx(txID) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/tx/details/${txID}`
  )
}

// The memo registered for a memoless deposit (inbound memo `r:<reference>`)
export function getRegisteredMemo(asset, reference) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
      `thorchain/memo/${asset}/${reference}`
  )
}

export function getThornodeArchiveTx(txID) {
  if (process.env.NETWORK === 'mainnet') {
    return $axiosInstace.get(
      endpoints[process.env.NETWORK].ARCHIVE_THORNODE +
      `thorchain/tx/details/${txID}`
    )
  }

  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/tx/details/${txID}`
  )
}

export function getTxArchiveStatus(txID) {
  if (process.env.NETWORK === 'mainnet') {
    return $axiosInstace.get(
      endpoints[process.env.NETWORK].ARCHIVE_THORNODE +
      `thorchain/tx/status/${txID}`
    )
  }

  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/tx/status/${txID}`
  )
}

export function getThorNetwork() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/network'
  )
}

export function getInboundAddresses() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/inbound_addresses'
  )
}

export function getMimirVotes() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/mimir/nodes_all'
  )
}

// Close to 1 MB for the largest pools, and used by two tabs of the pool page
export function getLpPositions(poolName) {
  return withCache(`lpPositions:${poolName}`, () =>
    $axiosInstace.get(
      endpoints[process.env.NETWORK].THORNODE_URL +
        `thorchain/pool/${poolName}/liquidity_providers`
    )
  )
}

export function getUserLpPosition(poolName, address) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
    `thorchain/pool/${poolName}/liquidity_provider/${address}`
  )
}

export function getPoolDetail(poolName) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/pool/${poolName}`
  )
}

export function getDerivedPoolDetail(poolName) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/dpool/${poolName}`
  )
}

export function getAssets() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'cosmos/bank/v1beta1/supply'
  )
}

export function getSupplyRune() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
    'cosmos/bank/v1beta1/supply/rune'
  )
}
export function getSupply(denom = 'rune') {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
      'cosmos/bank/v1beta1/supply/by_denom',
    { params: { denom } }
  )
}

// RUNE in existence and in circulation, in whole RUNE
export function getThorSupply() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/supply'
  )
}

export function getThorPools() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/pools'
  )
}

export function getYggdrasil() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/vaults/yggdrasil'
  )
}

// `height` reads the vaults as they were at a past block
export function getAsgard(height) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/vaults/asgard',
    { params: { height } }
  )
}

export function getAddresses() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'cosmos/auth/v1beta1/accounts'
  )
}

export function getOutbound() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/queue/outbound'
  )
}

export function getScheduled() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/queue/scheduled'
  )
}

export function getThorchainTx(txID) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/tx/${txID}`
  )
}

export function getNodes() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/nodes'
  )
}

export function getUpgradeProposals() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/upgrade_proposals'
  )
}

export function getNode(addr) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/node/${addr}`
  )
}

export function getPol() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/pol'
  )
}

export function getRunePool() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/runepool'
  )
}

export function getBorrowers(pool) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
    `thorchain/pool/${pool}/borrowers`
  )
}

export function getConstants() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/constants'
  )
}

// Every streaming swap, straight from the node; null when there are none
export function getAllStreamingSwaps() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/swaps/streaming'
  )
}

export function getStreamingSwap(txid) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
    `thorchain/swap/streaming/${txid}`
  )
}

export function getSwapQueue() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/queue/swap'
  )
}

export function getTxStages(txid) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/tx/stages/${txid}`
  )
}

export function getTxStatus(txid) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/tx/status/${txid}`
  )
}

export function getThorname(name) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/thorname/${name}`
  )
}

export function getTradeAsset(address) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
    `thorchain/trade/account/${address}`
  )
}

export function getTradeAssets() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/trade/units'
  )
}

export function getThorVersion() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/version'
  )
}

export function getTSSMetrics() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/metrics'
  )
}

export function getSecuredAssets() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/securedassets'
  )
}

export function getTCYStaker(address) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
    `thorchain/tcy_staker/${address}`
  )
}

export function getOraclePrices() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/oracle/prices'
  )
}

export function getStreamingTxStatus(txid) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + `thorchain/swap/streaming/${txid}`
  )
}

// Queued limit orders. Filter on source_asset (exact THORNode string, case
// sensitive) to keep the response small — the full queue is ~150KB.
export function getLimitSwapsQueue(params) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'thorchain/queue/limit_swaps',
    { params }
  )
}
