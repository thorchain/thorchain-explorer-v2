<template>
  <TxHeroShell eyebrow="TCY · THORChain" :chips="[{ label: text.action }]">
    <template #title>
      {{ isPending ? text.pending : text.done }}
      <span class="mono">
        {{ overview.amount == null ? 'TCY' : overview.amountDisplay }}
      </span>
    </template>

    <template #main>
      <section class="tx-swap-card">
        <div class="tx-swap-head" :style="panelVars">
          <div
            v-for="(panel, i) in panels"
            :key="panel.label"
            :class="['tx-asset-panel', i ? 'tx-asset-panel--accent' : null]"
            :style="{ order: i * 2 }"
          >
            <div class="tx-asset-label">{{ panel.label }}</div>
            <div class="tx-asset-primary tx-asset-primary--identity">
              <AssetIcon
                v-if="panel.address"
                :asset="panel.icon"
                :height="'2.25rem'"
              />
              <div v-else class="tx-node-avatar">
                <VaultIcon />
              </div>
              <nuxt-link
                v-if="panel.address"
                v-tooltip="panel.address"
                class="tx-asset-address"
                :to="`/address/${panel.address}`"
              >
                {{ addressFormatV2(panel.address) }}
              </nuxt-link>
              <nuxt-link v-else class="tx-asset-address" to="/thorfi/tcy">
                TCY stake module
              </nuxt-link>
            </div>
            <div v-if="panel.network" class="tx-asset-badge">
              {{ panel.network }}
            </div>
            <div v-if="panel.amount" class="tx-asset-values">
              <AssetAmountValue
                :amount="overview.amount"
                :asset="overview.asset"
              />
              <strong v-tooltip="usdBasisTooltip(false)" style="cursor: help">
                {{ overview.amountUsdDisplay }}
              </strong>
            </div>
          </div>

          <div class="tx-swap-arrow" style="order: 1">
            <ArrowIcon class="tx-swap-arrow-icon" />
          </div>
        </div>

        <div class="tx-metric-strip">
          <div class="tx-metric-item">
            <div class="tx-asset-label">Staked by address now</div>
            <div class="tx-metric-value mono">
              {{ overview.stakedNowDisplay }}
            </div>
          </div>
          <div class="tx-metric-item">
            <div class="tx-asset-label">Value now</div>
            <div class="tx-metric-value mono">
              {{ overview.stakedNowUsdDisplay }}
            </div>
          </div>
          <div class="tx-metric-item">
            <div class="tx-asset-label">TCY price now</div>
            <div class="tx-metric-value mono">
              {{ overview.priceDisplay }}
            </div>
          </div>
        </div>
      </section>

      <section class="tx-info-card">
        <div class="tx-section-title">Details</div>
        <div class="tx-detail-rows">
          <DetailRow label="Product">
            <ProductBadge label="TCY" tone="gold" />
          </DetailRow>
          <DetailRow label="Action" :value="text.action" />
          <DetailRow label="Status">
            <span :class="['mini-bubble', isPending ? 'yellow' : null]">
              {{ overview.status.label }}
            </span>
          </DetailRow>
          <DetailRow v-if="overview.timeDisplay" label="Time">
            {{ overview.timeDisplay }}
            <span v-if="overview.timeAgoDisplay" class="tx-detail-muted">
              {{ overview.timeAgoDisplay }}
            </span>
          </DetailRow>
          <DetailRow label="Block" :value="overview.heightDisplay" />
          <DetailRow
            v-if="overview.share"
            label="Share of stake withdrawn"
            :value="percentageFormat(overview.share, 2)"
          />
          <DetailRow
            v-if="overview.amountParts.length"
            label="Claimed in parts"
            :value="overview.amountParts.join(' + ')"
          />
          <DetailRow
            v-if="overview.claimCoinDisplay"
            label="Sent with the claim"
            :value="overview.claimCoinDisplay"
          />
          <DetailRow
            v-if="overview.claimer"
            label="Claimed from"
            :value="overview.claimer"
            value-type="address"
          />
          <DetailRow
            label="Staker"
            :value="overview.staker"
            value-type="address"
          />
        </div>
      </section>

      <LifecycleTimeline :events="lifecycleEvents" />
    </template>

    <template #rail>
      <TxHashCard :hash="overview.hash" :actions="hashActions" />
      <TechnicalDetailsCard :memo="overview.memo" :raw-fields="[]" />
    </template>
  </TxHeroShell>
