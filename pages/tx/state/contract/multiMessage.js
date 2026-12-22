import moment from 'moment'
import { describeDenom, usdOrNull } from './denoms.js'
import {
  summarizeContractMessages,
  unexplainedActions,
} from '~/pages/tx/state/contractMessages.js'
import {
  getRujiraContractLabel,
  getRujiraContractProduct,
} from '~/utils/rujiraContracts'

// Fallback for a tx with several contract messages that no product builder
// recognised. Without it contractOverview returns null for any multi-message
// tx (no ctx.singleAction), and the page falls back to a swap card for
// whatever non-contract action Midgard raised, or to the legacy cards, with
// no view of the messages at all. Lists every message in tx order with its
// contract, message type, attached funds and result.
export function buildMultiMessageOverview(ctx) {
  if (ctx.contractActions.length < 2) return null
  const messages = summarizeContractMessages(ctx.contractActions)

  const label = (addr) =>
    getRujiraContractLabel(addr) || (addr ? ctx.formatAddress(addr) : '-')
  const fundsText = (funds) =>
    funds
      .map(
        (c) =>
          `${ctx.baseAmountFormatOrZero(c.amount)} ${describeDenom(c.denom).ticker}`
      )
      .join(' + ')
  const products = [
    ...new Set(
      messages.map((m) => getRujiraContractProduct(m.contract)).filter(Boolean)
    ),
  ]
  const product = products.length === 1 ? products[0] : 'Contracts'
  const senders = [...new Set(messages.map((m) => m.sender).filter(Boolean))]
  const sender = senders[0] || ''
  const failed = messages.filter((m) => m.failed)
  const status = failed.length
    ? {
        label: failed.length === messages.length ? 'Failed' : 'Partly Failed',
        tone: 'red',
      }
    : ctx.contractActions.every((a) => a.status === 'success')
      ? { label: 'Success', tone: 'green' }
      : { label: 'Pending', tone: 'blue' }

  const first = messages[0].action
  const timestamp = first.date ? moment.unix(parseInt(first.date) / 1e9) : null
  const height = parseInt(first.height)

  // Total attached funds per denom. Priced only when there is a single
  // asset: a later message often spends what an earlier one received, so a
  // USD sum across denoms would count the same value several times.
  const fundsByDenom = {}
  messages.forEach((m) =>
    m.funds.forEach((c) => {
      fundsByDenom[c.denom] = (fundsByDenom[c.denom] || 0) + c.amount
    })
  )
  const totalFunds = Object.entries(fundsByDenom).map(([denom, amount]) => ({
    denom,
    amount,
  }))
  const onlyFund = totalFunds.length === 1 ? totalFunds[0] : null
  const onlyFundDesc = onlyFund ? describeDenom(onlyFund.denom) : null

  return {
    rawEvents: ctx.contractActions.flatMap(
      (a) => a.metadata?.contract?.contractEvents || []
    ),
    rawMsg: null,
    rawMsgs: messages.map((m) => ({
      label: `msg ${m.msgIndex} · ${label(m.contract)}`,
      msg: m.msg,
    })),
    title: `Contract Batch: ${messages.length} messages`,
    metaLabel: `Contract Batch · ${product}`,
    status,
    affiliateAddress: '',
    actionTypeTitle: 'contract',
    hasContractAction: true,
    // Outranks swapOverview only when every non-contract action is a nested
    // internal fill; a real companion action keeps its own card.
    priority: unexplainedActions(ctx.rawActions).length === 0,
    labels: [`${messages.length} Messages`],
    input: {
      asset: onlyFundDesc?.parsed ? onlyFundDesc.assetStr : null,
      name: onlyFundDesc ? onlyFundDesc.ticker : 'Sender',
      badge: sender ? ctx.formatAddress(sender) : '',
      amount: totalFunds.length ? fundsText(totalFunds) : 'No funds',
      usd: onlyFund
        ? usdOrNull(ctx, onlyFundDesc.assetStr, onlyFund.amount)
        : null,
    },
    inputLabel: 'Funds sent',
    output: {
      asset: null,
      name: `${messages.length} messages`,
      badge: [...new Set(messages.map((m) => m.msgType).filter(Boolean))].join(
        ', '
      ),
      amount: status.label,
      usd: null,
    },
    outputLabel: 'Executed',
    returnedOutput: null,
    metricRows: [
      { label: 'Messages', value: String(messages.length) },
      failed.length ? { label: 'Failed', value: String(failed.length) } : null,
      timestamp
        ? { label: 'Time', value: timestamp.format('YYYY-MM-DD HH:mm:ss') }
        : null,
    ].filter(Boolean),
    detailRows: [
      {
        label: 'Product',
        value: product,
        tone: ctx.getProductTone(product),
        type: 'product',
      },
      {
        label: 'Action',
        value: 'Contract Batch',
        tone: ctx.getContractTypeTone('Contract Batch'),
        type: 'product',
      },
      { label: 'Status', value: status.label, type: 'status' },
      timestamp ? { label: 'Time', value: timestamp.format('lll') } : null,
      height ? { label: 'Block', value: `#${ctx.normalFormat(height)}` } : null,
      ...senders.map((s) => ({ label: 'Sender', address: s, type: 'address' })),
    ].filter(Boolean),
    lifecycleRows: messages.map((m) => ({
      icon: m.failed ? 'WarningIcon' : 'CheckIcon',
      title: `${m.msgType || 'execute'} on ${label(m.contract)}`,
      body: m.failed
        ? m.logs || 'Execution failed'
        : m.funds.length
          ? `Sent ${fundsText(m.funds)}`
          : 'No funds attached',
      meta: `msg ${m.msgIndex}`,
    })),
    feeRows: [],
    technicalRows: [
      sender ? ctx.buildTechRow('From address', sender, 'address') : null,
      ...messages.map((m) =>
        ctx.buildTechRow(`Msg ${m.msgIndex} contract`, m.contract, 'address')
      ),
    ].filter(Boolean),
  }
}
