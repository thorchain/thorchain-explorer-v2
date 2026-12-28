import moment from 'moment'
import { isInternalTx, sumAffiliateFee } from '~/utils'

/**
 * Build card details (title, overall in/middle/out) from cardBase.
 * @param {Object} cardBase - { title, in, middle, out }
 * @param {Object} ctx - context with amountToUSD, pools
 */
export function buildCardDetails(cardBase, ctx) {
  return {
    title: cardBase.title,
    labels: cardBase.labels ?? [],
    overall: {
      in: cardBase.in?.map((a) => ({
        asset: a?.asset,
        amount: a?.amount,
        amountUSD:
          a?.amountUSD ?? ctx.amountToUSD(a?.asset, a?.amount, ctx.pools),
        // Whether amountUSD above is the historical price at the moment
        // this leg executed (a builder-supplied a.amountUSD, e.g.
        // createSwapState's swapMetadata-derived figure) rather than the
        // live-pool fallback right above it — drives the USD tooltip
        // wording the same way the base swap hero's own does. Only
        // createSwapState currently sets this; every other builder leaves
        // it undefined, which correctly means "always the live fallback".
        usdAtExecution: !!a?.usdAtExecution,
        filter: a?.filter,
        text: a?.text,
        icon: a?.icon,
        address: a?.address,
        class: a?.class,
      })),
      middle: {
        pending: cardBase.middle?.pending,
        send: cardBase.middle?.send ?? false,
        fail: cardBase.middle?.fail ?? false,
        refund: cardBase.middle?.refund ?? false,
      },
      out: cardBase.out?.map((a) => ({
        asset: a?.asset,
        amount: a?.amount,
        amountUSD:
          a?.amountUSD ?? ctx.amountToUSD(a?.asset, a?.amount, ctx.pools),
        // See the matching field on `in` above.
        usdAtExecution: !!a?.usdAtExecution,
        text: a?.text,
        voteKey: a?.voteKey,
        voteValue: a?.voteValue,
        icon: a?.icon,
        address: a?.address,
        borderColor: a?.borderColor,
        filter: a?.filter,
        class: a?.class,
        done: a?.done,
        affiliate: a?.affiliate,
        // Per-leg detail the multi-outbound hero needs (createTradeWithdrawState
        // is the only builder that currently sets these) — not used by any
        // other card's visual, but dropping them here silently starved that
        // hero of hash/destination/overdue-ETA for every leg.
        txid: a?.txid,
        to: a?.to,
        outboundETA: a?.outboundETA,
      })),
    },
  }
}

/**
 * Build inbound accordions from accordions.in array.
 */
export function buildInboundAccordions(accordionsIn, ctx) {
  if (!accordionsIn) return []
  const result = []
  accordionsIn.forEach((a, i) => {
    const inboundStages = ctx.getInboundStages(a)
    result.push({
      name: `accordion-in-${i}`,
      data: {
        title: a?.type ?? 'Inbound',
        done: a?.done,
        pending: !a?.done,
        remainingTime: a.confirmationRemainingSeconds,
        stacks: [
          {
            key: 'From',
            value: a?.from,
            is: true,
            asset: a?.asset,
            type: 'address',
            formatter: ctx.formatAddress,
          },
          {
            key: 'Hash',
            value: a?.txid,
            is: true,
            asset: a?.asset,
            type: 'hash',
            formatter: ctx.formatAddress,
          },
          {
            key: 'Pre confirmation Count',
            value: [
              {
                text: `${a.preConfirmationCount} Nodes`,
                class: a.inboundObserved ? 'success' : 'yellow',
              },
            ],
            type: 'bubble',
            is: a.preConfirmationCount > 0,
          },
          {
            key: 'Inbound Confirmation Remaining',
            value: moment
              .duration(a.confirmationRemainingSeconds, 'seconds')
              .humanize(),
            is: a.confirmationRemainingSeconds > 0,
          },
          {
            key: 'Gas',
            value:
              `${a?.gas / 1e8} ${ctx.showAsset(a?.gasAsset)}` +
              (ctx.pools
                ? ` (${ctx.formatCurrency(ctx.amountToUSD(a?.gasAsset, a?.gas, ctx.pools))})`
                : ''),
            is: a?.gas && a?.gasAsset,
          },
          {
            key: 'Timestamp',
            value: `${a.timestamp?.format('L LT')} (${a.timestamp?.fromNow()})`,
            is: a.timestamp && a.timestamp?.isValid(),
          },
          {
            key: 'Block Height',
            value: `${a.height}`,
            is: a?.height,
            formatter: ctx.normalFormat,
          },
          {
            key: 'Inbound Stage',
            value: inboundStages,
            type: 'bubble',
            is: inboundStages.length > 0,
          },
        ],
      },
    })
  })
  return result
}

