<template>
  <TxHeroShell
    class="tx-pending-page tx-partial-page"
    :eyebrow="`${overview.title} · THORChain`"
    :chips="chips"
    :affiliate-address="overview.affiliateAddress"
  >
    <template #title>
      Swapped
      <span class="mono">{{ shortAmount(fill.filledAmount) }}</span> of
      <span class="mono">{{ shortAmount(overview.amountRaw) }}</span>
      {{ inTicker }} for
      <span class="mono">{{ shortAmount(overview.totalOutboundRaw) }}</span>
      {{ outTicker }}
    </template>

    <template #subtitle>
      The other
      <span class="mono">{{ refundAmount }}</span>
      ({{ fill.refundPercent }}%) {{ refundSentence }}.
    </template>

    <template #main>
      <section class="tx-swap-card tx-order-main" aria-label="Swap">
        <div class="tx-swap-head tx-swap-head--level" :style="panelVars">
          <div class="tx-asset-panel">
            <div class="tx-asset-label">Sent</div>
            <div class="tx-asset-primary">
              <AssetIcon :asset="overview.asset" :height="'2.25rem'" />
              <span>{{ overview.assetName }}</span>
            </div>
            <div class="tx-asset-badge">{{ overview.assetTypeBadge }}</div>
            <div class="tx-asset-values">
              <AssetAmountValue
                :amount="overview.amountRaw"
                :asset="overview.asset"
              />
              <strong
                v-tooltip="usdBasisTooltip(overview.amountUsdAtExecution)"
                >{{ overview.amountUsdDisplay }}</strong
              >
            </div>
            <div v-if="overview.inPriceUsd" class="tx-panel-note tx-price-note">
              <span>Swap-time price</span>
              <span class="mono tx-panel-note__value"
                >{{ price(overview.inPriceUsd) }} / {{ inTicker }}</span
              >
            </div>
          </div>

          <div class="tx-swap-arrow" aria-hidden="true">
            <ArrowIcon class="tx-swap-arrow-icon" />
          </div>

          <div class="tx-asset-panel tx-asset-panel--accent">
            <div class="tx-asset-label">Received</div>
            <div class="tx-asset-primary">
              <AssetIcon :asset="overview.totalsAsset" :height="'2.25rem'" />
              <span>{{ overview.totalsAssetName }}</span>
            </div>
            <div class="tx-asset-badge">{{ outputBadge }}</div>
            <div class="tx-asset-values">
              <AssetAmountValue
                :amount="overview.totalOutboundRaw"
                :asset="overview.totalsAsset"
              />
              <strong
                v-tooltip="
                  usdBasisTooltip(overview.totalOutboundUsdAtExecution)
                "
                >{{ overview.totalOutboundUsdDisplay }}</strong
              >
            </div>
            <div v-if="payoutsWaiting" class="tx-payout-progress">
              <span class="mono">{{
                shortAmount(overview.totals.delivered)
              }}</span>
              of
              <span class="mono">{{
                shortAmount(overview.totalOutboundRaw)
              }}</span>
              {{ outTicker }} delivered
            </div>
            <component
              :is="refundUrl ? 'a' : 'div'"
              v-tooltip="refundTooltip"
              class="tx-refund-line"
              v-bind="refundUrl ? externalLink(refundUrl) : {}"
            >
              <ReturnIcon class="tx-return-icon" aria-hidden="true" />
              <!-- the USD value is left out when it doesn't fit on the line -->
              <span class="tx-refund-line__text">
                <span>
                  + <b class="mono">{{ refundAmount }}</b> {{ refundVerb }}
                </span>
                <span class="tx-refund-line__usd">{{
                  overview.refundLeg.amountUsdDisplay
                }}</span>
              </span>
              <ExternalIcon
                v-if="refundUrl"
                aria-label="Open refund transaction"
              />
            </component>
            <div v-if="backInTotal" class="tx-panel-note tx-price-note">
              <span
                >Back in total{{ settled ? '' : ', once all is sent' }}</span
              >
              <b
                v-tooltip="usdBasisTooltip(backInTotal.atExecution)"
                class="tx-panel-note__value"
                >{{ formatCurrency(backInTotal.usd) }}</b
              >
            </div>
            <div
              v-else-if="overview.outPriceUsd"
              class="tx-panel-note tx-price-note"
            >
              <span>Swap-time price</span>
              <span class="mono tx-panel-note__value"
                >{{ price(overview.outPriceUsd) }} / {{ outTicker }}</span
              >
            </div>
          </div>
        </div>

        <SubSwapStrip
          v-if="fill.segments"
          :fill="fill"
          :start-height="overview.height"
        >
          <template #filled>
            {{ shortAmount(fill.filledAmount) }} {{ inTicker }} →
            {{ shortAmount(overview.totalOutboundRaw) }} {{ outTicker }}
          </template>
        </SubSwapStrip>

        <div v-if="fill.atPriceLimit && fill.limitRate" class="tx-why-box">
          <div class="tx-why-box__title">
            <ReturnIcon class="tx-return-icon" aria-hidden="true" />
            Why sub-swaps were skipped
          </div>
          <p>
            The memo asked for at least
            <span class="mono"
              >{{ shortAmount(fill.limitAmount) }} {{ outTicker }}</span
            >
            for the full {{ shortAmount(overview.amountRaw) }} {{ inTicker }},
            about
            <span class="mono">{{ rate(fill.limitRate) }} {{ outTicker }}</span>
            per {{ inTicker }}. Sub-swaps that would have paid too little were
            skipped, and their {{ inTicker }}
            {{ refundDone ? 'was refunded' : 'is being refunded' }}.
          </p>
          <div class="tx-why-box__foot">
            <span v-if="fill.filledRate">
              Memo <span class="mono">{{ rate(fill.limitRate) }}</span> · filled
              at <span class="mono">{{ rate(fill.filledRate) }}</span>
              {{ outTicker }} per {{ inTicker }} on average (<span
                class="mono"
                >{{ signedPercent(fill.rateVsLimit) }}</span
              >)
            </span>
            <a v-bind="externalLink(limitsGuide)" class="tx-link"
              >How price limits work</a
            >
          </div>
        </div>

        <div class="tx-metric-strip tx-metric-strip--facts">
          <div v-for="fact in facts" :key="fact.label" class="tx-metric-item">
            <div class="tx-asset-label">{{ fact.label }}</div>
            <div class="tx-metric-value mono">{{ fact.value }}</div>
            <div class="tx-metric-note">{{ fact.note }}</div>
          </div>
        </div>
      </section>

      <!-- One payout and a settled refund are fully told above. -->
      <OutboundsTable
        v-if="overview.legs.length > 1 || !settled"
        class="tx-order-main"
        :legs="overview.legs"
        :refund-leg="overview.refundLeg"
      />

      <section class="tx-info-card tx-order-details" aria-label="Details">
        <div class="tx-section-title">Details</div>
        <div class="tx-detail-rows">
          <DetailRow label="Product">
            <ProductBadge label="THORChain" tone="green" />
          </DetailRow>
          <DetailRow label="Action" :value="actionText" />
          <DetailRow label="Status">
            <span :class="['mini-bubble', statusClass]">{{
              overview.status.label
            }}</span>
          </DetailRow>
          <DetailRow v-if="fill.filledRate" label="Exchange Rate">
            <span class="exchange-rate-value">
              {{ exchangeRate }}
              <button
                v-tooltip="'Flip exchange rate'"
                type="button"
                class="exchange-rate-flip"
                aria-label="Flip exchange rate"
                @click="rateFlipped = !rateFlipped"
              >
                <RateChangeIcon class="exchange-rate-flip-icon" />
              </button>
            </span>
          </DetailRow>
          <DetailRow v-if="fill.limitAmount" label="Price limit">
            <span class="mono"
              >{{ baseAmountFormatOrZero(fill.limitAmount) }}
              {{ outTicker }}</span
            >
          </DetailRow>
          <DetailRow label="Time">
            {{ overview.timeDisplay }}
            <span v-if="overview.timeAgoDisplay" class="tx-detail-muted">{{
              overview.timeAgoDisplay
            }}</span>
          </DetailRow>
          <DetailRow
            v-if="overview.height"
            :label="fill.blocks ? 'Blocks' : 'Block'"
          >
            <span>
              <nuxt-link
                class="tx-detail-block mono"
                :to="`/block/${overview.height}`"
                >#{{ normalFormat(overview.height) }}</nuxt-link
              >
              <template v-if="fill.blocks">
                →
                <nuxt-link
                  class="tx-detail-block mono"
                  :to="`/block/${fill.lastHeight}`"
                  >#{{ normalFormat(fill.lastHeight) }}</nuxt-link
                >
              </template>
            </span>
          </DetailRow>
          <DetailRow label="From">
            <Address :address="overview.from" />
            <span v-if="refundToSender" class="tx-detail-muted"
              >also gets the refund</span
            >
          </DetailRow>
          <DetailRow
            v-if="overview.destination"
            label="Destination"
            :value="overview.destination"
            value-type="address"
          />
          <DetailRow
            v-if="overview.refundLeg.to && !refundToSender"
            label="Refund sent to"
            :value="overview.refundLeg.to"
            value-type="address"
          />
          <DetailRow v-if="overview.affiliateAddress" label="Affiliate">
            <AffiliateNames
              :affiliate="overview.affiliateAddress"
              :fee="overview.affiliateFee"
              show-fees
            />
          </DetailRow>
        </div>
      </section>

      <LifecycleTimeline class="tx-order-lifecycle" :events="lifecycleEvents" />
    </template>

    <template #rail>
      <TxHashCard
        class="tx-order-hash"
        :hash="overview.hash"
        :actions="hashActions"
      />

      <section
        v-if="overview.feeRows.length"
        class="tx-info-card tx-order-fees"
        aria-label="Fee breakdown"
      >
        <div class="tx-section-title">Fee Breakdown</div>
        <div class="tx-fee-list">
          <div
            v-for="fee in overview.feeRows"
            :key="fee.label"
            class="tx-fee-row"
          >
            <div
              :class="['tx-fee-label', { 'tx-fee-label--total': fee.isTotal }]"
            >
              {{ fee.label }}
            </div>
            <div class="tx-fee-value-wrap">
              <div
                :class="[
                  'tx-fee-value',
                  { 'tx-fee-value--total': fee.isTotal },
                ]"
              >
                {{ fee.usd }}
              </div>
              <div v-if="fee.subtle" class="tx-fee-subtle">
                {{ fee.subtle }}
              </div>
            </div>
          </div>
        </div>
      </section>

      <TechnicalDetailsCard
        class="tx-order-technical"
        :memo="overview.memo"
        :raw-fields="rawFields"
      />
    </template>
  </TxHeroShell>
