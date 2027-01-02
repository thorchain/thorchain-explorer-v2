import { AssetCurrencySymbol, isSynthAsset } from '@xchainjs/xchain-util'
import { compact, countBy } from 'lodash'
import moment from 'moment'

const TRADE_DELIMITER = '~'
const SYNTH_DELIMITER = '/'
const NON_SYNTH_DELIMITER = '.'
const SECURE_DELIMITER = '-'

// Formats time in seconds into `dd:hh:mm hrs`
export function formatTime(seconds, hour) {
  seconds = Number(seconds)
  const d = Math.floor(seconds / (3600 * 24))
  const h = Math.floor((seconds % (3600 * 24)) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)

  const comms = (c) => (c > 0 ? ', ' : '')

  const dDisplay = d > 0 ? d + (d === 1 ? ' day' : ' days') : ''
  const hDisplay = h > 0 ? h + (h === 1 ? ' hour' : ' hours') : ''
  let strBuild = dDisplay + comms(d && h) + hDisplay
  const mDisplay = m > 0 ? m + (m === 1 ? ' minute' : ' minutes') : ''
  const sDisplay = s > 0 ? s + (s === 1 ? ' second' : ' seconds') : ''
  if (!hour) {
    strBuild +=
      comms((h && m) || (d && m)) +
      mDisplay +
      comms((m && s) || (d && s) || (h && s)) +
      sDisplay
  }
  return strBuild
}

export function blockTime(blockHeight, hour) {
  const val = blockHeight * 6
  return formatTime(val, hour)
}

export function momentTimeFormat(time) {
  return moment(time).format('MM/DD/YYYY hh:mm:ss A')
}

export function isInternalTx(hash) {
  if (!hash) {
    return true
  }
  return (
    hash ===
    '0000000000000000000000000000000000000000000000000000000000000000' ??
    false
  )
}

/**
 * Sum affiliate fee when in "0/155" format (two affiliates).
 * Returns the sum of parts for interface fee / basis calculation.
 */
export function sumAffiliateFee(fee) {
  if (fee == null || fee === '') return 0
  if (typeof fee === 'number' && !Number.isNaN(fee)) return fee
  const s = String(fee).trim()
  if (s.includes('/')) {
    return s
      .split('/')
      .reduce((sum, part) => sum + (parseInt(part, 10) || 0), 0)
  }
  return parseInt(s, 10) || 0
}

export function parseCosmosTx(ntx) {
  const ret = []
  ntx.tx?.body?.messages?.forEach((el) => {
    const assetName =
      `THOR.${el?.amount?.length > 0 && el.amount[0]?.denom}`.toLocaleUpperCase()
    // Send messages
    switch (el['@type']) {
      case '/types.MsgSend':
        ret.push({
          type: 'Send',
          inout: [
            [
              [
                {
                  is: el?.amount[0],
                  address: el.to_address,
                  outAddress: el.from_address,
                  txID: ntx?.tx_response?.txhash,
                  asset: {
                    name: assetName,
                    amount: el?.amount[0].amount / 10 ** 8,
                  },
                },
              ],
            ],
          ],
          gas: [+ntx?.tx_response?.gas_used / 10 ** 8 + ' ' + assetName],
          date: moment(ntx?.tx_response.timestamp).format(
            'MM/DD/YYYY hh:mm:ss A'
          ),
          height: +ntx?.tx_response.height,
          memo: ntx.tx?.body?.memo,
        })
        break

      // Deposit messages
      case '/types.MsgDeposit':
        ret.push({
          type: 'Deposit/Withdraw',
          inout: [
            [
              {
                is: el?.amount[0],
                address: el.signer,
                txID: ntx?.tx_response?.txhash,
                asset: {
                  name: assetName,
                  amount: el?.amount[0].amount / 10 ** 8,
                },
              },
            ],
          ],
          gas: [+ntx?.tx_response?.gas_used / 10 ** 8 + ' ' + assetName],
          memo: el.memo,
          txID: ntx?.tx_response?.txhash,
          date: moment(ntx?.tx_response.timestamp).format(
            'MM/DD/YYYY, hh:mm:ss A'
          ),
          height: +ntx?.tx_response.height,
        })
        break

      default:
        break
    }
  })

  return ret[0]
}

export function parseExtraSwap(ntx) {
  const {
    tx: { tx: inboundTx },
    out_txs: outTxs,
  } = ntx
  let affiliateFee
  // has affiliate fee
  if (outTxs?.length > 1 && ntx.tx?.out_hashes?.length > 1) {
    const thorTx = outTxs?.find((e) => e.chain === 'THOR')
    affiliateFee = thorTx?.coins
  }

  return {
    inChain: inboundTx?.chain,
    inboundHeight: ntx.tx?.external_observed_height,
    inboundGases: inboundTx?.gas,
    inSigners: ntx.tx?.signers,
    outboundGases: outTxs?.map((e) => e.gas)?.flat(),
    affiliateFee,
    txOutDelay: (ntx.outbound_height - ntx.finalised_height) * 6,
  }
}

function checkSynth(asset) {
  if (!asset) {
    return false
  }
  return isSynthAsset(assetFromString(asset))
}