/**
 * Build the single action accordion.
 */
export function buildActionAccordion(accordionsAction, ctx) {
  if (!accordionsAction) return null

  const action = accordionsAction
  let affiliateOutAmount = 0
  if (action.affiliateOut && action.affiliateOut.length > 0) {
    affiliateOutAmount = action.affiliateOut.reduce(
      (a, b) => a + +b.coins[0].amount,
      0
    )
  }

  // Live queue state of a pending limit order (limitOrder.js), else null.
  const lo = action.isLimitOrder ? action.limitOrder : null

  // A pending limit order's fee covers only the sub-swaps Midgard has seen.
  let liquidityFeeName = lo ? 'Liquidity Fee (so far)' : 'Liquidity Fee'
  let totalLiquidityFees = action?.liquidityFee
  // A limit order's count includes missed attempts and may never reach
  // quantity, so its fee can't be extrapolated from count/quantity.
  if (
    !action.isLimitOrder &&
    action.streaming?.count < action.streaming?.quantity
  ) {
    liquidityFeeName = 'Liquidity Fee (est)'
    const one = +action?.liquidityFee / action.streaming?.count
    totalLiquidityFees +=
      one * (+action.streaming?.quantity - +action.streaming?.count)
  }

  const blockDuration = ctx.chainsHeight?.THOR - ctx.height
  // A limit order runs until it fills or expires: its window is the queue's
  // expiry, not quantity * interval (its interval is the TTL, often 0).
  const blockSec = ctx.blockSeconds?.('THOR') || 6
  const remainingTime = lo
    ? lo.expiryBlocks * blockSec
    : (+action?.streaming?.quantity * +action.streaming?.interval -
        blockDuration) *
      6
  const totalTime = lo
    ? (lo.expiryBlocks + lo.ageBlocks) * blockSec
    : +action?.streaming?.quantity * +action.streaming?.interval * 6
  const fmt = (raw) =>
    ctx.baseAmountFormatOrZero ? ctx.baseAmountFormatOrZero(raw) : raw / 1e8

  const stacks = [
    {
      key: 'Timestamp',
      value: `${action?.timeStamp?.format('L LT')} (${action?.timeStamp?.fromNow()})`,
      is: action?.timeStamp?.isValid(),
    },
    {
      key: 'Quantity',
      value: `${action.streaming?.quantity} Swaps`,
      // The Stream stack below already shows count / quantity.
      is:
        action.streaming?.quantity &&
        (!action.streaming?.count || action.isLimitOrder),
    },
    {
      key: 'Rate',
      value: action.rate,
      is: action.rate && action.rate.length > 0,
      type: 'rate',
    },
    {
      key: 'Order Status',
      value: lo
        ? [
            lo.status === 'resting'
              ? { text: 'Resting · waiting for price', class: 'yellow' }
              : { text: 'Partially filled', class: 'yellow' },
          ]
        : null,
      type: 'bubble',
      is: !!lo,
    },
    {
      key: 'Filled',
      value: lo
        ? `${fmt(lo.swappedIn)} / ${fmt(lo.deposit)} ${ctx.showAsset(action.limitInAsset)} (${lo.fillPercent.toFixed(2)}%) → ${fmt(lo.swappedOut)} ${ctx.showAsset(action.limitAsset)}`
        : null,
      is: !!lo,
    },
    {
      key: 'Sub-swaps',
      value: lo
        ? `${lo.executed} of ${lo.quantity} executed` +
          (lo.failed
            ? ` · ${ctx.pluralize(lo.failed, 'attempt', { includeNumber: true })} missed the price`
            : '')
        : null,
      is: !!lo,
    },
    {
      key: 'Last Missed Attempt',
      value: lo?.lastFailure
        ? `Would return ${fmt(lo.lastFailure.emit)}, needs ${fmt(lo.lastFailure.limit)} ${ctx.showAsset(action.limitAsset)} — retrying`
        : null,
      is: !!lo?.lastFailure,
    },
    {
      key: 'Expires In',
      value: lo
        ? `${moment.duration(lo.expiryBlocks * blockSec, 's').humanize()} (${ctx.pluralize(lo.expiryBlocks, 'Block', { includeNumber: true })})`
        : null,
      is: !!lo,
    },
    {
      key: 'Stream',
      value: `${action.streaming?.count} / ${action.streaming?.quantity}`,
      // Covered by Sub-swaps for a limit order; its raw count includes
      // missed attempts and reads like "69 / 4".
      is: action.streaming?.count && !action.isLimitOrder,
    },
    {
      key: 'Interval',
      value:
        (action?.streaming?.interval === 0 ||
          action?.streaming?.interval === '0') &&
        +action?.height > 25400000
          ? 'Rapid Swap'
          : `${moment
              .duration(action.streaming?.interval * 6, 's')
              .as('seconds')} secs (${ctx.pluralize(
              action?.streaming?.interval,
              'Block',
              { includeNumber: true }
            )})`,
      // A limit order's interval is its TTL, shown as Expires In.
      is:
        !action.isLimitOrder &&
        action?.streaming?.interval !== undefined &&
        action?.streaming?.interval !== null,
    },
    {
      key: liquidityFeeName,
      value: `${totalLiquidityFees / 1e8} RUNE (${ctx.formatSmallCurrency(
        totalLiquidityFees * ctx.runePrice
      )})`,
      is: action.liquidityFee,
    },
    {
      key: 'Swap Slip',
      value: `${ctx.percentageFormat(action.swapSlip / 1e4, 2)}`,
      is: action.swapSlip,
    },
    {
      key: 'Interface Fee',
      value: `${affiliateOutAmount / 1e8} RUNE (${ctx.formatSmallCurrency(
        affiliateOutAmount * ctx.runePrice
      )})`,
      is: action.affiliateOut && action.affiliateOut.length > 0,
    },
    {
      key: 'Limit',
      value:
        action.limit > 0
          ? `${action.limit / 1e8} ${ctx.showAsset(action.limitAsset)}`
          : 'No target limit',
      is: action.limit,
    },
    {
      key: 'Current Quote',
      value:
        action.isLimitOrder && action.currentQuoteOut && action.limit
          ? `${action.currentQuoteOut / 1e8} ${ctx.showAsset(action.limitAsset)} (${ctx.percentageFormat(
              (action.currentQuoteOut - action.limit) / action.limit,
              2
            )} vs limit)`
          : null,
      is: action.isLimitOrder && action.currentQuoteOut && action.limit,
    },
    {
      key: 'Liquidity Units',
      value: `${action.liquidityUnits}`,
      is: action.liquidityUnits,
    },
    {
      key: 'Units',
      value: `${action.units}`,
      is: action.units,
    },
    {
      key: 'Affiliate Name',
      value: `${action.affiliateName}`,
      is: action.affiliateName,
    },
    {
      key: 'Affiliate Basis',
      value: `${sumAffiliateFee(action.affiliateFee)}`,
      is: action.affiliateFee != null && action.affiliateFee !== '',
    },
    {
      key: 'Block Height',
      value: `${action?.height}`,
      is: action?.height,
      formatter: ctx.normalFormat,
    },
    {
      key: 'Memo',
      value: action?.memo,
      is: action?.memo,
    },
    {
      key: 'Refund Reason',
      value: action?.refundReason,
      is: action?.refundReason,
    },
    {
      key: 'Node Address',
      value: action?.nodeAddress,
      is: action?.nodeAddress,
      type: 'address',
      formatter: ctx.formatAddress,
    },
    {
      key: 'Bond Provider',
      value: action?.provider,
      is: action?.provider,
      type: 'address',
      formatter: ctx.formatAddress,
    },
    {
      key: 'THORName',
      value: action?.thorname,
      is: action?.thorname,
    },
    {
      key: 'Pool',
      value: action?.pool,
      is: action?.pool,
    },
    {
      key: 'Address',
      value: action?.address,
      is: action?.address,
      type: 'address',
      formatter: ctx.formatAddress,
    },
    {
      key: 'Owner',
      value: action?.owner,
      is: action?.owner,
      type: 'address',
      formatter: ctx.formatAddress,
    },
    {
      key: 'Expire',
      value: action?.expire,
      is: action?.expire,
      formatter: ctx.normalFormat,
    },
    {
      key: 'Registration Fee',
      value: `${action?.registrationFee}`,
      is: action?.registrationFee,
    },
    {
      key: 'Reason',
      value: `${action?.reason}`,
      is: action?.reason,
    },
    {
      key: 'Code',
      value: `${action?.code}`,
      is: action?.code,
    },
    {
      key: 'Mimir Key',
      value: action?.mimirKey,
      is: action?.mimirKey,
    },
    {
      key: 'Mimir Value',
      value: `${action?.mimirValue}`,
      is: action?.mimirValue != null && action?.mimirValue !== '',
    },
    {
      key: 'Swap Limit',
      value: `${action?.swapLimit}`,
      is: action?.swapLimit,
    },
    {
      key: 'Swap Expire',
      value: `${action?.ttl} Blocks`,
      is: action?.ttl,
    },
  ]

  if (action?.type === 'send') {
    stacks.push(
      {
        key: 'Hash',
        value: action?.txid,
        is: action?.txid,
        type: 'hash',
        formatter: ctx.formatAddress,
      },
      {
        key: 'From',
        value: action?.from,
        is: action?.from,
        type: 'address',
        formatter: ctx.formatAddress,
      },
      {
        key: 'To',
        value: action?.to,
        is: action?.to,
        type: 'address',
        formatter: ctx.formatAddress,
      },
      {
        key: 'Gas',
        value:
          `${action?.gas / 1e9} ${ctx.showAsset(action?.gasAsset)}` +
          (ctx.pools
            ? ` (${ctx.formatCurrency(ctx.amountToUSD(action?.gasAsset, action?.gas, ctx.pools))})`
            : ''),
        is: action?.gas && action?.gasAsset,
      }
    )
  }

  return {
    name: 'accordion-action',
    data: {
      title: action?.type ?? undefined,
      remainingTime,
      totalTime,
      pending: !action?.done,
      done: action?.done,
      showAtFirst: action?.showAtFirst,
      error: action?.error,
      attributes: action?.attributes,
      stacks,
    },
  }
}