</template>

<script>
import TxHeroShell from '~/pages/tx/components/TxHeroShell.vue'
import TxHashCard from '~/pages/tx/components/TxHashCard.vue'
import TechnicalDetailsCard from '~/pages/tx/components/TechnicalDetailsCard.vue'
import LifecycleTimeline from '~/pages/tx/components/LifecycleTimeline.vue'
import DetailRow from '~/components/transactions/DetailRow.vue'
import AssetAmountValue from '~/components/transactions/AssetAmountValue.vue'
import AssetIcon from '~/components/AssetIcon.vue'
import ProductBadge from '~/components/ProductBadge.vue'
import ArrowIcon from '~/assets/images/arrow.svg?inline'
import VaultIcon from '~/assets/images/vault.svg?inline'
import { PAYOUT_BLOCKS } from '~/utils/tcy'

const TEXT = {
  tcyStake: { action: 'Stake', done: 'Staked', pending: 'Staking' },
  tcyUnstake: { action: 'Unstake', done: 'Unstaked', pending: 'Unstaking' },
  tcyClaim: { action: 'Claim', done: 'Claimed', pending: 'Claiming' },
}

// Renders `tcyOverview` from pages/tx/_txhash.vue: a TCY stake, unstake or
// claim. The metric strip is the address's stake now, which later txs have
// changed, hence "now" in its labels.
export default {
  components: {
    TxHeroShell,
    TxHashCard,
    TechnicalDetailsCard,
    LifecycleTimeline,
    DetailRow,
    AssetAmountValue,
    AssetIcon,
    ProductBadge,
    ArrowIcon,
    VaultIcon,
  },
  props: {
    overview: {
      type: Object,
      required: true,
    },
  },
  computed: {
    isPending() {
      return this.overview.status.label === 'Pending'
    },
    text() {
      return TEXT[this.overview.type]
    },
    panelVars() {
      return { '--right-border': 'var(--green)' }
    },
    // From, then to. A panel without an address is the stake module.
    panels() {
      const { type, staker, claimer, claimAsset, claimNetwork } = this.overview
      const network = 'THORChain network'
      const stakerPanel = {
        label: type === 'tcyClaim' ? 'Staked for' : 'Staker',
        address: staker,
        icon: this.overview.asset,
        network,
        amount: true,
      }
      if (type === 'tcyClaim') {
        return [
          {
            label: 'Claimed from',
            address: claimer,
            icon: claimAsset || this.overview.asset,
            network: claimNetwork,
          },
          stakerPanel,
        ]
      }
      return type === 'tcyStake'
        ? [stakerPanel, { label: 'Staked in', network }]
        : [{ label: 'Unstaked from', network }, stakerPanel]
    },
    hashActions() {
      return [
        {
          label: 'TCY position',
          to: `/address/${this.overview.staker}?tab=tcy`,
        },
      ]
    },
    lifecycleEvents() {
      const { type, amount, amountDisplay, share } = this.overview
      const staker = this.addressFormatV2(this.overview.staker)
      const tcy = amount == null ? 'TCY' : amountDisplay
      const events = {
        tcyStake: {
          sent: `${staker} sent ${tcy}.`,
          title: 'Added to the stake',
          body: `Staked TCY earns RUNE, paid out every ${this.normalFormat(PAYOUT_BLOCKS)} blocks.`,
        },
        tcyUnstake: {
          sent: share
            ? `${staker} asked to withdraw ${this.percentageFormat(share, 2)} of the stake.`
            : `${staker} asked to withdraw from the stake.`,
          title: 'Returned to the staker',
          body: `${tcy} left the stake module and no longer earns RUNE.`,
        },
        tcyClaim: {
          sent: `${this.addressFormatV2(this.overview.claimer)} sent the claim memo.`,
          title: 'Claimed and staked',
          body: `${tcy} was staked for ${staker} automatically.`,
        },
      }[type]
      const received = {
        icon: 'ArrowIcon',
        iconRotate: 180,
        title: `${this.text.action} received by THORChain`,
        body: events.sent,
        meta: this.overview.timeDisplay,
      }
      if (this.isPending) return [received]
      return [
        received,
        {
          icon: type === 'tcyUnstake' ? 'ArrowIcon' : 'AddIcon',
          title: events.title,
          body: events.body,
        },
      ]
    },
  },
}
</script>