export function parseMidgardTx(tx) {
  // get action
  const firstTxAction = tx.actions[0]
  const status = tx.actions.map((t) => t.status)

  const res = {
    type: firstTxAction.type,
    inout: [],
    date: new Date(firstTxAction?.date / 10 ** 6),
    height: firstTxAction.height,
    pools: firstTxAction.pools,
    status: status.includes('success') ? 'success' : status[0],
    liquidityFee: firstTxAction.metadata,
    synth: false,
    label: [],
    inAsset: '',
    outAsset: '',
  }

  tx.actions.forEach((txa, i) => {
    const insouts = [
      txa?.in?.map((t) => {
        res.synth = checkSynth(t?.coins[0]?.asset)

        if (t?.coins && t.coins.length > 0) {
          res.inAsset = t.coins[0].asset
        }

        return {
          is: t?.coins[0]?.asset || t?.txID,
          address: t?.address ?? '',
          txID: t?.txID ?? '',
          asset: {
            name: t?.coins[0]?.asset,
            amount: t?.coins[0]?.amount / 10 ** 8,
          },
          status: txa?.status,
          type: txa?.type,
        }
      }),
      txa?.out?.map((t) => {
        if (t?.coins.length <= 0) {
          return {}
        }

        res.synth = checkSynth(t?.coins[0]?.asset)

        if (t?.coins && t.coins.length > 0) {
          res.outAsset = t.coins[0].asset
        }

        return {
          is: t.coins[0]?.asset,
          address: t?.address ?? '',
          txID: t?.txID ?? '',
          asset: {
            name: t?.coins[0]?.asset,
            amount: t?.coins[0]?.amount / 10 ** 8,
          },
          status: txa?.status,
          type: txa?.type,
        }
      }),
    ]

    // ignore noop txs
    if (txa?.metadata?.swap?.memo === 'noop') {
      return
    }

    if (firstTxAction.pools.length > 1) {
      res.inAsset = firstTxAction.pools[0]
      res.outAsset = firstTxAction.pools[1]
    }

    res.inout.push(insouts)
  })

  if (firstTxAction.metadata) {
    res.gas = firstTxAction.metadata[firstTxAction.type]?.networkFees?.map(
      (f) => f.amount / 10 ** 8 + ' ' + f.asset
    )
    res.memo = firstTxAction.metadata[firstTxAction.type]?.memo
    if (res.type === 'swap') {
      const memos = tx.actions?.map((a) => a.metadata?.swap?.memo)
      res.memo = memos.find((m) => m && m !== '' && m !== 'noop')
    }
  }

  const hasAddOrWithdraw = res.inout.find(
    (t) =>
      !!(
        t[0][0].type === 'addLiquidity' || t[0][0].type === 'withdrawLiquidity'
      )
  )
  const isStreamSwap = res.type === 'swap' && res.memo.match(/.+\/\d+/g)
  const isLoanTx =
    res.type === 'swap' &&
    ['loan-', 'loan+', '$-', '$+'].includes(
      res.memo.split(':')[0].toLowerCase()
    )
  // merge two txs one with affilitate fee
  if (res.inout.length > 1 && !hasAddOrWithdraw && !isStreamSwap && !isLoanTx) {
    const ins = res.inout.map((e) => e[0][0])
    const hash = ins.find((e) => !!e.txID).txID
    if (ins.every((e) => e.txID === hash)) {
      if (res.inout[0][1].length > res.inout[1][1]) {
        res.inout[0][0][0].asset.amount += res.inout[1][0][0].asset.amount
        // minBy(res.inout[0][1], e => e.asset.amount).label = 'affiliate fee'
        res.inout.pop()
      } else {
        res.inout[1][0][0].asset.amount += res.inout[0][0][0].asset.amount
        // minBy(res.inout[1][1], e => e.asset.amount).label = 'affiliate fee'
        res.inout.shift()
      }
    }
  }

  if (isStreamSwap) {
    res.label.push('streaming')
  }

  if (isLoanTx) {
    res.label.push('loan tx')
  }

  return res
}

const memoToType = {
  add: 'add',
  '+': 'add',
  withdraw: 'withdraw',
  wd: 'withdraw',
  '-': 'withdraw',
  swap: 'swap',
  s: 'swap',
  '=': 'swap',
  '=<': 'swap',
  '=>': 'swap',
  limito: 'order',
  lo: 'order',
  out: 'outbound',
  donate: 'donate',
  d: 'donate',
  bond: 'bond',
  unbond: 'unbond',
  leave: 'leave',
  'yggdrasil+': 'YggdrasilFund',
  'yggdrasil-': 'YggdrasilReturn',
  reserve: 'TxReserve',
  refund: 'refund',
  migrate: 'migrate',
  ragnarok: 'ragnarok',
  switch: 'switch',
  noop: 'noop',
  consolidate: 'consolidate',
  name: 'thorname',
  n: 'thorname',
  '~': 'thorname',
  '$+': 'loanOpen',
  'loan+': 'loanOpen',
  '$-': 'loanRepayment',
  'loan-': 'loanRepayment',
  'trade+': 'tradeDeposit',
  'trade-': 'tradeWithdraw',
  'pool+': 'runePoolDeposit',
  'pool-': 'runePoolWithdraw',
  'secure+': 'secureDeposit',
  'secure-': 'secureWithdraw',
  exec: 'txExec',
  x: 'txExec',
  tcy: 'tcyClaim',
  'tcy+': 'tcyStake',
  'tcy-': 'tcyUnstake',
  rebond: 'rebond',
}

export function parseMemoToTxType(memo) {
  if (!memo) {
    return 'unknown'
  }

  const parsedMemo = memo?.trim().toLowerCase().split(':', 2)[0]

  return memoToType[parsedMemo] ?? 'unknown'
}

export function parseThornodeStatus(ttx) {
  const inboundConf = ttx?.stages?.inbound_confirmation_counted
  const txAction = ttx?.tx
  const outTx = ttx?.out_txs
  const plannedTx = ttx?.planned_out_txs
  const txType = parseMemoToTxType(ttx?.tx?.memo)

  const res = {
    type: txType,
    inout: [],
    date: undefined,
    height: inboundConf?.counting_start_height,
    pools: [ttx.tx.coins[0].asset],
    status: 'pending',
    liquidityFee: undefined,
    synth: assetFromString(ttx.tx.coins[0].asset).synth,
    label: [],
    memo: txAction.memo,
    gas: txAction?.gas?.map((g) => g.amount / 1e8 + ' ' + g.asset),
    inAsset: ttx.tx.coins[0].asset,
    outAsset: '',
  }

  res.inout = [
    [
      [
        {
          is: txAction?.coins[0]?.asset,
          address: txAction?.from_address ?? '',
          txID:
            txAction?.id ===
              '0000000000000000000000000000000000000000000000000000000000000000'
              ? ''
              : txAction?.id,
          asset: {
            name: txAction?.coins[0]?.asset,
            amount: txAction?.coins[0]?.amount / 10 ** 8,
          },
          status: 'Success',
          type: txType,
        },
      ],
    ],
  ]

  if (outTx && outTx.length > 0) {
    const ts = []
    outTx.forEach((t) => {
      ts.push({
        is: t?.coins[0]?.asset,
        address: t?.to_address ?? '',
        txID: t?.id ?? '',
        asset: {
          name: t?.coins[0]?.asset,
          amount: t?.coins[0]?.amount / 10 ** 8,
        },
        status: 'Success',
        type: txType,
      })

      res.outAsset = t?.coin?.asset
    })
    res.inout[0].push(ts)
  } else if (plannedTx && plannedTx.length > 0) {
    const ts = []
    plannedTx.forEach((t) => {
      ts.push({
        is: t?.coin?.asset,
        address: t?.to_address ?? '',
        txID: '',
        asset: {
          name: t?.coin?.asset,
          amount: t?.coin?.amount / 10 ** 8,
        },
        status: 'pending',
        type: txType,
      })

      res.outAsset = t?.coin?.asset
    })

    res.inout[0].push(ts)
  }

  return res
}

export function synthToAsset(assetString) {
  let asset = assetFromString(assetString.toUpperCase())

  if (assetString === 'rune') {
    asset = assetFromString('THOR.RUNE')
  }

  if (!asset) {
    return
  }

  if (!isSynthAsset(asset)) {
    return assetToString(asset)
  }

  asset.synth = false

  return assetToString(asset)
}

export function assetToTrade(str) {
  if (typeof str === 'object') {
    str = assetToString(str)
  }

  return str.replace('.', '~')
}