/**
 * Build outbound accordions from accordions.out array.
 */
export function buildOutboundAccordions(accordionsOut, ctx) {
  if (!accordionsOut) return []
  const result = []
  const showAssets = accordionsOut.length > 1

  accordionsOut.forEach((a, i) => {
    const outboundStages = ctx.getOutboundStages(a)
    let delay = 0
    if (!a.done) {
      if (a.outboundETA > 0) {
        delay = ctx.blockSeconds('THOR') * a.outboundETA
      }
      if (delay === 0) {
        delay = a.outboundDelayRemaining
      }
    }

    const accordionOut = {
      name: `accordion-out-${i}`,
      data: {
        title: 'Outbound',
        done: a.done,
        pending: !a?.done,
        remainingTime: delay,
        totalTime: delay,
        asset: showAssets ? a?.asset : undefined,
        hide: a.hide,
        stacks: [
          {
            key: 'Destination',
            value: a?.to,
            is: a?.to,
            asset: a?.asset,
            type: 'address',
            formatter: ctx.formatAddress,
          },
          {
            key: 'Hash',
            value: a?.txid,
            is: !isInternalTx(a?.txid),
            asset: a?.asset,
            type: 'hash',
            formatter: ctx.formatAddress,
          },
          {
            key: 'Executed at',
            value: a.height,
            formatter: ctx.normalFormat,
            is: a.height,
          },
          {
            key: 'Gas',
            value: `${ctx.baseAmountFormatOrZero(a.gas)} ${ctx.showAsset(a.gasAsset)} (${ctx.formatCurrency(
              ctx.amountToUSD(a?.gasAsset, a?.gas, ctx.pools)
            )})`,
            // `a.fees` is only ever set by createSwapState (its richer
            // fees[]/feeAssets[] breakdown, rendered as 'Outbound Fee'
            // stacks below instead) — every other builder (e.g.
            // createTradeWithdrawState) never sets it at all, so it must
            // be checked as "empty or absent" (`!a.fees?.length`), not
            // strictly `=== 0` — `undefined === 0` is false, which was
            // silently suppressing this stack for every leg without a
            // fees[] array, not just ones that legitimately have fees.
            is: !a.fees?.length && a?.gas && a?.gasAsset,
          },
          {
            key: 'Outbound Est.',
            value: moment
              .duration(ctx.blockSeconds('THOR') * a.outboundETA, 'seconds')
              .humanize(),
            is: !a.done && a.outboundETA > 0,
          },
          {
            key: 'Outbound Delay Est.',
            value: moment
              .duration(a.outboundDelayRemaining, 'seconds')
              .humanize(),
            is: !a.done && a.outboundDelayRemaining,
          },
          {
            key: 'Outbound Delay Est.',
            value: [
              {
                text: 'Scheduled Passed',
                class: 'danger',
              },
            ],
            type: 'bubble',
            is: !a.done && a.outboundSigned === false && a.outboundETA <= 0,
          },
          {
            key: 'Past Due',
            // outboundETA is negative of blocks_since_scheduled, so negate to get blocks overdue
            value: (() => {
              const blocksPastDue = -a.outboundETA
              const timePastDue = moment
                .duration(ctx.blockSeconds('THOR') * blocksPastDue, 'seconds')
                .humanize()
              return `~${timePastDue} (${blocksPastDue.toLocaleString()} blocks)`
            })(),
            is: !a.done && a.outboundSigned === false && a.outboundETA < 0,
          },
          {
            key: 'Outbound Stage',
            value: outboundStages,
            type: 'bubble',
            is: outboundStages.length > 0,
          },
        ],
      },
    }

    if (a.fees?.length > 0) {
      accordionOut.data.stacks.push(
        ...a.fees.map((f, j) => ({
          key: 'Outbound Fee',
          value:
            `${f / 1e8} ${ctx.showAsset(a.feeAssets[j])}` +
            (ctx.pools
              ? ` (${ctx.formatCurrency(
                  ctx.amountToUSD(a.feeAssets[j], f, ctx.pools)
                )})`
              : ''),
          is: f,
        }))
      )
    }
    result.push(accordionOut)
  })
  return result
}

