<template>
  <TxHeroShell
    class="tx-pending-page"
    :eyebrow="`${action} · THORChain`"
    :chips="chips"
    :affiliate-address="overview.affiliate"
  >
    <template #title>
      Swapping <span class="mono">{{ overview.amountNumber }}</span>
      {{ inTicker }} for {{ showAsset(overview.outputAsset) }}
    </template>

    <template #main>
      <section class="tx-swap-card tx-order-main" aria-label="Swap">
        <div class="tx-swap-head tx-swap-head--level">
          <div class="tx-asset-panel tx-asset-panel--waiting">
            <div class="tx-asset-label">Input</div>
            <div class="tx-asset-primary">
              <AssetIcon :asset="overview.asset" :height="'2.25rem'" />
              <span>{{ overview.inputName }}</span>
            </div>
            <div class="tx-asset-badge">{{ overview.assetBadge }}</div>
            <div class="tx-asset-values">
              <AssetAmountValue
                :amount="overview.amountRaw"
                :asset="overview.asset"
              />
              <strong v-tooltip="usdBasisTooltip(false)">{{
                overview.amountUsdDisplay
              }}</strong>
            </div>
            <div class="tx-panel-note">
              <span><span class="mono">○ 0</span> swapped</span>
              <span>
                <span class="mono tx-panel-note__value">{{
                  shortAmount(overview.amountRaw)
                }}</span>
                waiting
              </span>
            </div>
          </div>

          <div class="tx-swap-arrow tx-swap-arrow--waiting" aria-hidden="true">
            <WaitingIcon class="tx-swap-waiting-icon" />
          </div>

          <div class="tx-asset-panel tx-asset-panel--idle">
            <div class="tx-asset-label">Projected output</div>
            <div class="tx-asset-primary">
              <AssetIcon :asset="overview.outputAsset" :height="'2.25rem'" />
              <span>{{ overview.outputName }}</span>
            </div>
            <div class="tx-asset-badge">{{ overview.outputAssetBadge }}</div>
            <div class="tx-asset-values">
              <template v-if="overview.outputRaw">
                <AssetAmountValue
                  :amount="overview.outputRaw"
                  :asset="overview.outputAsset"
                  prefix="≈ "
                />
                <strong v-tooltip="usdBasisTooltip(false)">{{
                  overview.outputUsdDisplay
                }}</strong>
              </template>
              <span v-else>-</span>
            </div>
            <div class="tx-panel-note">
              <span v-if="overview.limit">
                Limit
                <span class="mono tx-panel-note__value"
                  >{{ shortAmount(overview.limit.raw) }} {{ outTicker }}</span
                >
                · anything that can’t fill at it is refunded
              </span>
              <span v-else>No price limit</span>
            </div>
          </div>
        </div>

        <SwapSteps :steps="overview.steps" />

        <SwapStatusBox :title="overview.text.title">
          {{ overview.text.body }}
          <template v-if="isConfirming">
            <template v-if="waited && overview.firstSeen">
              This one has waited
              <span class="mono tx-panel-note__value">{{ waited }}</span> so far
              (since THORChain block
              <nuxt-link
                :to="`/block/${overview.firstSeen}`"
                class="tx-link mono"
                >{{ normalFormat(overview.firstSeen) }}</nuxt-link
              >).
            </template>
            Nothing is needed from the sender.
          </template>
        </SwapStatusBox>

        <div class="tx-metric-strip tx-metric-strip--facts">
          <div v-for="fact in facts" :key="fact.label" class="tx-metric-item">
            <div class="tx-asset-label">{{ fact.label }}</div>
            <div class="tx-metric-value mono">{{ fact.value }}</div>
            <div class="tx-metric-note">{{ fact.note }}</div>
          </div>
        </div>
      </section>

      <section class="tx-info-card tx-order-details" aria-label="Details">
        <div class="tx-section-title">Details</div>
        <div class="tx-detail-rows">
          <DetailRow label="Product">
            <ProductBadge label="THORChain" tone="green" />
          </DetailRow>
          <DetailRow label="Action" :value="action" />
          <DetailRow label="Status">
            <span class="mini-bubble yellow">{{ overview.text.label }}</span>
          </DetailRow>
          <template v-if="overview.plan.streaming">
            <DetailRow label="Quantity" :value="quantityText" />
            <DetailRow label="Stream">
              <span class="tx-detail-muted">{{ startsWhen }}</span>
            </DetailRow>
          </template>
          <DetailRow v-if="overview.firstSeen" label="First seen">
            <nuxt-link
              :to="`/block/${overview.firstSeen}`"
              class="tx-detail-block mono"
              >#{{ normalFormat(overview.firstSeen) }}</nuxt-link
            >
            <span v-if="waited" class="tx-detail-muted"
              >({{ waited }} ago)</span
            >
          </DetailRow>
          <DetailRow v-else-if="overview.finalisedHeight" label="Confirmed at">
            <nuxt-link
              :to="`/block/${overview.finalisedHeight}`"
              class="tx-detail-block mono"
              >#{{ normalFormat(overview.finalisedHeight) }}</nuxt-link
            >
          </DetailRow>
          <DetailRow label="From" :value="overview.from" value-type="address" />
          <DetailRow
            v-if="overview.destination"
            label="Destination"
            :value="overview.destination"
            value-type="address"
          />
          <DetailRow v-if="overview.affiliate" label="Affiliate">
            <AffiliateNames
              :affiliate="overview.affiliate"
              :fee="overview.affiliateFee"
              show-fees
            />
          </DetailRow>
          <MemoRow
            v-if="overview.memo"
            :memo="overview.memo"
            :reference="overview.memoReference"
          />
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
        <div class="tx-section-title">Fee Breakdown (est.)</div>
        <div class="tx-fee-list">
          <div
            v-for="fee in overview.feeRows"
            :key="fee.label"
            class="tx-fee-row"
          >
            <div class="tx-fee-label">{{ fee.label }}</div>
            <div class="tx-fee-value-wrap">
              <div
                :class="['tx-fee-value', { 'tx-fee-value--later': fee.later }]"
              >
                {{ fee.value }}
              </div>
              <div v-if="fee.note" class="tx-fee-subtle">{{ fee.note }}</div>
            </div>
          </div>
        </div>
      </section>

      <TechnicalDetailsCard
        class="tx-order-technical"
        hide-memo
        :raw-fields="overview.rawStages"
      />
    </template>
  </TxHeroShell>