export function assetToSecure(str) {
  if (typeof str === 'object') {
    str = assetToString(str)
  }

  return str?.replace('.', '-') ?? str
}

export function tradeToAsset(str) {
  if (typeof str === 'object') {
    str = assetToString(str)
  }

  return str.replace('~', '.')
}

export function securedToAsset(str) {
  if (typeof str === 'object') {
    str = assetToString(str)
  }

  return str.replace('-', '.')
}

export function curFormat(number) {
  return this.$options.filters.currency(number)
}

export function formatAsset(asset) {
  return asset.length > 10 ? asset.slice(0, 14) + '...' : asset
}

export function addressFormat(string, number = 6, isOnlyLast = false) {
  if (!string) {
    return string
  }
  return (
    (isOnlyLast ? '' : string.slice(0, number) + '...') + string.slice(-number)
  )
}

let supportedChains = []

export function availableChains(nodes) {
  return compact(
    nodes?.map((n) =>
      Object.keys(n?.scanner ?? {}).filter((chain) => chain !== 'THOR')
    )
  ).reduce((a, b) => (a?.length >= b?.length ? a : b), 0)
}

export function observeredChains(nodes) {
  supportedChains = availableChains(nodes)
  const majorityHeight = {}
  for (const chain of supportedChains) {
    const heights = countBy(
      nodes
        .map((item) => item.observe_chains)
        .filter((item) => item !== null)
        .map((item) => item.filter((i) => i.chain === chain)[0]?.height ?? 0),
      (height) => {
        return height
      }
    )
    majorityHeight[chain] = Number(
      Object.keys(heights).reduce((a, b) => (heights[a] > heights[b] ? a : b))
    )
  }
  return majorityHeight
}

export function fillNodeData(nodes, el, index) {
  if (!el) {
    return
  }
  let rank
  if (index !== undefined) {
    rank = index + 1
  }
  nodes.push({
    address: el.node_address,
    ip: el.ip_address,
    status: el.status,
    version: el.version,
    slash: Number.parseInt(el.slash_points),
    award: (Number.parseFloat(el.current_award) / 10 ** 8).toFixed(2),
    providers: el.bond_providers?.providers,
    total_bond: el.total_bond / 10 ** 8 < 0.01 ? 0 : el.total_bond / 10 ** 8,
    behind: el.behind,
    healthy: el.healthy,
    age: el.age,
    apy: el.apy,
    location:
      { code: el?.countryCode, region: el?.regionName, city: el?.city } ??
      undefined,
    isp: el.isp,
    org: el.org,
    jail: el.jail,
    score: el.slash_points ? (1e4 / el.slash_points).toFixed(4) : 0,
    leave: el.requested_to_leave,
    fee: el.bond_providers?.node_operator_fee / 1e4,
    operator: el.node_operator_address,
    vault: el.vaultMembership,
    preflight: el.preflight_status,
    missing_blocks: el.missing_blocks,
    rpcHealth: el.rpcHealth,
    bifrostHealth: el.bifrostHealth,
    ...(rank && { rank }),
  })
}

export function runeCur() {
  return AssetCurrencySymbol.RUNE
}

// derived directly from thornode `chain.go`
export function defaultCoinBase(chain) {
  switch (chain) {
    case 'BTC':
      return 6.25
    case 'LTC':
      return 12.5
    case 'BCH':
      return 6.25
    case 'DOGE':
      return 10000
    default:
      return 0
  }
}

// derived directly from thornode `chain.go`
export function approxBlockSeconds(chain) {
  switch (chain) {
    case 'BTC':
      return 600
    case 'LTC':
      return 150
    case 'BCH':
      return 600
    case 'DOGE':
      return 60
    case 'ETH':
      return 12
    case 'AVAX':
      return 3
    case 'BNB':
      return 0.5
    case 'GAIA':
      return 6
    case 'THOR':
      return 6
    default:
      return 0
  }
}

// Mirrors thornode's own memo short codes (common/asset.go `Asset.ShortCode`,
// resolved by `NewAssetWithShortCodes` before the memo's asset is parsed).
// Some codes are two characters ('tr', 'ta', 'do', 'ad'), so the lookup below
// can't assume a single letter — a swap memo like `=:o:<addr>` (SOL.SOL) or
// `=:tr:<addr>` (TRON.TRX) otherwise falls through unparsed and leaves the
// target asset undefined for the whole tx page.
const hashMapShorts = {
  a: 'AVAX.AVAX',
  ad: 'ADA.ADA',
  b: 'BTC.BTC',
  c: 'BCH.BCH',
  d: 'DOGE.DOGE',
  do: 'DOT.DOT',
  e: 'ETH.ETH',
  f: 'BASE.ETH',
  g: 'GAIA.ATOM',
  l: 'LTC.LTC',
  m: 'XMR.XMR',
  n: 'BNB.BNB',
  o: 'SOL.SOL',
  p: 'POL.POL',
  r: 'THOR.RUNE',
  s: 'BSC.BNB',
  ta: 'TAO.TAO',
  tr: 'TRON.TRX',
  u: 'SUI.SUI',
  x: 'XRP.XRP',
  z: 'ZEC.ZEC',
}

export function shortAssetName(name) {
  if (typeof name !== 'string' || name.length > 2) {
    return name
  }

  return hashMapShorts[name.toLowerCase()] || name
}

function convertNamiToAsset(assetStr) {
  switch (assetStr.toLowerCase()) {
    case 'nav-thor1mlphkryw5g54yfkrp6xpqzlpv4f8wh6hyw27yyg4z2els8a9gxpqhfhekt-rcpt':
      return 'yRUNE'
    case 'nav-thor1h0hr0rm3dawkedh44hlrmgvya6plsryehcr46yda2vj0wfwgq5xqrs86px-rcpt':
      return 'yTCY'
    case 'fixed-thor1yqf5spdv8c4088zmvqsg32eq63fzepsjvntahdk0ek0yjnkt3qdqftp3lc-rcpt':
      return 'RJI'
    default:
      return undefined
  }
}

