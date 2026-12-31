// Where a swap is before (seen, confirming, waiting) and after (sending) the
// swapping itself, read from THORNode's tx/status stages. A step is only done
// when its own stage says `completed: true`.

const THOR_BLOCK_SECONDS = 6

const positive = (value) => (Number(value) > 0 ? Number(value) : null)

/** The chain's height as THORChain's nodes last observed it. */
function observedHeight(lastBlocks, chain) {
  const entry = (Array.isArray(lastBlocks) ? lastBlocks : []).find(
    (b) => b.chain === chain
  )
  return positive(entry?.last_observed_in)
}

/**
 * @param {object} p
 * @param {object} p.thorStatus THORNode tx/status
 * @param {object} [p.thorTx] THORNode tx/details
 * @param {Array} [p.lastBlocks] THORNode lastblock
 * @param {number} [p.thorHeight] current THORChain height
 * @param {number} [p.activeNodes] number of active nodes
 * @param {(chain: string) => number} p.blockSeconds 0 when unknown
 * @returns {object|null} null when there are no stages to read
 */
export function resolvePendingSwap({
  thorStatus,
  thorTx,
  lastBlocks,
  thorHeight,
  activeNodes,
  blockSeconds,
}) {
  const stages = thorStatus?.stages
  if (!stages) return null

  const counted = stages.inbound_confirmation_counted
  const chain = counted?.chain || thorStatus.tx?.chain || null
  const finalised = stages.inbound_finalised?.completed === true

  const checks = [
    { key: 'seen', done: stages.inbound_observed?.completed === true },
    // Native deposits are final at once, so they have nothing to confirm.
    ...(chain && chain !== 'THOR'
      ? [
          {
            key: 'confirm',
            done: finalised && counted?.completed !== false,
          },
        ]
      : []),
    { key: 'swap', done: stages.swap_finalised?.completed === true },
    { key: 'send', done: stages.outbound_signed?.completed === true },
  ]
  // A step can't be done before the one ahead of it is.
  const open = checks.findIndex((step) => !step.done)
  const current = open === -1 ? null : checks[open].key
  const steps = checks.map(({ key }, i) => ({
    key,
    state:
      open === -1 || i < open ? 'done' : i === open ? 'current' : 'upcoming',
  }))

  const target = positive(counted?.external_confirmation_delay_height)
  const height = observedHeight(lastBlocks, chain)
  const left = target && height ? Math.max(target - height, 0) : null
  const blockTime = blockSeconds(chain)

  // consensus_height is overwritten when the deposit is finalised, so it only
  // tells when the tx was first seen until then.
  const firstSeen =
    positive(counted?.counting_start_height) ??
    (finalised || thorTx?.finalised_height
      ? null
      : positive(thorTx?.consensus_height))
  const waitedBlocks =
    firstSeen && positive(thorHeight)
      ? Math.max(thorHeight - firstSeen, 0)
      : null

  const signed = stages.outbound_signed
  const scheduled = positive(signed?.scheduled_outbound_height)
  const delayBlocks = positive(stages.outbound_delay?.remaining_delay_blocks)
  let sendIn = delayBlocks
  if (sendIn == null && signed?.blocks_since_scheduled != null) {
    sendIn = -Number(signed.blocks_since_scheduled)
  } else if (sendIn == null && scheduled && positive(thorHeight)) {
    sendIn = scheduled - thorHeight
  }

  return {
    chain,
    current,
    steps,
    seen: {
      count: Math.max(
        Number(stages.inbound_observed?.pre_confirmation_count) || 0,
        Number(stages.inbound_observed?.final_count) || 0
      ),
      total: positive(activeNodes),
      externalHeight: positive(counted?.external_observed_height),
    },
    confirm: {
      height,
      target,
      left,
      secondsLeft: left && blockTime ? left * blockTime : null,
    },
    firstSeen,
    finalisedHeight: positive(thorTx?.finalised_height),
    waitedSeconds:
      waitedBlocks == null ? null : waitedBlocks * THOR_BLOCK_SECONDS,
    // Blocks until the payout is due, negative once it is late.
    sendIn,
    sendInSeconds: sendIn > 0 ? sendIn * THOR_BLOCK_SECONDS : null,
  }
}

/** 4650 -> "1h 17m", 40 -> "under a minute" */
export function shortDuration(seconds) {
  const minutes = Math.floor(seconds / 60)
  if (minutes < 1) return 'under a minute'
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const parts = [
    [days, 'd'],
    [hours, 'h'],
    [minutes % 60, 'm'],
  ].filter(([n]) => n)
  return parts
    .slice(0, 2)
    .map(([n, unit]) => `${n}${unit}`)
    .join(' ')
}