</template>

<script>
import TxHeroShell from '~/pages/tx/components/TxHeroShell.vue'
import TxHashCard from '~/pages/tx/components/TxHashCard.vue'
import TechnicalDetailsCard from '~/pages/tx/components/TechnicalDetailsCard.vue'
import LifecycleTimeline from '~/pages/tx/components/LifecycleTimeline.vue'
import AffiliateNames from '~/pages/tx/components/AffiliateNames.vue'
import SwapSteps from '~/pages/tx/components/SwapSteps.vue'
import SwapStatusBox from '~/pages/tx/components/SwapStatusBox.vue'
import MemoRow from '~/pages/tx/components/MemoRow.vue'
import DetailRow from '~/components/transactions/DetailRow.vue'
import AssetAmountValue from '~/components/transactions/AssetAmountValue.vue'
import AssetIcon from '~/components/AssetIcon.vue'
import ProductBadge from '~/components/ProductBadge.vue'
import WaitingIcon from '~/assets/images/waiting.svg?inline'
import { getLegExplorerUrl } from '~/utils'
import { seenBy, shortDuration } from '~/pages/tx/state/pendingSwap.js'

// A swap that hasn't started swapping: seen, waiting for confirmations, or
// waiting in the swap queue. StreamingSwapHero takes over from there.
export default {
  components: {
    TxHeroShell,
    TxHashCard,
    TechnicalDetailsCard,
    LifecycleTimeline,
    AffiliateNames,
    SwapSteps,
    SwapStatusBox,
    MemoRow,
    DetailRow,
    AssetAmountValue,
    AssetIcon,
    ProductBadge,
    WaitingIcon,
  },
  props: {
    // pendingOverview in _txhash.vue
    overview: { type: Object, required: true },
  },
  computed: {
    action() {
      return this.overview.plan.streaming ? 'Streaming Swap' : 'Swap'
    },
    chips() {
      return [
        { label: '⇄ Swap' },
        {
          label: this.overview.text.label,
          tone: 'yellow',
          dot: true,
          pulse: true,
        },
      ]
    },
    inTicker() {
      return this.showTicker(this.overview.asset)
    },
    outTicker() {
      return this.showTicker(this.overview.outputAsset)
    },
    isConfirming() {
      return this.overview.current === 'confirm'
    },
    waited() {
      const { waitedSeconds } = this.overview
      return waitedSeconds == null ? '' : shortDuration(waitedSeconds)
    },
    startsWhen() {
      return this.overview.current === 'swap'
        ? 'Not started yet'
        : 'Starts after confirmations'
    },
    quantityText() {
      const { quantity } = this.overview.plan
      if (!quantity) return 'Chosen by THORChain'
      return `${this.normalFormat(quantity)} Swaps`
    },
    // "one every block", "one every 5 blocks"
    pace() {
      const { interval } = this.overview.plan
      return interval > 1 ? `one every ${interval} blocks` : 'one every block'
    },
    facts() {
      const { plan, limit } = this.overview
      const facts = []
      if (plan.streaming) {
        facts.push({
          label: 'Interval',
          value:
            plan.interval > 0
              ? `${plan.interval} ${plan.interval === 1 ? 'block' : 'blocks'}`
              : 'Rapid Swap',
          note: `One sub-swap ${this.pace.replace('one ', '')}`,
        })
      }
      facts.push({
        label: 'Sub-swaps',
        value: !plan.streaming
          ? '1'
          : plan.quantity
            ? this.normalFormat(plan.quantity)
            : 'Auto',
        note:
          plan.streaming && !plan.quantity
            ? 'Chosen by THORChain'
            : this.startsWhen.replace('Starts', 'Start'),
      })
      facts.push({
        label: 'Price limit',
        value: limit
          ? `≥ ${this.shortAmount(limit.raw)} ${this.outTicker}`
          : 'None',
        note: this.limitNote,
      })
      return facts
    },
    limitNote() {
      const { limit } = this.overview
      if (!limit) return 'Swaps at any price'
      if (limit.belowPercent == null) return 'Minimum to receive'
      const side = limit.belowPercent < 0 ? 'above' : 'below'
      return `${Math.abs(limit.belowPercent).toFixed(1)}% ${side} the projection`
    },
    hashActions() {
      const url = getLegExplorerUrl(this.overview.asset, this.overview.hash)
      return url ? [{ label: 'Input Tx', to: url, external: true }] : []
    },
    lifecycleEvents() {
      const { overview } = this
      return overview.steps.map((step) => ({
        ...this.lifecycleCopy(step),
        ...{
          done: { icon: 'CheckIcon' },
          current: { icon: 'WaitingIcon', tone: 'warning' },
          upcoming: { icon: 'RingIcon', tone: 'upcoming' },
        }[step.state],
      }))
    },
  },
  methods: {
    lifecycleCopy(step) {
      const { overview } = this
      const { chainName, confirm, seen, plan, limit } = overview
      switch (step.key) {
        case 'seen': {
          const where = seen.externalHeight
            ? ` in ${chainName} block ${this.normalFormat(seen.externalHeight)}`
            : ''
          const meta = []
          if (overview.firstSeen) {
            meta.push(
              `THORChain block ${this.normalFormat(overview.firstSeen)}`
            )
            if (this.waited) meta.push(`${this.waited} ago`)
          }
          return {
            title:
              step.state === 'done'
                ? `${this.inTicker} seen by THORChain nodes`
                : 'Waiting for THORChain nodes',
            body: `${overview.amountNumber} ${this.inTicker} from ${this.addressFormatV2(overview.from)}, seen by ${seenBy(seen)}${where}.`,
            meta: meta.join(' · '),
          }
        }
        case 'confirm': {
          if (step.state === 'done') {
            return {
              title: `Confirmed on ${chainName}`,
              body: 'THORChain has accepted the deposit.',
              meta: overview.finalisedHeight
                ? `THORChain block ${this.normalFormat(overview.finalisedHeight)}`
                : '',
            }
          }
          let body =
            'THORChain uses the deposit once it has enough confirmations.'
          if (confirm.target) {
            body = `THORChain uses the deposit after ${chainName} block ${this.normalFormat(confirm.target)}.`
            if (confirm.height) {
              body += ` The chain is at ${this.normalFormat(confirm.height)}.`
            }
          }
          return {
            title:
              step.state === 'current'
                ? `Waiting for ${chainName} confirmations`
                : `${chainName} confirmations`,
            body,
          }
        }
        case 'swap': {
          const limitText = limit
            ? `${this.baseAmountFormatOrZero(limit.raw)} ${this.outTicker} limit`
            : ''
          if (!plan.streaming) {
            return {
              title: 'Swap',
              body: limit
                ? `One swap. If it can’t reach the ${limitText}, the ${this.inTicker} is refunded.`
                : 'One swap at the pool price.',
            }
          }
          const count = plan.quantity
            ? `${this.normalFormat(plan.quantity)} sub-swaps`
            : 'Sub-swaps'
          return {
            title: 'Streaming swap',
            body:
              `${count}, ${this.pace}.` +
              (limit
                ? ` Sub-swaps priced below the ${limitText} are skipped, and any ${this.inTicker} left over is refunded.`
                : ''),
          }
        }
        default: {
          const amount = overview.outputRaw
            ? `≈ ${this.baseAmountFormatOrZero(overview.outputRaw)} ${this.outTicker}`
            : this.outTicker
          return {
            title: `Send ${this.outTicker}`,
            body: overview.destination
              ? `${amount} to ${this.addressFormatV2(overview.destination)}.`
              : `${amount}.`,
          }
        }
      }
    },
    shortAmount(raw) {
      return new Intl.NumberFormat('en-US', {
        maximumFractionDigits: raw < 1e6 ? 8 : 4,
      }).format(raw / 1e8)
    },
  },
}
</script>