export function assetFromString(s) {
  if (typeof s === 'object') {
    return s
  }

  // Callers routinely hand this an asset that failed to resolve upstream
  // (an unknown memo short code, a missing coin). Returning null keeps that
  // a rendering gap instead of a TypeError that takes the whole page down.
  if (typeof s !== 'string' || !s) {
    return null
  }

  if (s.toUpperCase() === 'TCY') {
    return {
      chain: 'THOR',
      symbol: 'TCY',
      ticker: 'TCY',
      synth: false,
      trade: false,
      secure: false,
    }
  }

  if (s.toUpperCase() === 'RUNE') {
    return {
      chain: 'THOR',
      symbol: 'RUNE',
      ticker: 'RUNE',
      synth: false,
      trade: false,
      secure: false,
    }
  }

  if (s.toUpperCase() === 'NAMI') {
    return {
      chain: 'THOR',
      symbol: 'NAMI',
      ticker: 'NAMI',
      synth: false,
      trade: false,
      secure: false,
    }
  }

  if (s.toUpperCase() === 'AUTO') {
    return {
      chain: 'THOR',
      symbol: 'AUTO',
      ticker: 'AUTO',
      synth: false,
      trade: false,
      secure: false,
    }
  }

  if (s.toUpperCase() === 'LQDY') {
    return {
      chain: 'THOR',
      symbol: 'LQDY',
      ticker: 'LQDY',
      synth: false,
      trade: false,
      secure: false,
    }
  }

  // nami index
  if (s.toLowerCase().startsWith('x/nami-index-')) {
    const symbol = s.substring('x/nami-index-'.length).toUpperCase()
    const converted = convertNamiToAsset(symbol)
    return {
      chain: 'THOR',
      symbol: converted ?? symbol,
      ticker: converted ?? symbol,
      synth: false,
      trade: false,
      secure: false,
    }
  }

  // Handle "x/brune" denom
  if (s.toLowerCase() === 'x/brune') {
    return {
      chain: 'THOR',
      symbol: 'BRUNE',
      ticker: 'BRUNE',
      synth: false,
      trade: false,
      secure: false,
    }
  }

  // Handle "x/staking-" denoms
  if (s.toLowerCase().startsWith('x/staking-')) {
    const id = s.substring('x/staking-'.length)
    const sAsset = assetFromString(id)
    const symbol = 's' + sAsset?.symbol?.toUpperCase()
    return {
      chain: 'THOR',
      symbol,
      ticker: symbol,
      synth: false,
      trade: false,
      secure: false,
      type: 'native',
    }
  }

  // Handle "x/bow-xyk-" denoms (best effort, without Bow deployments lookup)
  if (s.toLowerCase().startsWith('x/bow-xyk-')) {
    const id = s.substring('x/bow-xyk-'.length)
    const firstDash = id.indexOf('-')
    let x, y
    if (id.indexOf('.') > 0 || id.indexOf('/') > 0) {
      x = id.substring(0, firstDash)
      y = id.substring(firstDash + 1)
    } else {
      const secondDash = id.indexOf('-', firstDash + 1)
      x = id.substring(0, secondDash)
      y = id.substring(secondDash + 1)
    }
    if (x && y) {
      const xAsset = assetFromString(x)
      const yAsset = assetFromString(y)
      if (xAsset && yAsset) {
        return {
          chain: 'THOR',
          symbol: `${xAsset.symbol}/${yAsset.symbol}`,
          ticker: `${xAsset.ticker}/${yAsset.ticker} LP`,
          synth: false,
          trade: false,
          secure: false,
          id: s,
          type: 'native',
        }
      }
    }
    return s
  }

  // Add support for "x/" prefix for THORChain assets
  if (s.toLowerCase().startsWith('x/')) {
    const symbol = s.substring(2).toUpperCase()
    return {
      chain: 'THOR',
      symbol,
      ticker: symbol,
      synth: false,
      trade: false,
      secure: false,
    }
  }

  const isSynth = s.includes(SYNTH_DELIMITER)
  let delimiter = isSynth ? SYNTH_DELIMITER : NON_SYNTH_DELIMITER
  const isTrade = s.includes(TRADE_DELIMITER)
  const isSecure =
    s.includes(SECURE_DELIMITER) &&
    !s.includes(NON_SYNTH_DELIMITER) &&
    !s.includes(TRADE_DELIMITER) &&
    !s.includes(SYNTH_DELIMITER)
  delimiter = isTrade
    ? TRADE_DELIMITER
    : isSecure
      ? SECURE_DELIMITER
      : delimiter
  const data = s.split(delimiter)
  if (data.length <= 1 || data[1]?.length < 1) {
    return null
  }

  const chain = data[0]
  const symbol = data[1] + (data.length > 2 ? '-' + data[2] : '')
  const ticker = isSecure ? data[1] : symbol.split('-')[0]
  const address = isSecure ? '' : (symbol.split('-')[1] ?? '')

  return {
    chain,
    symbol,
    ticker,
    address,
    synth: isSynth,
    trade: isTrade,
    secure: isSecure,
  }
}

export function assetToString({ chain, synth, trade, symbol, secure }) {
  let delimiter = synth ? SYNTH_DELIMITER : NON_SYNTH_DELIMITER
  delimiter = trade ? TRADE_DELIMITER : delimiter
  delimiter = secure ? SECURE_DELIMITER : delimiter
  return `${chain}${delimiter}${symbol}`
}

// Midgard returns these as entries in the earnings `pools` array, but they are
// not pools. They are protocol-level reserve allocations that Midgard also sums
// into `liquidityEarnings`, so they must be excluded from any "pool earnings"
// list and subtracted from `liquidityEarnings` before it is shown as LP income.
export const RESERVE_REWARD_POOLS = [
  'income_burn',
  'dev_fund_reward',
  'tcy_stake_reward',
  'marketing_fund_reward',
  'pol_reserve_reward',
]

// Human readable labels for the entries above
export const RESERVE_REWARD_LABELS = {
  income_burn: 'System Burn',
  dev_fund_reward: 'Dev Fund',
  tcy_stake_reward: 'TCY Stake Reward',
  marketing_fund_reward: 'Marketing Fund',
  pol_reserve_reward: 'POL Reserve Reward',
}

// Accepts either a pool name or an earnings entry ({ pool, earnings })
export function isReserveReward(p) {
  return RESERVE_REWARD_POOLS.includes(typeof p === 'string' ? p : p?.pool)
}

export function isRealPool(p) {
  return !isReserveReward(p)
}

// Total RUNE (1e8) that Midgard folded into `liquidityEarnings` but that never
// reached liquidity providers.
export function reserveRewardTotal(interval) {
  return (interval?.pools ?? []).reduce(
    (a, p) => a + (isReserveReward(p) ? +p.earnings || 0 : 0),
    0
  )
}

// `liquidityEarnings` with the reserve allocations removed: actual LP income.
export function realLiquidityEarnings(interval) {
  return +interval?.liquidityEarnings - reserveRewardTotal(interval)
}

export const nameMapping = {
  t: ['t', 'T', 'thor160yye65pf9rzwrgqmtgav69n6zlsyfpgm9a7xk', 'tl', 'ts'],
  ti: ['ti', 'te', 'tr', 'td', 'tb', 't1'],
  va: ['va', 'vi', 'v0'],
  wr: ['wr', 'w1', 'tgt', 'thor1a427q3v96psuj4fnughdw8glt5r7j38lj7rkp8'],
  eld: ['eld', 'Eldorito'],
  rg: ['rg', 'ro'],
  // swap.thorchain.org: its swaps carry `sto` or `sto/x3`
  sto: ['sto', 'x3'],
}

