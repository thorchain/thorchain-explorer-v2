<template>
  <TxHeroShell eyebrow="Node Leave · THORChain" :chips="[{ label: 'Leave' }]">
    <template #title>
      Requested node
      <span class="mono">{{ addressFormatV2(overview.nodeAddress) }}</span>
      to leave
    </template>

    <template #main>
      <section class="tx-swap-card">
        <div class="tx-swap-head" :style="panelVars">
          <div class="tx-asset-panel">
            <div class="tx-asset-label">Requested by</div>
            <div class="tx-asset-primary tx-asset-primary--identity">
              <AssetIcon asset="THOR.RUNE" :height="'2.25rem'" />
              <nuxt-link
                v-tooltip="overview.requester"
                class="tx-asset-address"
                :to="`/address/${overview.requester}`"
              >
                {{ addressFormatV2(overview.requester) }}
              </nuxt-link>
            </div>
            <div v-if="isOperator" class="tx-panel-chips">
              <span class="tx-chip tx-chip--neutral">Node operator</span>
            </div>
          </div>

          <div class="tx-swap-arrow">
            <ArrowIcon class="tx-swap-arrow-icon" />
          </div>

          <div class="tx-asset-panel tx-asset-panel--accent">
            <div class="tx-asset-label">Node</div>
            <div class="tx-asset-primary tx-asset-primary--identity">
              <div class="tx-node-avatar">
                <NodeIcon />
              </div>
              <nuxt-link
                v-tooltip="overview.nodeAddress"
                class="tx-asset-address"
                :to="`/node/${overview.nodeAddress}`"
              >
                {{ addressFormatV2(overview.nodeAddress) }}
              </nuxt-link>
            </div>
            <div class="tx-panel-chips">
              <span
                v-if="nodeStatus"
                :class="[
                  'tx-chip',
                  isActive ? 'tx-chip--active' : 'tx-chip--neutral',
                ]"
              >
                {{ nodeStatus }}
              </span>
            </div>
          </div>
        </div>

        <div class="tx-metric-strip">
          <div class="tx-metric-item">
            <div class="tx-asset-label">Current status</div>
            <div class="tx-metric-value">{{ nodeStatus || '-' }}</div>
          </div>
          <div class="tx-metric-item">
            <div class="tx-asset-label">Total bond</div>
            <div class="tx-metric-value mono">{{ totalBondDisplay }}</div>
          </div>
          <div class="tx-metric-item">
            <div class="tx-asset-label">Next churn</div>
            <div class="tx-metric-value">{{ nextChurnDisplay }}</div>
          </div>
        </div>
      </section>

      <section class="tx-info-card">
        <div class="tx-section-title">Details</div>
        <div class="tx-detail-rows">
          <DetailRow label="Product">
            <ProductBadge label="THORChain" tone="green" />
          </DetailRow>
          <DetailRow label="Action" value="Leave" />
          <DetailRow label="Status">
            <span :class="['mini-bubble', statusToneClass]">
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
            label="Node address"
            :value="overview.nodeAddress"
            value-type="address"
          />
          <DetailRow
            label="Requested by"
            :value="overview.requester"
            value-type="address"
          />
        </div>
      </section>

      <LifecycleTimeline :events="lifecycleEvents" />
    </template>

    <template #rail>
      <TxHashCard :hash="overview.hash" :actions="hashActions" />

      <section class="tx-info-card">
        <div class="tx-section-title">Node snapshot</div>
        <div class="tx-detail-rows">
          <DetailRow label="Status" :value="nodeStatus || '-'" />
          <DetailRow label="Requested to leave" :value="leaveFlagDisplay" />
          <DetailRow
            label="Providers"
            :value="providerCount != null ? String(providerCount) : '-'"
          />
        </div>
      </section>

      <TechnicalDetailsCard :memo="overview.memo" :raw-fields="[]" />
    </template>
  </TxHeroShell>
</template>