function aboutDuration(seconds) {
  if (seconds < 60) return 'under a minute'
  const minutes = Math.round(seconds / 60)
  if (minutes >= 60) return `about ${shortDuration(seconds)}`
  return `about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
}

const num = (n) => Number(n).toLocaleString('en-US')
const blocks = (n, chain = '') =>
  `${num(n)} ${chain ? `${chain} ` : ''}${n === 1 ? 'block' : 'blocks'}`

export function seenBy({ count, total }) {
  if (total && total >= count) return `${num(count)} of ${num(total)} nodes`
  return `${num(count)} ${count === 1 ? 'node' : 'nodes'}`
}

/** "Bitcoin block" progress, e.g. "Block 982,413 of 982,414" */
export function confirmationProgress({ height, target }) {
  if (!target) return ''
  // Never "block 982,416 of 982,414" while the stage is still open.
  return height
    ? `Block ${num(Math.min(height, target))} of ${num(target)}`
    : `Until block ${num(target)}`
}

/**
 * Wording for the current step: `label` for the chip and Status row, `title`
 * and `body` for the status box.
 *
 * @param {object} pending from resolvePendingSwap
 * @param {{chainName: string, outTicker: string, streaming?: boolean}} names
 */
export function describePendingSwap(
  pending,
  { chainName, outTicker, streaming }
) {
  switch (pending.current) {
    case 'seen':
      return {
        label: 'Seen, waiting for nodes',
        title: `Seen by ${seenBy(pending.seen)}`,
        body: 'It counts once 2/3 have seen it. Nothing is needed from the sender.',
      }
    case 'confirm': {
      const { left, secondsLeft, target } = pending.confirm
      let title = `Waiting for ${chainName} confirmations`
      if (left > 0) {
        title = `Waiting for ${num(left)} more ${chainName} ${left === 1 ? 'block' : 'blocks'}`
        if (secondsLeft) title += `, ${aboutDuration(secondsLeft)}`
      } else if (left === 0 || !target) {
        title = 'Any moment now'
      }
      return {
        label: 'Waiting for confirmations',
        title,
        body: 'Large deposits wait for extra confirmations before THORChain uses them.',
      }
    }
    case 'swap':
      return {
        label: 'Waiting to swap',
        title: 'Waiting to swap',
        body: `The deposit is confirmed and in the swap queue, which THORChain works through every block.${
          streaming ? ' Progress shows here from the first sub-swap.' : ''
        } Nothing is needed from the sender.`,
      }
    case 'send': {
      const { sendIn, sendInSeconds } = pending
      if (sendIn > 0) {
        return {
          label: `Sending ${outTicker}`,
          title: `Sending ${outTicker} in ${blocks(sendIn)}, ${aboutDuration(sendInSeconds)}`,
          body: 'Large payouts are held for a while before they are signed. Nothing is needed from the sender.',
        }
      }
      return {
        label: `Sending ${outTicker}`,
        title: `Waiting for the vault to sign the ${outTicker} payout`,
        body: `${
          sendIn < 0 ? `It was due ${blocks(-sendIn)} ago. ` : ''
        }An unsigned payout stays queued and is retried every 300 blocks (about 30 minutes). Nothing is needed from the sender.`,
      }
    }
    default:
      return { label: 'Complete', title: 'Complete', body: '' }
  }
}

/**
 * The memo's price limit against the projected output. Memos may shorten the
 * number ("1495e8"); 0 or nothing means the swap takes any price.
 *
 * @returns {{raw: number, belowPercent: number|null}|null} belowPercent is
 *   negative when the limit is above the projection
 */
export function resolvePriceLimit(limit, projectedRaw) {
  const raw = positive(limit)
  if (!raw) return null
  const projected = positive(projectedRaw)
  return {
    raw,
    belowPercent: projected ? ((projected - raw) / projected) * 100 : null,
  }
}

/**
 * Whether the memo asks for more than one sub-swap (LIMIT/INTERVAL/QUANTITY).
 * A quantity of 0 lets THORChain choose, so `quantity` is null then.
 */
export function resolveStreamPlan(memo) {
  const quantity = positive(memo?.quantity)
  const streaming = memo?.interval != null && quantity !== 1
  return { streaming, quantity, interval: streaming ? memo.interval : null }
}