export const affiliateList = () => {
  const multipleAffiliates = [
    ...Object.entries(nameMapping).map(([id, thornames]) => ({
      id,
      thornames: thornames.filter((name) => !name.includes('/')),
    })),
  ]

  let thornames = []
  Object.values(nameMapping).forEach((names) => {
    thornames = thornames.concat(names)
  })

  Object.entries(affiliateMap).forEach(([id, _]) => {
    if (!thornames.includes(id)) {
      thornames.push(id)
      multipleAffiliates.push({
        id,
        thornames: [id],
      })
    }
  })

  return multipleAffiliates
}

export const interfaces = {
  thorchain: {
    name: 'THORChain',
    icon: 'thorchain-interface',
  },
  thorswap: {
    name: 'THORSwap',
    icon: 'thorswap',
  },
  shapeshift: {
    name: 'Shapeshift',
    icon: 'shapeshift',
  },
  trustwallet: {
    name: 'Trust Wallet',
    icon: 'trustwallet',
  },
  thorwallet: {
    name: 'THORWallet',
    icon: 'thorwallet',
  },
  xdefi: {
    name: 'Ctrl',
    icon: 'ctrl',
  },
  asgardex: {
    name: 'ASGARDEX',
    icon: 'asgardex',
  },
  lifi: {
    name: 'LIFI',
    icon: 'lifi',
  },
  edge: {
    name: 'Edge Wallet',
    icon: 'edge',
  },
  okx: {
    name: 'OKX',
    icon: 'okx',
  },
  onekey: {
    name: 'One Key',
    icon: 'onekey',
  },
  symbiosis: {
    name: 'Symbiosis',
    icon: 'symbiosis',
  },
  defispot: {
    name: 'Defispot',
    icon: 'defispot',
  },
  vultisig: {
    name: 'Vultisig',
    icon: 'vultisig',
  },
  eldorito: {
    name: 'ELDORITO',
    icon: 'eldorito',
  },
  ll: {
    name: 'Live Ledger',
    icon: 'ledger',
  },
  zengo: {
    name: 'Zengo',
    icon: 'zengo',
  },
  dh: {
    name: 'Depouch',
    icon: 'depouch',
  },
  cakewallet: {
    name: 'CakeWallet',
    icon: 'cakewallet',
  },
  rango: {
    name: 'Rango Exchange',
    icon: 'rango',
  },
  sk: {
    name: 'SwapKit',
    icon: 'swapkit',
  },
  is: {
    name: 'InstaSwap',
    icon: 'instaswap',
  },
  bgw: {
    name: 'BitGet Wallet',
    icon: 'bgw',
  },
  fortuna: {
    name: 'Fortuna Swap',
    icon: 'fortunaswap',
  },
  tps: {
    name: 'Token Pocket',
    icon: 'tokenpocket',
  },
  moca: {
    name: 'Moca',
    icon: 'moca',
    addName: true,
  },
  gemwallet: {
    name: 'GemWallet',
    icon: 'gemwallet',
  },
  rujira: {
    name: 'Rujira',
    icon: 'rujira',
  },
  leo: {
    name: 'LEO Dex',
    icon: 'Leodex',
  },
  nativeswap: {
    name: 'Native Swap',
    icon: 'nativeswap',
  },
  clypto: {
    name: 'Clypto',
    icon: 'clypto',
    addName: true,
  },
  coolwallet: {
    name: 'Coolwallet',
    icon: 'coolwallet',
  },
  zypto: {
    name: 'Zypto',
    icon: 'zypto',
  },
  burrito: {
    name: 'Burrito Wallet',
    icon: 'burrito',
  },
  astrolescent: {
    name: 'Astrolescent',
    icon: 'astrolescent',
  },
  safepal: {
    name: 'SafePal',
    icon: 'safepal',
  },
  biorbank: {
    name: 'BiorBank',
    icon: 'biorbank',
  },
  coin98: {
    name: 'Coin98',
    icon: 'coin98',
  },
  keystone: {
    name: 'Keystone',
    icon: 'keystone',
  },
  coinex: {
    name: 'Coinex Wallet',
    icon: 'coinex',
  },
  xverse: {
    name: 'Xverse',
    icon: 'xverse',
  },
  orangerock: {
    name: 'OrangeRock',
    icon: 'orangerock',
  },
  xchain: {
    name: 'XChainJS',
    icon: 'xchain',
  },
  tangem: {
    name: 'Tangem',
    icon: 'tangem',
  },
  ledger: {
    name: 'Ledger',
    icon: 'ledger',
  },
  wagmi: {
    name: 'WAGMI',
    icon: 'wagmi',
  },
  ironwallet: {
    name: 'IronWallet',
    icon: 'ironwallet',
  },
  cacaoswap: {
    name: 'CacaoSwap',
    icon: 'cacaoswap',
  },
  unstoppable: {
    name: 'Unstoppable',
    icon: 'unstoppable',
  },
  thordex: {
    name: 'THORDex',
    icon: 'thordex',
  },
  snow: {
    name: 'Snow',
    icon: 'snow',
  },
}

export const affiliateMap = {
  ti: interfaces.trustwallet,
  td: interfaces.trustwallet,
  tr: interfaces.trustwallet,
  te: interfaces.trustwallet,
  tb: interfaces.trustwallet,
  t1: interfaces.trustwallet,
  wr: interfaces.thorwallet,
  w1: interfaces.thorwallet,
  tgt: interfaces.thorwallet,
  t: interfaces.thorswap,
  T: interfaces.thorswap,
  tl: interfaces.thorswap,
  ts: interfaces.thorswap,
  ss: interfaces.shapeshift,
  xdf: interfaces.xdefi,
  dx: interfaces.asgardex,
  lifi: interfaces.lifi,
  ej: interfaces.edge,
  okw: interfaces.okx,
  oky: interfaces.onekey,
  sy: interfaces.symbiosis,
  eld: interfaces.eldorito,
  Eldorito: interfaces.eldorito,
  v0: interfaces.vultisig,
  va: interfaces.vultisig,
  vi: interfaces.vultisig,
  ll: interfaces.ll,
  zengo: interfaces.zengo,
  cakewallet: interfaces.cakewallet,
  rg: interfaces.rango,
  ro: interfaces.rango,
  sk: interfaces.sk,
  is: interfaces.is,
  ds: interfaces.defispot,
  bgw: interfaces.bgw,
  fs: interfaces.fortuna,
  tps: interfaces.tps,
  moca: interfaces.moca,
  '-_': interfaces.sk,
  g1: interfaces.gemwallet,
  thor1xmaggkcln5m5fnha2780xrdrulmplvfrz6wj3l: interfaces.shapeshift,
  rj: interfaces.rujira,
  leo: interfaces.leo,
  dh: interfaces.dh,
  ns: interfaces.nativeswap,
  '-t': interfaces.thorswap,
  sto: interfaces.thorchain,
  x3: interfaces.thorchain,
  c1: interfaces.clypto,
  cbx: interfaces.coolwallet,
  zyp: interfaces.zypto,
  burrito: interfaces.burrito,
  dp: interfaces.astrolescent,
  hvl: interfaces.safepal,
  byb: interfaces.biorbank,
  c98: interfaces.coin98,
  kns: interfaces.keystone,
  mis: interfaces.coinex,
  xv: interfaces.xverse,
  ahi: interfaces.xdefi,
  bdc: interfaces.orangerock,
  xc: interfaces.xchain,
  tan: interfaces.tangem,
  l1: interfaces.ledger,
  wgm: interfaces.wagmi,
  few: interfaces.ironwallet,
  asgardex: interfaces.asgardex,
  shapeshift: interfaces.shapeshift,
  thorwallet: interfaces.thorwallet,
  ma: interfaces.moca,
  bk: interfaces.bgw,
  tdex: interfaces.thordex,
  'te-ios': interfaces.trustwallet,
  matias: interfaces.thorwallet,
  cs: interfaces.cacaoswap,
  hrz: interfaces.unstoppable,
  snow: interfaces.snow,
}