</template>

<script>
import TxHeroShell from '~/pages/tx/components/TxHeroShell.vue'
import TxHashCard from '~/pages/tx/components/TxHashCard.vue'
import TechnicalDetailsCard from '~/pages/tx/components/TechnicalDetailsCard.vue'
import LifecycleTimeline from '~/pages/tx/components/LifecycleTimeline.vue'
import OutboundsTable from '~/pages/tx/components/OutboundsTable.vue'
import AffiliateNames from '~/pages/tx/components/AffiliateNames.vue'
import SubSwapStrip from '~/pages/tx/components/SubSwapStrip.vue'
import DetailRow from '~/components/transactions/DetailRow.vue'
import Address from '~/components/transactions/Address.vue'
import AssetAmountValue from '~/components/transactions/AssetAmountValue.vue'
import AssetIcon from '~/components/AssetIcon.vue'
import ProductBadge from '~/components/ProductBadge.vue'
import ArrowIcon from '~/assets/images/arrow.svg?inline'
import ReturnIcon from '~/assets/images/redo.svg?inline'
import RateChangeIcon from '~/assets/images/rate-change.svg?inline'
import ExternalIcon from '~/assets/images/external.svg?inline'
import { explorerLinkAttrs, getLegExplorerUrl } from '~/utils'
import { shortDuration } from '~/pages/tx/state/pendingSwap.js'