<script>
import moment from 'moment'
import TxHeroShell from '~/pages/tx/components/TxHeroShell.vue'
import TxHashCard from '~/pages/tx/components/TxHashCard.vue'
import TechnicalDetailsCard from '~/pages/tx/components/TechnicalDetailsCard.vue'
import LifecycleTimeline from '~/pages/tx/components/LifecycleTimeline.vue'
import DetailRow from '~/components/transactions/DetailRow.vue'
import AssetIcon from '~/components/AssetIcon.vue'
import ProductBadge from '~/components/ProductBadge.vue'
import ArrowIcon from '~/assets/images/arrow.svg?inline'
import NodeIcon from '~/assets/images/node.svg?inline'

// Renders `leaveOverview` from pages/tx/_txhash.vue. The tx carries only the
// node and who asked; everything in nodeSnapshot/networkInfo is the node's
// state now, not at the time of the request, so an old tx may show a node that
// has long since churned out.
export default {
  components: {
    TxHeroShell,
    TxHashCard,
    TechnicalDetailsCard,
    LifecycleTimeline,
    DetailRow,
    AssetIcon,
    ProductBadge,
    ArrowIcon,
    NodeIcon,
  },
  props: {
    overview: {
      type: Object,
      required: true,
    },
    nodeSnapshot: {
      type: Object,
      default: null,
    },
    networkInfo: {
      type: Object,
      default: null,
    },
    currentHeight: {
      type: Number,
      default: null,
    },
  },
  computed: {
    panelVars() {
      return {
        '--left-border': 'var(--warning-color)',
        '--right-border': 'var(--red)',
      }
    },
    hashActions() {
      return [{ label: 'Node page', to: `/node/${this.overview.nodeAddress}` }]
    },
    statusToneClass() {
      const map = { red: 'danger', blue: 'info', yellow: 'yellow' }
      return map[this.overview.status?.tone] || null
    },
    isPending() {
      return this.overview.status?.label === 'Pending'
    },
    nodeStatus() {
      return this.nodeSnapshot?.status || null
    },
    isActive() {
      return this.nodeStatus === 'Active'
    },
    isOperator() {
      const operator = this.nodeSnapshot?.node_operator_address
      return !!operator && operator === this.overview.requester
    },
    leaveFlagDisplay() {
      const flag = this.nodeSnapshot?.requested_to_leave
      if (flag == null) return '-'
      return flag ? 'Yes' : 'No'
    },
    providerCount() {
      const providers = this.nodeSnapshot?.bond_providers?.providers
      return Array.isArray(providers) ? providers.length : null
    },
    totalBondDisplay() {
      const total = this.nodeSnapshot?.total_bond
      if (total == null) return '-'
      return `${this.$options.filters.number(Number(total) / 1e8, '0.00a')} RUNE`
    },
    nextChurnDisplay() {
      const nextHeight = this.networkInfo?.nextChurnHeight
      if (!nextHeight || !this.currentHeight) return '-'
      const blocksRemaining = Number(nextHeight) - this.currentHeight
      if (blocksRemaining <= 0) return 'Any block now'
      return `~${moment.duration(blocksRemaining * this.blockSeconds('THOR'), 'seconds').humanize()}`
    },
    churnOutEvent() {
      if (this.nodeStatus && !this.isActive) {
        return {
          icon: 'BlockIcon',
          title: 'Node is out of the active set',
          body: `Its current status is ${this.nodeStatus}.`,
        }
      }
      return {
        icon: 'BlockIcon',
        tone: 'upcoming',
        title: 'Churn out',
        body: 'An active node keeps validating until a churn removes it.',
      }
    },
    lifecycleEvents() {
      const received = {
        icon: 'ArrowIcon',
        iconRotate: 180,
        title: 'Leave request received by THORChain',
        body: `${this.addressFormatV2(this.overview.requester)} sent a LEAVE memo.`,
        meta: this.overview.timeDisplay,
      }
      if (this.isPending) return [received]
      return [
        received,
        {
          icon: 'ExchangeIcon',
          title: 'Request accepted',
          body: `Node ${this.addressFormatV2(this.overview.nodeAddress)} was asked to leave.`,
        },
        this.churnOutEvent,
      ]
    },
  },
}
</script>