/**
 * Build events accordion if present.
 */
export function buildEventsAccordion(accordionsEvents) {
  if (!accordionsEvents) return null
  return {
    name: 'accordion-events',
    data: {
      title: 'Events',
      events: accordionsEvents,
      pending: false,
      done: true,
      error: false,
    },
  }
}

/**
 * Compose full card from cardBase and accordions using context.
 * @param {Object} cardBase - { title, in, middle, out }
 * @param {Object} accordions - { in, action, events, out }
 * @param {Object} ctx - context with all formatters and getters
 * @returns {Object} { details, accordions } for tx-card
 */
export function createCard(cardBase, accordions, ctx) {
  if (!accordions) {
    return undefined
  }

  const details = buildCardDetails(cardBase, ctx)
  const accordionsList = []

  const inAccordions = buildInboundAccordions(accordions.in, ctx)
  accordionsList.push(...inAccordions)

  const actionAccordion = buildActionAccordion(accordions.action, ctx)
  if (actionAccordion) {
    if (accordions.action?.affiliateName) {
      details.interface = accordions.action.affiliateName
    } else {
      details.interface = ''
    }
    accordionsList.push(actionAccordion)
  }

  const eventsAccordion = buildEventsAccordion(accordions?.events)
  if (eventsAccordion) {
    accordionsList.push(eventsAccordion)
  }

  const outAccordions = buildOutboundAccordions(accordions.out, ctx)
  accordionsList.push(...outAccordions)

  return {
    details,
    accordions: accordionsList,
  }
}
