import moment from 'moment'
import { describeDenom, usdOrNull } from './denoms.js'
import {
  resolveFinRoute,
  unexplainedActions,
} from '~/pages/tx/state/contractMessages.js'
import { getRujiraContractLabel } from '~/utils/rujiraContracts'

// Several FIN market swaps signed in one tx (one MsgExecuteContract each),
// typically a route such as USDC -> TCY -> RUNE -> BTC run by a bot or
// aggregator. Each message is its own Midgard `contract` action, so the
// single-action FIN builder never matches; and when a book fills against
// its virtual liquidity, Midgard's top-level `swap` for that nested pool
// trade would otherwise take over the hero (see contractMessages.js).
// 55089BB78E0F7D600395019FB28783D5F2DFF1203B4D837AFC03E12B15F01C7C showed
// that internal 88.73 TCY -> RUNE fill instead of 42.33 USDC -> BTC.
const PRODUCT = 'RUJI Trade'

export function buildFinRouteOverview(ctx) {
  if (unexplainedActions(ctx.rawActions).length) return null
  const route = resolveFinRoute(ctx.rawActions)
  if (!route) return null

  const { hops } = route
  const fmt = (amount, denom) =>
    `${ctx.baseAmountFormatOrZero(amount)} ${describeDenom(denom).ticker}`
  const pairLabel = (addr) =>
    getRujiraContractLabel(addr) || ctx.formatAddress(addr)

  const pathTickers = route.isChain
    ? [hops[0].sentDenom, ...hops.map((h) => h.receivedDenom)].map(
        (d) => describeDenom(d).ticker
      )
    : []
  const actionLabel = route.isChain ? 'Market Route' : 'Market Orders'
  const title = route.isChain
    ? `${actionLabel}: ${pathTickers.join(' → ')}`
    : `${actionLabel}: ${hops.length} swaps`

  const first = hops[0].action
  const status = route.failed
    ? { label: 'Failed', tone: 'red' }
    : ctx.contractActions.every((a) => a.status === 'success')
      ? { label: 'Success', tone: 'green' }
      : { label: 'Pending', tone: 'blue' }
  const timestamp = first.date ? moment.unix(parseInt(first.date) / 1e9) : null
  const height = parseInt(first.height)
  const totalFills = hops.reduce((s, h) => s + h.fills, 0)

  const side = (coin, fallbackName) => {
    if (!coin) return null
    const d = describeDenom(coin.denom)
    return {
      asset: d.parsed ? d.assetStr : null,
      name: d.ticker || fallbackName,
      badge: ctx.getNetworkBadge(d.parsed) || '',
      amount: fmt(coin.amount, coin.denom),
      usd: usdOrNull(ctx, d.assetStr, coin.amount),
      secure: d.parsed?.secure ?? false,
    }
  }
  const failedHop = hops.find((h) => h.failed)

  return {
    rawEvents: ctx.contractActions.flatMap(
      (a) => a.metadata?.contract?.contractEvents || []
    ),
    rawMsg: null,
    rawMsgs: hops.map((h) => ({
      label: `msg ${h.msgIndex} · ${pairLabel(h.pair)}`,
      msg: h.action.metadata?.contract?.msg ?? null,
    })),
    title,
    metaLabel: `${actionLabel} · ${PRODUCT}`,
    status,
    affiliateAddress: '',
    actionTypeTitle: 'contract',
    hasContractAction: true,
    priority: true,
    labels: [`${hops.length} Hops`],
    input: side(route.input, 'Input'),
    output: side(route.output, 'Output'),
    returnedOutput: null,
    metricRows: [
      { label: 'Hops', value: String(hops.length) },
      totalFills ? { label: 'Fills', value: String(totalFills) } : null,
      timestamp
        ? { label: 'Time', value: timestamp.format('YYYY-MM-DD HH:mm:ss') }
        : null,
    ].filter(Boolean),
    detailRows: [
      {
        label: 'Product',
        value: PRODUCT,
        tone: ctx.getProductTone(PRODUCT),
        type: 'product',
      },
      {
        label: 'Action',
        value: actionLabel,
        tone: ctx.getContractTypeTone('Market Order'),
        type: 'product',
      },
      { label: 'Route', value: hops.map((h) => pairLabel(h.pair)).join(' → ') },
      ...route.leftovers.map((l) => ({
        label: 'Kept between hops',
        value: fmt(l.amount, l.denom),
      })),
      { label: 'Status', value: status.label, type: 'status' },
      timestamp ? { label: 'Time', value: timestamp.format('lll') } : null,
      height ? { label: 'Block', value: `#${ctx.normalFormat(height)}` } : null,
      route.sender
        ? { label: 'Sender', address: route.sender, type: 'address' }
        : null,
    ].filter(Boolean),
    lifecycleRows: [
      failedHop
        ? {
            icon: 'WarningIcon',
            title: `Message ${failedHop.msgIndex} failed`,
            body: failedHop.action.metadata?.contract?.logs || '',
          }
        : {
            icon: 'CheckIcon',
            title: route.isChain
              ? `Route filled in ${hops.length} hops`
              : `${hops.length} market orders filled`,
            body: [
              route.input
                ? `${fmt(route.input.amount, route.input.denom)} in`
                : null,
              route.output
                ? `${fmt(route.output.amount, route.output.denom)} out`
                : null,
            ]
              .filter(Boolean)
              .join(' · '),
          },
      ...hops.map((h, i) => ({
        icon: 'ArrowIcon',
        iconRotate: 0,
        title: `Hop ${i + 1}: ${fmt(h.sent, h.sentDenom)} → ${fmt(h.received, h.receivedDenom)}`,
        body: [
          pairLabel(h.pair),
          h.fills ? `${h.fills} fills` : null,
          h.viaThorchain ? 'partly filled via THORChain pool' : null,
          h.minReturn ? `min ${fmt(h.minReturn, h.receivedDenom)}` : null,
        ]
          .filter(Boolean)
          .join(' · '),
        meta: `msg ${h.msgIndex}`,
      })),
    ],
    feeRows: hops
      .filter((h) => h.fee > 0 && h.receivedDenom)
      .map((h) => {
        const d = describeDenom(h.receivedDenom)
        const amountStr = fmt(h.fee, h.receivedDenom)
        const usd = usdOrNull(ctx, d.assetStr, h.fee)
        const label = `Hop ${hops.indexOf(h) + 1} fee`
        return usd
          ? { label, usd, subtle: amountStr }
          : { label, usd: amountStr, subtle: null }
      }),
    technicalRows: [
      route.sender
        ? ctx.buildTechRow('From address', route.sender, 'address')
        : null,
      ...hops.map((h) =>
        ctx.buildTechRow(`Msg ${h.msgIndex} contract`, h.pair, 'address')
      ),
    ].filter(Boolean),
  }
}