const bitcoinExplorer = 'https://www.bitcoin.com/explorer/'

export function explorerLinkAttrs(href, rel = 'noopener noreferrer') {
  return {
    href,
    rel: href?.startsWith(bitcoinExplorer) ? 'noopener sponsored' : rel,
  }
}

export function getExplorerAddressUrl(chain, query, type) {
  let isAddress = true
  if (type === 'hash') {
    isAddress = false
  }

  if (!isAddress && query.includes('-')) {
    query = query.split('-')[0]
  }

  switch (chain) {
    case 'BCH':
      return isAddress
        ? `https://www.blockchain.com/explorer/addresses/bch/${query}`
        : `https://www.blockchain.com/explorer/transactions/bch/${query}`
    case 'BTC':
      return isAddress
        ? `${bitcoinExplorer}btc/address/${query}`
        : `${bitcoinExplorer}btc/tx/${query}`
    case 'ETH':
      return isAddress
        ? `https://etherscan.io/address/${query}`
        : `https://etherscan.io/tx/0x${query}`
    case 'BSC':
      return isAddress
        ? `https://bscscan.com/address/${query}`
        : `https://bscscan.com/tx/0x${query}`
    case 'AVAX':
      return isAddress
        ? `https://snowtrace.io/address/${query}`
        : `https://snowtrace.io/tx/0x${query}`
    case 'DOGE':
      return isAddress
        ? `https://blockchair.com/dogecoin/address/${query}`
        : `https://blockchair.com/dogecoin/transaction/${query}`
    case 'ATOM':
    case 'GAIA':
      return isAddress
        ? `https://www.mintscan.io/cosmos/address/${query}`
        : `https://www.mintscan.io/cosmos/tx/${query}`
    case 'LTC':
      return isAddress
        ? `https://blockchair.com/litecoin/address/${query}`
        : `https://blockchair.com/litecoin/transaction/${query}`
    case 'ZEC':
      return isAddress
        ? `https://zecblock.com/address/${query}`
        : `https://zecblock.com/tx/${query}`
    case 'BASE':
      return isAddress
        ? `https://basescan.org/address/${query}`
        : `https://basescan.org/tx/0x${query}`
    case 'XRP':
      return isAddress
        ? `https://xrpscan.com/account/${query}`
        : `https://xrpscan.com/tx/${query}`
    case 'TRON':
      return isAddress
        ? `https://tronscan.org/#/address/${query}`
        : `https://tronscan.org/#/transaction/${query}`
    case 'SOL':
      return isAddress
        ? `https://solscan.io/address/${query}`
        : `https://solscan.io/tx/${query}`
    case 'XMR':
      // Monero addresses are private: explorers can only look up transactions.
      return isAddress ? undefined : `https://xmrchain.net/tx/${query}`
    default:
      break
  }
}

// A tx-hash link for a specific leg's own asset — used for inbound/outbound
// links on the tx-detail hero pages. A trade/secure/synth asset's notation
// carries its underlying chain (e.g. BTC~BTC), but the hash itself is a
// THORChain-native tx, not an on-chain BTC one (same guard Accordion.vue's
// own getUrl uses) — and THOR-chain legs (native RUNE) have no external
// explorer either way, since getExplorerAddressUrl has no THOR case. Both
// return null rather than a wrong/broken link.
export function getLegExplorerUrl(assetStr, hash) {
  if (!assetStr || !hash) return null
  try {
    const parsed = assetFromString(assetStr)
    if (parsed?.synth || parsed?.trade || parsed?.secure) return null
    return getExplorerAddressUrl(parsed?.chain, hash, 'hash') || null
  } catch (error) {
    return null
  }
}