// A finished swap that filled only part of the deposit: some sub-swaps were
// skipped and their input was refunded. Renders multiOutboundOverview when it
// has a `partialFill` (see pages/tx/state/partialFill.js).
export default {
  components: {
    TxHeroShell,
    TxHashCard,
    TechnicalDetailsCard,
    LifecycleTimeline,
    OutboundsTable,
    AffiliateNames,
    SubSwapStrip,
    DetailRow,
    Address,
    AssetAmountValue,
    AssetIcon,
    ProductBadge,
    ArrowIcon,
    ReturnIcon,
    RateChangeIcon,
    ExternalIcon,
  },
  props: {
    overview: { type: Object, required: true },
  },
  data() {
    return { rateFlipped: false }
  },
  computed: {
    fill() {
      return this.overview.partialFill
    },
    inTicker() {
      return this.showTicker(this.overview.asset)
    },
    outTicker() {
      return this.showTicker(this.overview.totalsAsset)
    },
    // Of the swapped part only, as the refunded part was never exchanged
    exchangeRate() {
      const { filledRate } = this.fill
      return this.rateFlipped
        ? `1 ${this.outTicker} = ${this.decimalFormat(1 / filledRate)} ${this.inTicker}`
        : `1 ${this.inTicker} = ${this.decimalFormat(filledRate)} ${this.outTicker}`
    },
    refundAmount() {
      return `${this.shortAmount(this.overview.refundLeg.amountRaw)} ${this.inTicker}`
    },
    refundDone() {
      return this.overview.refundLeg.status === 'refund'
    },
    refundSentence() {
      return this.refundDone ? 'was refunded' : 'is being refunded'
    },
    refundVerb() {
      if (this.refundDone) return 'refunded'
      return this.overview.refundOverdue ? 'refund overdue' : 'refund scheduled'
    },
    refundTooltip() {
      const { amountUsdDisplay, usdAtExecution } = this.overview.refundLeg
      return `${amountUsdDisplay}. ${this.usdBasisTooltip(usdAtExecution)}`
    },
    // Payouts plus refund in USD; nothing when one of them has no price, as the
    // sum would be too low
    backInTotal() {
      const parts = [...this.overview.legs, this.overview.refundLeg]
      if (!parts.every((p) => p.amountUsdRaw > 0)) return null
      return {
        usd: parts.reduce((sum, p) => sum + p.amountUsdRaw, 0),
        atExecution: parts.every((p) => p.usdAtExecution),
      }
    },
    refundUrl() {
      const { asset, hash } = this.overview.refundLeg
      return getLegExplorerUrl(asset, hash)
    },
    refundToSender() {
      const { refundLeg, from } = this.overview
      return refundLeg.to?.toLowerCase() === from?.toLowerCase()
    },
    payoutsWaiting() {
      const { legs, deliveredCount } = this.overview
      return deliveredCount < legs.length
    },
    settled() {
      return this.refundDone && !this.payoutsWaiting
    },
    outputBadge() {
      const { legs, destinationBadge } = this.overview
      if (destinationBadge) return destinationBadge
      return legs.length > 1 ? `${legs.length} destinations` : '-'
    },
    statusClass() {
      return { yellow: 'yellow', orange: 'orange' }[this.overview.status.tone]
    },
    chips() {
      const chips = [
        { label: '⇄ Swap' },
        { label: `Partial fill · ${this.fill.percent}%`, tone: 'yellow' },
      ]
      const overdue =
        this.overview.overdueCount + (this.overview.refundOverdue ? 1 : 0)
      if (overdue) {
        chips.push({
          label: `${overdue} outbound${overdue > 1 ? 's' : ''} overdue`,
          tone: 'yellow',
          dot: true,
        })
      }
      return chips
    },
    panelVars() {
      return {
        '--left-border':
          this.assetColorPalette(this.overview.asset) ?? 'var(--border-color)',
        '--right-border':
          this.assetColorPalette(this.overview.totalsAsset) ??
          'var(--border-color)',
      }
    },
    subSwaps() {
      const { quantity } = this.fill
      return quantity ? `${this.normalFormat(quantity)} sub-swaps` : ''
    },
    actionText() {
      return [this.overview.title, this.subSwaps].filter(Boolean).join(' · ')
    },
    duration() {
      return this.fill.blocks
        ? shortDuration(this.fill.blocks * this.blockSeconds('THOR'))
        : ''
    },
    facts() {
      const { legs, overdueCount, refundOverdue, deliveredCount } =
        this.overview
      const sent = deliveredCount + (this.refundDone ? 1 : 0)
      const overdue = overdueCount + (refundOverdue ? 1 : 0)
      const scheduled = legs.length + 1 - sent - overdue
      const payouts =
        legs.length > 1
          ? `${legs.length} ${this.outTicker} payouts`
          : `${this.outTicker} payout`
      const facts = [
        {
          label: 'Interval',
          value: this.overview.intervalDisplay || '-',
          note: [this.subSwaps, this.duration && `in ~${this.duration}`]
            .filter(Boolean)
            .join(' '),
        },
        {
          label: 'Outbounds',
          value: [
            [sent, 'delivered'],
            [overdue, 'overdue'],
            [scheduled, 'scheduled'],
          ]
            .filter(([n]) => n > 0)
            .map(([n, state]) => `${n} ${state}`)
            .join(' · '),
          note: `${payouts} + ${this.inTicker} refund`,
        },
      ]
      if (this.overview.priceImpactDisplay) {
        facts.push({
          label: 'Avg. price impact',
          value: this.overview.priceImpactDisplay.replace('-', ''),
          note: 'Across the filled sub-swaps',
        })
      }
      return facts
    },
    hashActions() {
      const { asset, inboundHash, legs } = this.overview
      const actions = []
      const input = getLegExplorerUrl(asset, inboundHash)
      if (input) {
        actions.push({ label: 'Input tx', to: input, external: true, asset })
      }
      const outputs = legs
        .map((leg) => ({
          label: `${this.shortAmount(leg.amountRaw)} ${this.outTicker}`,
          to: getLegExplorerUrl(leg.asset, leg.hash),
        }))
        .filter((o) => o.to)
      if (outputs.length) {
        actions.push({
          label: 'Output tx',
          asset: this.overview.totalsAsset,
          external: true,
          to: outputs[0].to,
          menu: outputs.length > 1 ? outputs : null,
        })
      }
      return actions
    },
    lifecycleEvents() {
      const { overview, fill } = this
      const { refundLeg } = overview
      const block = (height) =>
        height ? `block ${this.normalFormat(height)}` : ''
      const events = [
        {
          icon: 'ArrowIcon',
          iconRotate: 180,
          title: `${this.inTicker} received`,
          body: `${overview.amountDisplay} from ${this.addressFormatV2(overview.from)}.`,
          meta: [overview.timeDisplay, block(overview.height)]
            .filter(Boolean)
            .join(' · '),
        },
        {
          icon: 'ExchangeIcon',
          title: this.subSwaps ? `Swapped in ${this.subSwaps}` : 'Swapped',
          body: fill.segments
            ? `${this.normalFormat(fill.filled)} filled and ${this.normalFormat(fill.skipped)} ${fill.skipped === 1 ? 'was' : 'were'} skipped${fill.atPriceLimit ? ' at the price limit' : ''}.`
            : `${this.shortAmount(fill.filledAmount)} of ${this.shortAmount(overview.amountRaw)} ${this.inTicker} was swapped.`,
          meta: fill.blocks
            ? `Blocks ${this.normalFormat(overview.height)} → ${this.normalFormat(fill.lastHeight)} · about ${this.duration}`
            : '',
        },
      ]

      const delivered = overview.legs.filter((l) => l.status === 'delivered')
      const waiting = overview.legs.length - delivered.length
      if (delivered.length) {
        const to = overview.destination
          ? ` to ${this.addressFormatV2(overview.destination)}`
          : ''
        events.push({
          icon: 'CheckIcon',
          title: waiting
            ? `${delivered.length} of ${overview.legs.length} ${this.outTicker} payouts delivered`
            : `${this.outTicker} delivered`,
          body: `${overview.deliveredDisplay}${to}.`,
          meta: this.sentAt(delivered),
        })
      }
      if (waiting) {
        events.push({
          icon: 'WaitingIcon',
          tone: 'warning',
          title: `${this.outTicker} payout ${overview.overdueCount ? 'overdue' : 'scheduled'}`,
          body: `${overview.outstandingDisplay} still to be sent.`,
        })
      }
      const refundTo = this.addressFormatV2(refundLeg.to || overview.from)
      events.push(
        this.refundDone
          ? {
              icon: 'ReturnIcon',
              title: 'Skipped part refunded',
              body: `${refundLeg.amountDisplay} back to ${refundTo}.`,
              meta: this.sentAt([refundLeg]),
            }
          : {
              icon: 'WaitingIcon',
              tone: 'warning',
              title: `Refund ${overview.refundOverdue ? 'overdue' : 'scheduled'}`,
              body: `${refundLeg.amountDisplay} to go back to ${refundTo}.`,
            }
      )
      return events
    },
    rawFields() {
      const { fill } = this
      const num = (n) => (n == null ? null : this.normalFormat(n))
      return [
        ['Quantity', num(fill.quantity)],
        ['Filled', num(fill.filled)],
        ['Failed', num(fill.skipped)],
        ['First failure', fill.firstReason],
        ['Interval', this.overview.intervalDisplay],
        ['Last height', num(fill.lastHeight)],
        [
          'Swapped in',
          `${this.baseAmountFormatOrZero(fill.filledAmount)} ${this.inTicker}`,
        ],
        [
          'Swapped out, before fees',
          fill.outAmount
            ? `${this.baseAmountFormatOrZero(fill.outAmount)} ${this.outTicker}`
            : null,
        ],
        [
          'Estimated out',
          fill.outEstimation
            ? `${this.baseAmountFormatOrZero(fill.outEstimation)} ${this.outTicker}`
            : null,
        ],
      ]
        .filter(([, value]) => value)
        .map(([label, value]) => ({ label, value }))
    },
  },
  created() {
    this.limitsGuide =
      'https://dev.thorchain.org/swap-guide/streaming-swaps.html'
  },
  methods: {
    externalLink(url) {
      return { ...explorerLinkAttrs(url), target: '_blank' }
    },
    // The height the last of these legs was sent at, when Midgard has it.
    sentAt(legs) {
      const height = Math.max(...legs.map((l) => l.height || 0))
      return height ? `Block ${this.normalFormat(height)}` : ''
    },
    shortAmount(raw) {
      return new Intl.NumberFormat('en-US', {
        maximumFractionDigits: raw < 1e6 ? 8 : 4,
      }).format(raw / 1e8)
    },
    // Rates run from 0.0000058 (TRX to BTC) to 49,000 (BTC to USDT).
    rate(value) {
      return new Intl.NumberFormat(
        'en-US',
        value >= 100
          ? { maximumFractionDigits: 2 }
          : { maximumSignificantDigits: 4 }
      ).format(value)
    },
    price(value) {
      return value >= 1 ? this.formatCurrency(value) : `$${this.rate(value)}`
    },
    signedPercent(value) {
      return `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(2)}%`
    },
  },
}
</script>