export const darkTheme = {
  color: [
    '#63fdd9',
    '#00ccff',
    '#f3ba2f',
    '#ff4954',
    '#FFF960',
    '#07C86E',
    '#845EC2',
    '#F2F4F7',
  ],
  backgroundColor: 'rgba(0,0,0,0)',
  textStyle: {},
  title: {
    textStyle: {
      color: '#e6e6e6',
    },
    subtextStyle: {
      color: '#9f9f9f',
    },
  },
  line: {
    itemStyle: {
      borderWidth: '2',
    },
    lineStyle: {
      width: '2',
    },
    symbolSize: '4',
    symbol: 'circle',
    smooth: true,
  },
  radar: {
    itemStyle: {
      borderWidth: '2',
    },
    lineStyle: {
      width: '2',
    },
    symbolSize: '4',
    symbol: 'circle',
    smooth: true,
  },
  bar: {
    itemStyle: {
      barBorderWidth: '0',
      barBorderColor: 'transparent',
    },
  },
  pie: {
    label: {
      color: '#fff',
    },
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  scatter: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  boxplot: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  parallel: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  sankey: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  funnel: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  gauge: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  candlestick: {
    itemStyle: {
      color: '#eb5454',
      color0: '#47b262',
      borderColor: '#eb5454',
      borderColor0: '#47b262',
      borderWidth: 1,
    },
  },
  graph: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
    lineStyle: {
      width: 1,
      color: '#aaaaaa',
    },
    symbolSize: '4',
    symbol: 'circle',
    smooth: true,
    color: ['#63fdd9', '#00ccff', '#f3ba2f', '#ff4954'],
    label: {
      color: '#9f9f9f',
    },
  },
  map: {
    itemStyle: {
      areaColor: '#eee',
      borderColor: '#444',
      borderWidth: 0.5,
    },
    label: {
      color: '#000',
    },
    emphasis: {
      itemStyle: {
        areaColor: 'rgba(255,215,0,0.8)',
        borderColor: '#444',
        borderWidth: 1,
      },
      label: {
        color: 'rgb(100,0,0)',
      },
    },
  },
  geo: {
    itemStyle: {
      areaColor: '#eee',
      borderColor: '#444',
      borderWidth: 0.5,
    },
    label: {
      color: '#000',
    },
    emphasis: {
      itemStyle: {
        areaColor: 'rgba(255,215,0,0.8)',
        borderColor: '#444',
        borderWidth: 1,
      },
      label: {
        color: 'rgb(100,0,0)',
      },
    },
  },
  categoryAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#9f9f9f',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#9f9f9f',
      },
    },
    axisLabel: {
      show: true,
      color: '#9f9f9f',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#9f9f9f'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  valueAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#9f9f9f',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#9f9f9f',
      },
    },
    axisLabel: {
      show: true,
      color: '#9f9f9f',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#9f9f9f'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  logAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#9f9f9f',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#9f9f9f',
      },
    },
    axisLabel: {
      show: true,
      color: '#9f9f9f',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#9f9f9f'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  timeAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#9f9f9f',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#9f9f9f',
      },
    },
    axisLabel: {
      show: true,
      color: '#9f9f9f',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#9f9f9f'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  toolbox: {
    iconStyle: {
      borderColor: '#9f9f9f',
    },
    emphasis: {
      iconStyle: {
        borderColor: '#666666',
      },
    },
  },
  legend: {
    textStyle: {
      color: '#9f9f9f',
    },
  },
  tooltip: {
    backgroundColor: '#0d0f12',
    borderColor: '#263238',
    textStyle: {
      color: '#e6e6e6',
      fontFamily: 'Montserrat',
    },
    axisPointer: {
      lineStyle: {
        color: '#e6e6e6',
        width: 1,
      },
      crossStyle: {
        color: '#e6e6e6',
        width: 1,
      },
    },
  },
  timeline: {
    lineStyle: {
      color: 'rgb(74,85,104)',
      width: 2,
    },
    itemStyle: {
      color: 'rgb(74,85,104)',
      borderWidth: 1,
    },
    controlStyle: {
      color: 'rgb(74,85,104)',
      borderColor: 'rgb(74,85,104)',
      borderWidth: 1,
    },
    checkpointStyle: {
      color: '#3ca38b',
      borderColor: '#ffffff',
    },
    label: {
      color: 'rgb(74,85,104)',
    },
    emphasis: {
      itemStyle: {
        color: '#ffffff',
      },
      controlStyle: {
        color: 'rgb(74,85,104)',
        borderColor: 'rgb(74,85,104)',
        borderWidth: 1,
      },
      label: {
        color: 'rgb(74,85,104)',
      },
    },
  },
  visualMap: {
    color: ['#3ca38b', '#00ccff', '#f3ba2f'],
  },
  dataZoom: {
    handleSize: 'undefined%',
    textStyle: {},
  },
  markPoint: {
    label: {
      color: '#9f9f9f',
    },
    emphasis: {
      label: {
        color: '#9f9f9f',
      },
    },
  },
}

export const lightTheme = {
  color: [
    '#3ca38b',
    '#00ccff',
    '#f3ba2f',
    '#ff4954',
    '#FFF960',
    '#07C86E',
    '#845EC2',
    '#FF9671',
  ],
  backgroundColor: 'rgba(0,0,0,0)',
  textStyle: {},
  title: {
    textStyle: {
      color: '#e6e6e6',
    },
    subtextStyle: {
      color: '#9f9f9f',
    },
  },
  line: {
    itemStyle: {
      borderWidth: '2',
    },
    lineStyle: {
      width: '2',
    },
    symbolSize: '4',
    symbol: 'circle',
    smooth: true,
  },
  radar: {
    itemStyle: {
      borderWidth: '2',
    },
    lineStyle: {
      width: '2',
    },
    symbolSize: '4',
    symbol: 'circle',
    smooth: true,
  },
  bar: {
    itemStyle: {
      barBorderWidth: '0',
      barBorderColor: 'transparent',
    },
  },
  pie: {
    label: {
      color: '#000',
    },
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  scatter: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  boxplot: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  parallel: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  sankey: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  funnel: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  gauge: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  candlestick: {
    itemStyle: {
      color: '#eb5454',
      color0: '#47b262',
      borderColor: '#eb5454',
      borderColor0: '#47b262',
      borderWidth: 1,
    },
  },
  graph: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
    lineStyle: {
      width: 1,
      color: '#aaaaaa',
    },
    symbolSize: '4',
    symbol: 'circle',
    smooth: true,
    color: ['#3ca38b', '#00ccff', '#f3ba2f', '#ff4954'],
    label: {
      color: '#9f9f9f',
    },
  },
  map: {
    itemStyle: {
      areaColor: '#eee',
      borderColor: '#444',
      borderWidth: 0.5,
    },
    label: {
      color: '#000',
    },
    emphasis: {
      itemStyle: {
        areaColor: 'rgba(255,215,0,0.8)',
        borderColor: '#444',
        borderWidth: 1,
      },
      label: {
        color: 'rgb(100,0,0)',
      },
    },
  },
  geo: {
    itemStyle: {
      areaColor: '#eee',
      borderColor: '#444',
      borderWidth: 0.5,
    },
    label: {
      color: '#000',
    },
    emphasis: {
      itemStyle: {
        areaColor: 'rgba(255,215,0,0.8)',
        borderColor: '#444',
        borderWidth: 1,
      },
      label: {
        color: 'rgb(100,0,0)',
      },
    },
  },
  categoryAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#6E7079',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#6E7079',
      },
    },
    axisLabel: {
      show: true,
      color: '#6E7079',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#E0E6F1'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  valueAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#6E7079',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#6E7079',
      },
    },
    axisLabel: {
      show: true,
      color: '#6E7079',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#E0E6F1'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  logAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#6E7079',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#6E7079',
      },
    },
    axisLabel: {
      show: true,
      color: '#6E7079',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#E0E6F1'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  timeAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#6E7079',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#6E7079',
      },
    },
    axisLabel: {
      show: true,
      color: '#6E7079',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#E0E6F1'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  toolbox: {
    iconStyle: {
      borderColor: '#e6e6e6',
    },
    emphasis: {
      iconStyle: {
        borderColor: '#666666',
      },
    },
  },
  legend: {
    textStyle: {
      color: '#333333',
    },
  },
  tooltip: {
    backgroundColor: '#fff',
    borderColor: '#cccccc',
    textStyle: {
      color: 'rgb(26, 32, 44)',
      fontFamily: 'Montserrat',
    },
    axisPointer: {
      lineStyle: {
        color: '#cccccc',
        width: 1,
      },
      crossStyle: {
        color: '#cccccc',
        width: 1,
      },
    },
  },
  timeline: {
    lineStyle: {
      color: 'rgb(74,85,104)',
      width: 2,
    },
    itemStyle: {
      color: 'rgb(74,85,104)',
      borderWidth: 1,
    },
    controlStyle: {
      color: 'rgb(74,85,104)',
      borderColor: 'rgb(74,85,104)',
      borderWidth: 1,
    },
    checkpointStyle: {
      color: '#3ca38b',
      borderColor: '#ffffff',
    },
    label: {
      color: 'rgb(74,85,104)',
    },
    emphasis: {
      itemStyle: {
        color: '#ffffff',
      },
      controlStyle: {
        color: 'rgb(74,85,104)',
        borderColor: 'rgb(74,85,104)',
        borderWidth: 1,
      },
      label: {
        color: 'rgb(74,85,104)',
      },
    },
  },
  visualMap: {
    color: ['#3ca38b', '#00ccff', '#f3ba2f'],
  },
  dataZoom: {
    handleSize: 'undefined%',
    textStyle: {},
  },
  markPoint: {
    label: {
      color: '#9f9f9f',
    },
    emphasis: {
      label: {
        color: '#9f9f9f',
      },
    },
  },
}

export const blueElectraTheme = {
  color: [
    '#70FFBE',
    '#45AFF4',
    '#f3ba2f',
    '#F3B3A6',
    '#07C86E',
    '#FFF960',
    '#845EC2',
    '#F2F4F7',
  ],
  backgroundColor: 'rgba(0,0,0,0)',
  textStyle: {},
  title: {
    textStyle: {
      color: '#e6e6e6',
    },
    subtextStyle: {
      color: '#9f9f9f',
    },
  },
  line: {
    itemStyle: {
      borderWidth: '2',
    },
    lineStyle: {
      width: '2',
    },
    symbolSize: '4',
    symbol: 'circle',
    smooth: true,
  },
  radar: {
    itemStyle: {
      borderWidth: '2',
    },
    lineStyle: {
      width: '2',
    },
    symbolSize: '4',
    symbol: 'circle',
    smooth: true,
  },
  bar: {
    itemStyle: {
      barBorderWidth: '0',
      barBorderColor: 'transparent',
    },
  },
  pie: {
    label: {
      color: '#fff',
    },
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  scatter: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  boxplot: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  parallel: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  sankey: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  funnel: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  gauge: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
  },
  candlestick: {
    itemStyle: {
      color: '#eb5454',
      color0: '#47b262',
      borderColor: '#eb5454',
      borderColor0: '#47b262',
      borderWidth: 1,
    },
  },
  graph: {
    itemStyle: {
      borderWidth: '0',
      borderColor: 'transparent',
    },
    lineStyle: {
      width: 1,
      color: '#aaaaaa',
    },
    symbolSize: '4',
    symbol: 'circle',
    smooth: true,
    color: ['#63fdd9', '#00ccff', '#f3ba2f', '#ff4954'],
    label: {
      color: '#9f9f9f',
    },
  },
  map: {
    itemStyle: {
      areaColor: '#eee',
      borderColor: '#444',
      borderWidth: 0.5,
    },
    label: {
      color: '#000',
    },
    emphasis: {
      itemStyle: {
        areaColor: 'rgba(255,215,0,0.8)',
        borderColor: '#444',
        borderWidth: 1,
      },
      label: {
        color: 'rgb(100,0,0)',
      },
    },
  },
  geo: {
    itemStyle: {
      areaColor: '#eee',
      borderColor: '#444',
      borderWidth: 0.5,
    },
    label: {
      color: '#000',
    },
    emphasis: {
      itemStyle: {
        areaColor: 'rgba(255,215,0,0.8)',
        borderColor: '#444',
        borderWidth: 1,
      },
      label: {
        color: 'rgb(100,0,0)',
      },
    },
  },
  categoryAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#e6e6e6',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#e6e6e6',
      },
    },
    axisLabel: {
      show: true,
      color: '#e6e6e6',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#E0E6F1'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  valueAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#e6e6e6',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#e6e6e6',
      },
    },
    axisLabel: {
      show: true,
      color: '#e6e6e6',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#E0E6F1'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  logAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#e6e6e6',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#e6e6e6',
      },
    },
    axisLabel: {
      show: true,
      color: '#e6e6e6',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#E0E6F1'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  timeAxis: {
    axisLine: {
      show: true,
      lineStyle: {
        color: '#e6e6e6',
      },
    },
    axisTick: {
      show: true,
      lineStyle: {
        color: '#e6e6e6',
      },
    },
    axisLabel: {
      show: true,
      color: '#e6e6e6',
    },
    splitLine: {
      show: false,
      lineStyle: {
        color: ['#E0E6F1'],
      },
    },
    splitArea: {
      show: false,
      areaStyle: {
        color: ['rgba(250,250,250,0.2)', 'rgba(210,219,238,0.2)'],
      },
    },
  },
  toolbox: {
    iconStyle: {
      borderColor: '#e6e6e6',
    },
    emphasis: {
      iconStyle: {
        borderColor: '#666666',
      },
    },
  },
  legend: {
    textStyle: {
      color: '#e6e6e6',
    },
  },
  tooltip: {
    backgroundColor: '#0d0f12',
    borderColor: '#263238',
    textStyle: {
      color: '#e6e6e6',
      fontFamily: 'Montserrat',
    },
    axisPointer: {
      lineStyle: {
        color: '#e6e6e6',
        width: 1,
      },
      crossStyle: {
        color: '#e6e6e6',
        width: 1,
      },
    },
  },
  timeline: {
    lineStyle: {
      color: 'rgb(74,85,104)',
      width: 2,
    },
    itemStyle: {
      color: 'rgb(74,85,104)',
      borderWidth: 1,
    },
    controlStyle: {
      color: 'rgb(74,85,104)',
      borderColor: 'rgb(74,85,104)',
      borderWidth: 1,
    },
    checkpointStyle: {
      color: '#3ca38b',
      borderColor: '#ffffff',
    },
    label: {
      color: 'rgb(74,85,104)',
    },
    emphasis: {
      itemStyle: {
        color: '#ffffff',
      },
      controlStyle: {
        color: 'rgb(74,85,104)',
        borderColor: 'rgb(74,85,104)',
        borderWidth: 1,
      },
      label: {
        color: 'rgb(74,85,104)',
      },
    },
  },
  visualMap: {
    color: ['#3ca38b', '#00ccff', '#f3ba2f'],
  },
  dataZoom: {
    handleSize: 'undefined%',
    textStyle: {},
  },
  markPoint: {
    label: {
      color: '#9f9f9f',
    },
    emphasis: {
      label: {
        color: '#9f9f9f',
      },
    },
  },
}

// "52.17M", "4.47K": two decimals, so figures compared side by side line up
const compactFormat = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
export function compactNumber(value) {
  return compactFormat.format(value).replace('-', '−')
}
